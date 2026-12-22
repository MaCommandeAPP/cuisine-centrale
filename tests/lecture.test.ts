// Lecture automatique : factures électroniques (Factur-X, CII, UBL), déductions pour le formulaire, import du journal de paie.
// Les fichiers de tests/factures sont inventés ; ils respectent les schémas officiels Factur-X EN 16931 et UBL 2.1.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lireFactureElectronique, lireFactureXml } from "../lib/facture-electronique";
import { controlerMontants, heuresParMission, memeFournisseur, moisDeFacture } from "../lib/lecture-calcul";
import { colonnesPaie, entetePaie, lignesPaie, rapprocherSalaries } from "../lib/paie-calcul";
import { lireTableau } from "../lib/import-mercuriale";

const fichier = (nom: string) => new Uint8Array(readFileSync(new URL(`./factures/${nom}`, import.meta.url)));
const xml = (t: string) => new TextEncoder().encode(t);
const cii = new TextDecoder().decode(fichier("cii-electricite.xml")), ubl = new TextDecoder().decode(fichier("ubl-interim.xml"));

test("CII et Factur-X : mêmes données, deux taux de TVA, période et échéance", () => {
  const f = lireFactureElectronique(fichier("cii-electricite.xml"))!;
  assert.equal(f.fournisseur, "Énergie Exemple SAS");
  assert.deepEqual([f.numero, f.date, f.echeance, f.totalHT, f.totalTTC, f.avoir], ["EL-2026-1187", "2026-12-04", "2027-01-03", 1080, 1284.4, false]);
  assert.deepEqual(f.tva, [{ taux: 20, ht: 1000 }, { taux: 5.5, ht: 80 }]);
  assert.equal(moisDeFacture(f), "2026-11");
  assert.deepEqual(lireFactureElectronique(fichier("factur-x-electricite.pdf")), f);
});

test("UBL : heures d'intérim par ligne", () => {
  const f = lireFactureElectronique(fichier("ubl-interim.xml"))!;
  assert.deepEqual([f.fournisseur, f.numero, f.date, f.echeance, f.totalHT, f.totalTTC], ["Intérim Plus", "INT-5521", "2026-12-18", "2027-01-17", 800, 960]);
  assert.deepEqual(heuresParMission([{ id: 7, nom: "Paul Durand" }, { id: 8, nom: "Léa Petit" }], f.lignes), { 7: 31.5 });
  assert.deepEqual(heuresParMission([{ id: 7, nom: "Paul Durand" }, { id: 9, nom: "DURAND Paul" }], f.lignes), {}, "deux missions de la même personne : rien n'est deviné");
});

test("avoir : montants négatifs, y compris en UBL CreditNote", () => {
  const a = lireFactureXml(xml(cii.replace("<ram:TypeCode>380", "<ram:TypeCode>381")))!;
  assert.deepEqual([a.avoir, a.totalHT, a.totalTTC, a.tva[0].ht], [true, -1080, -1284.4, -1000]);
  const n = lireFactureXml(xml(ubl.replace(/<(\/?)Invoice\b/g, "<$1CreditNote").replace(/InvoiceLine/g, "CreditNoteLine").replace(/InvoicedQuantity/g, "CreditedQuantity")))!;
  assert.deepEqual([n.avoir, n.totalHT, n.lignes[0].quantite, n.lignes[0].montantHT], [true, -800, 28, -700]);
});

test("profil minimum : sans détail de TVA, le taux vient des totaux", () => {
  const f = lireFactureXml(xml(cii.replace(/<ram:ApplicableTradeTax><ram:CalculatedAmount>.*?<\/ram:ApplicableTradeTax>/g, "").replace("1284.40</ram:GrandTotalAmount>", "1296.00</ram:GrandTotalAmount>")))!;
  assert.deepEqual(f.tva, [{ taux: 20, ht: 1080 }]);
});

test("fichiers qui ne sont pas des factures électroniques", () => {
  for (const t of ["", "bonjour", "<html><script>1</script></html>", "<Invoice>", "<Invoice/>", '<!DOCTYPE x [<!ENTITY a "b">]><Invoice><ID>&a;</ID></Invoice>']) assert.equal(lireFactureElectronique(xml(t)), null, t);
  assert.equal(lireFactureElectronique(xml("%PDF-1.4\n1 0 obj <</Length 4>> stream\nabcd\nendstream endobj")), null);
  assert.equal(lireFactureElectronique(xml("%PDF-1.4\nstream sans fin")), null);
});

test("fournisseur reconnu malgré la casse et la forme juridique", () => {
  assert.ok(memeFournisseur("LINGE-SERVICE SAS", "Linge service"));
  assert.ok(memeFournisseur("Énergie Exemple", "ENERGIE EXEMPLE"));
  assert.ok(!memeFournisseur("Linge Service", "Linge Service Nord"));
  assert.ok(!memeFournisseur("", null));
});

test("alertes quand les montants ne tombent pas juste", () => {
  const f = { totalHT: 100, totalTTC: 120, devise: "EUR" };
  assert.deepEqual(controlerMontants(f, [{ montantHT: 100, tauxTva: 20 }]), []);
  assert.equal(controlerMontants(f, [{ montantHT: 90, tauxTva: 20 }]).length, 1);
  assert.equal(controlerMontants(f, [{ montantHT: 100, tauxTva: 10 }]).length, 1);
  assert.equal(controlerMontants({ ...f, devise: "CHF" }, [{ montantHT: 100, tauxTva: 20 }]).length, 1);
});

test("mois du compte : la période si elle tient dans un mois, sinon la date", () => {
  assert.equal(moisDeFacture({ date: "2027-01-04", periode: { debut: "2026-12-01", fin: "2026-12-31" } }), "2026-12");
  assert.equal(moisDeFacture({ date: "2026-12-04", periode: { debut: "2026-12-01", fin: "2027-02-28" } }), "2026-12");
  assert.equal(moisDeFacture({ date: "", periode: null }), "");
});

test("journal de paie : colonnes reconnues, titre au-dessus, totaux écartés, lignes d'une même personne additionnées", async () => {
  const csv = "Journal de paie;;;;;;\nMatricule;Nom;Prénom;Heures payées;Cumul brut;Salaire brut;Charges patronales\n1;DUPONT;Marie;151,67;24 000,00;2 100,50;880,10\n2;MARTIN;Luc;75;9 000;1.050,00;430,00\n2;MARTIN;Luc;5;;100;40\n;TOTAL;;;;3 250,50;1 350,10";
  const t = await lireTableau("paie.csv", new TextEncoder().encode(csv).buffer as ArrayBuffer);
  const { ligne, colonnes } = entetePaie(t);
  assert.deepEqual([ligne, colonnes], [1, { nom: 1, prenom: 2, heures: 3, brut: 5, charges: 6 }]);
  assert.deepEqual(lignesPaie(t.slice(2), colonnes), { erreurs: [], lignes: [{ nom: "DUPONT Marie", brut: 2100.5, charges: 880.1, heures: 151.67 }, { nom: "MARTIN Luc", brut: 1150, charges: 470, heures: 80 }] });
});

test("journal de paie : coût total à la place des charges, montant illisible signalé", () => {
  const c = colonnesPaie(["Salarié", "Brut", "Coût total employeur"]);
  assert.deepEqual(lignesPaie([["Luc Martin", "1000", "1420"]], c).lignes, [{ nom: "Luc Martin", brut: 1000, charges: 420, heures: null }]);
  assert.equal(lignesPaie([["Luc Martin", "mille", "1420"]], c).erreurs.length, 1);
  assert.equal(lignesPaie([["Luc Martin", "1000", ""]], c).erreurs.length, 1);
  assert.equal(lignesPaie([["Luc Martin", "1000", "1420"]], { nom: 0, brut: 1 }).erreurs.length, 1);
});

test("rapprochement des salariés : ordre des mots, civilité, nom seul, homonymes", () => {
  const s = [{ id: 1, nom: "Marie Dupont" }, { id: 2, nom: "Mme Laurent" }, { id: 3, nom: "Luc Martin" }, { id: 4, nom: "Paul Martin" }];
  assert.deepEqual(rapprocherSalaries(["DUPONT Marie", "LAURENT Sophie", "Martin", "Inconnu Jean"], s), [1, 2, null, null]);
  assert.deepEqual(rapprocherSalaries(["LAURENT Sophie", "LAURENT Anne"], s), [null, null]);
});
