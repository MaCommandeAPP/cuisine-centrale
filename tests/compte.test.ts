// Compte du mois : provisions, colonnes N-1 / FDM / Compte, import N-1, type des pièces jointes, intérim sans charges.
import { test } from "node:test";
import assert from "node:assert/strict";
import { construireCompte, couleurEcheance, decouperMission, ecartATraiter, ecartMission, ligneControlee, lireReference, montantMission, provisionActive, provisionCouvre, typePiece, type Mouvements, familleAchat, STOCK_NON_REPARTI, tableauDenrees } from "../lib/compte-calcul";
import { paieDuMois } from "../lib/gestion";

test("provision : ce mois seulement, chaque mois, avec un dernier mois, soldée", () => {
  const p = (moisDebut: string, moisFin: string | null, ...soldes: string[]) => ({ moisDebut, moisFin, soldes: soldes.map((mois) => ({ mois })) });
  assert.equal(provisionActive(p("2026-12", "2026-12"), "2026-12"), true);
  assert.equal(provisionActive(p("2026-12", "2026-12"), "2027-01"), false);
  assert.equal(provisionActive(p("2026-12", null), "2027-05"), true);
  assert.equal(provisionActive(p("2026-12", null), "2026-11"), false);
  assert.equal(provisionActive(p("2026-12", "2027-02"), "2027-03"), false);
  const soldee = p("2026-11", null, "2026-12");
  assert.equal(provisionCouvre(soldee, "2026-12"), true);
  assert.equal(provisionActive(soldee, "2026-12"), false);
  assert.equal(provisionActive(soldee, "2027-01"), true);
});

const mvt = (x: Partial<Mouvements["postes"]>, vide = false): Mouvements => ({
  jours: vide ? 0 : 20, repas: vide ? 0 : 1000, vide, postes: { VENTES: [], DENREES: [], PERSONNEL: [], TRANSPORTS: [], GENERAUX: [], FINANCIERS: [], GESTION: [], ...x },
});
const poste = (c: ReturnType<typeof construireCompte>, code: string) => c.postes.find((p) => p.code === code)!;

test("compte : totaux par colonne, une ligne sans pièce contrôlée reste vide", () => {
  const c = construireCompte(mvt({
    VENTES: [{ libelle: "Ventes", fdm: 5000, compte: null }],
    DENREES: [{ libelle: "Achats", fdm: -2000, compte: -1500 }],
    GENERAUX: [{ libelle: "Eau", fdm: -100, compte: -100 }, { libelle: "Énergie", fdm: -400, compte: null }],
  }), mvt({}, true), new Map());
  assert.deepEqual(c.depenses, { n1: null, fdm: -2500, compte: -1600 });
  assert.equal(c.resultat.fdm, 2500);
  assert.equal(poste(c, "GENERAUX").compte, -100);
  assert.equal(poste(c, "TRANSPORTS").compte, null);
  assert.deepEqual(c.repas, { n1: null, fdm: 1000, compte: null });
});

test("contrôle du siège : une ligne n'entre dans Compte que contrôlée, au montant contrôlé", () => {
  const sans = { total: 0, controlees: null };
  assert.equal(ligneControlee("Stock", -80, sans, undefined).compte, null);
  assert.equal(ligneControlee("Stock", -80, sans, -80).compte, -80);
  assert.equal(ligneControlee("Stock", -80, sans, -75).compte, null); // changé depuis le contrôle
  // Rubrique avec 100 € de factures, dont 60 € de décade contrôlée, et 40 € de provision
  const l = ligneControlee("Eau", -140, { total: -100, controlees: -60 }, undefined);
  assert.deepEqual([l.compte, l.aControler, l.enAttente], [-60, -40, -40]);
  assert.equal(ligneControlee("Eau", -140, { total: -100, controlees: -100 }, -40).compte, -140);
});

test("date de clôture : vert avant, jaune le jour même, rouge le lendemain, vert une fois fait", () => {
  assert.deepEqual(["2026-12-09", "2026-12-10", "2026-12-11"].map((j) => couleurEcheance("2026-12-10", j, false)), ["vert", "jaune", "rouge"]);
  assert.equal(couleurEcheance("2026-12-10", "2027-01-15", true), "vert");
});

test("N-1 : le chiffre saisi l'emporte, sinon les données de l'an dernier", () => {
  const avant = mvt({ VENTES: [{ libelle: "Ventes", fdm: 4000, compte: null }], GENERAUX: [{ libelle: "Eau", fdm: -90, compte: null }] });
  const c = construireCompte(mvt({}), avant, new Map([["GENERAUX", 300], ["REPAS", 900]]));
  assert.equal(poste(c, "GENERAUX").n1, -300);
  assert.equal(poste(c, "GENERAUX").lignes.length, 0);
  assert.equal(poste(c, "VENTES").n1, 4000);
  assert.equal(c.resultat.n1, 3700);
  assert.equal(c.repas.n1, 900);
  assert.equal(c.jours.n1, 20);
});

test("import N-1 : montants français, charges négatives, erreurs signalées", () => {
  const r = lireReference([["Montants HT", "2025-01", "2025-02"], ["denrees", "-1 234,50 €", ""], ["Frais généraux", "0", "80"], ["Repas", "x"], ["Ventes", "5"], ["Chiffre d’affaires", "", "6"], ["Autre chose", "3"]]);
  assert.deepEqual(r.valeurs, [{ poste: "DENREES", mois: 1, montant: 1234.5 }, { poste: "GENERAUX", mois: 1, montant: 0 }, { poste: "GENERAUX", mois: 2, montant: 80 }, { poste: "VENTES", mois: 1, montant: 5 }, { poste: "VENTES", mois: 2, montant: 6 }]);
  assert.equal(r.erreurs.length, 2);
});

test("pièce jointe : reconnue par son contenu", () => {
  const o = (s: string) => new TextEncoder().encode(s);
  assert.equal(typePiece(o("%PDF-1.7")), "application/pdf");
  assert.equal(typePiece(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(typePiece(o("<html>")), null);
  assert.equal(typePiece(new Uint8Array()), null);
});

test("intérim : compté au montant de l'agence, sans charges patronales", () => {
  const salarie = { id: 1, contrat: "CDI", salaireBrut: 2000, etp: 1, entreeLe: new Date("2025-01-01"), sortieLe: null, profil: { lignes: [{ tauxPatronal: 40, actif: true }] } };
  const v = (interim: boolean) => [{ salarieId: null, mois: "2026-12", montantBrut: 1000, interim }];
  const calcul = (interim: boolean) => paieDuMois([salarie] as never, v(interim), "2026-12");
  const sans = paieDuMois([salarie] as never, [], "2026-12");
  assert.equal(calcul(true).interim, 1000);
  assert.equal(calcul(true).cout, sans.cout + 1000);
  assert.equal(calcul(true).brut, sans.brut);
  assert.ok(calcul(false).cout > sans.cout + 1000);
});

test("contrat « Intérim » : dans l'intérim, sans charges, hors des ETP salariés", () => {
  const s = (id: number, contrat: string) => ({ id, contrat, salaireBrut: 2000, etp: 1, entreeLe: new Date("2025-01-01"), sortieLe: null, profil: { lignes: [{ tauxPatronal: 40 }] } });
  const p = paieDuMois([s(1, "CDI"), s(2, "Intérim")] as never, [{ salarieId: 1, mois: "2026-12", montantBrut: 100, nature: "PRIME" }, { salarieId: null, mois: "2026-12", montantBrut: 50, nature: "HEURES" }], "2026-12");
  assert.deepEqual([p.brut, p.interim, p.etp, p.etpInterim].map(Math.round), [2150, 2000, 1, 1]);
  assert.equal(Math.round(p.primes), 140);
  assert.equal(Math.round(p.autresVariables), 70);
  assert.equal(Math.round(p.cout), 2150 * 1.4 + 2000);
});

test("mission d'intérim : découpée par mois, heures conservées", () => {
  const d = (x: string) => new Date(`${x}T00:00:00Z`);
  // du lundi 28/12 au vendredi 08/01 : 4 jours ouvrés en décembre, 6 en janvier
  const parts = decouperMission(d("2026-12-28"), d("2027-01-08"), 70);
  assert.deepEqual(parts.map((p) => [p.mois, p.debut.toISOString().slice(0, 10), p.fin.toISOString().slice(0, 10), p.heures]), [["2026-12", "2026-12-28", "2026-12-31", 28], ["2027-01", "2027-01-01", "2027-01-08", 42]]);
  assert.deepEqual(decouperMission(d("2026-12-05"), d("2026-12-06"), 10).map((p) => p.heures), [10]); // un week-end
  const trois = decouperMission(d("2026-10-15"), d("2026-12-15"), 100);
  assert.equal(Math.round(trois.reduce((t, p) => t + p.heures, 0) * 100) / 100, 100);
});

test("mission d'intérim : prévu jusqu'à la facture, puis heures facturées et écart", () => {
  const m = { heuresPrevues: 17.5, tauxHT: 23.8, heuresFacturees: 18.5, ecartAccepte: false, depenseId: 4 };
  assert.equal(montantMission({ ...m, depenseId: null }), 416.5);
  assert.equal(montantMission(m), 440.3);
  assert.equal(ecartMission(m), 1);
  assert.equal(ecartATraiter(m), true);
  assert.equal(ecartATraiter({ ...m, ecartAccepte: true }), false);
  assert.equal(ecartATraiter({ ...m, depenseId: null }), false);
});

test("denrées par famille : le stock ne compte qu'avec deux inventaires, et par famille s'ils sont détaillés", () => {
  const achats = [{ categorie: "Épicerie", montantHT: 100 }, { categorie: "Boissons", montantHT: 40 }], cessions = [{ categorie: "Épicerie", montantHT: -10 }];
  const inv = (q: number) => ({ valeurHT: q * 2, lignes: [{ famille: "Épicerie", quantite: q, prixUnitaireHT: 2 }] });
  const base = { familles: ["Boissons", "Épicerie"], achats, cessions, jours: 10 };
  const d = tableauDenrees({ ...base, debut: inv(30), fin: inv(20) });
  assert.deepEqual(d.lignes.map((l) => [l.famille, l.consomme]), [["Boissons", 40], ["Épicerie", 110]]);
  assert.equal(d.total.consomme, 150);
  assert.ok(Math.abs(d.lignes[1].joursStock! - 40 / 11) < 1e-9);
  assert.equal(tableauDenrees({ ...base, debut: null, fin: inv(20) }).total.consomme, 130);
  const global = tableauDenrees({ ...base, debut: { valeurHT: 60, lignes: [] }, fin: inv(20) });
  assert.deepEqual(global.lignes.map((l) => [l.famille, l.consomme]), [["Boissons", 40], ["Épicerie", 90], [STOCK_NON_REPARTI, 20]]);
});

test("famille d'achat d'un produit du catalogue", () => {
  const c = ["Viandes et poissons", "Fruits et légumes", "Produits laitiers et œufs", "Épicerie", "Pain et viennoiseries", "Surgelés", "Boissons", "Autres denrées"];
  const attendu: Record<string, string> = { "Produits de la mer": c[0], Viande: c[0], Volailles: c[0], "Légumes": c[1], "Légumes surgelés": c[5], Ovoproduits: c[2], "Œufs": c[2], "Fromages": c[2], "Épicerie": c[3], "Aides culinaires": c[3], Boulangerie: c[4], "Pâtisserie": c[4], Surgelés: c[5], "Boissons fraîches": c[6], Divers: c[7] };
  for (const [f, r] of Object.entries(attendu)) assert.equal(familleAchat(f, c), r, f);
  assert.equal(familleAchat(null, c), c[7]);
  assert.equal(familleAchat("Viande", []), "Autres denrées");
});
