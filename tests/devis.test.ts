// Devis : totaux avec remise, lecture de la saisie, statuts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ligneRepas, lignesRemise, lireLignes, lireNombre, passagePermis, quantiteEnClair, statutAffiche, totauxDevis } from "../lib/devis";
import { totauxFacture } from "../lib/factures";

const ligne = (quantite: number, prixHT: number, tauxTva: number) => ({ designation: "x", quantite, unite: "repas", prixHT, tauxTva });

test("totaux : remise répartie par taux de TVA, acompte sur le TTC", () => {
  const t = totauxDevis([ligne(100, 4, 5.5), ligne(10, 60, 20)], 10, 30);
  assert.equal(t.brut, 1000);
  assert.equal(t.montantRemise, 100);
  assert.deepEqual(t.ventilation, [{ taux: 5.5, base: 360, tva: 19.8 }, { taux: 20, base: 540, tva: 108 }]);
  assert.equal(Math.round(t.ttc * 100), 102780);
  assert.equal(t.montantAcompte, 308.34);
  assert.equal(totauxDevis([], 10).ttc, 0);
});

test("la facture préparée depuis le devis a le même total", () => {
  const lignes = [ligne(1333, 4.235, 5.5), ligne(7, 13.99, 10), ligne(3, 0.333, 10)];
  const { ht, ttc } = totauxFacture([...lignes, ...lignesRemise(lignes, 7.5)]), d = totauxDevis(lignes, 7.5);
  assert.deepEqual([d.ht, d.ttc], [ht, ttc]);
  assert.deepEqual(lignesRemise(lignes, 0), []);
});

test("nombres et lignes saisis à la française", () => {
  assert.equal(lireNombre("1 250,50 €"), 1250.5);
  assert.equal(lireNombre(""), null);
  assert.equal(lireNombre("abc"), null);
  const lu = lireLignes(JSON.stringify([{ designation: " Buffet ", quantite: "2", unite: "", prixHT: "150,5", tauxTva: "10" }, { designation: "", quantite: "1", prixHT: "", tauxTva: "10" }]));
  assert.deepEqual(lu, { lignes: [{ designation: "Buffet", quantite: 2, unite: "unité", prixHT: 150.5, tauxTva: 10 }] });
  for (const x of [{ designation: "", prixHT: "3", quantite: "1", tauxTva: "10" }, { designation: "a", prixHT: "", quantite: "1", tauxTva: "10" }, { designation: "a", prixHT: "3", quantite: "0", tauxTva: "10" }, { designation: "a", prixHT: "3", quantite: "1", tauxTva: "" }])
    assert.ok("erreur" in lireLignes(JSON.stringify([x])));
  for (const x of ["", "{}", "null"]) assert.ok("erreur" in lireLignes(x));
});

test("ligne de repas et accord de l'unité", () => {
  const l = ligneRepas("Déjeuner · Maternelle", 80, 140, 3.5, 5.5);
  assert.equal(l.quantite, 11200);
  assert.equal(l.designation, "Déjeuner · Maternelle (80 par jour × 140 jours)");
  assert.equal(ligneRepas("Dîner · Adulte", 50, 1, 6, 10).designation, "Dîner · Adulte");
  assert.equal(quantiteEnClair(2, "heure"), "2 heures");
  assert.equal(quantiteEnClair(1.5, "heure"), "1,5 heure");
  assert.equal(quantiteEnClair(3, "repas"), "3 repas");
});

test("statuts : expiré le lendemain de la validité, passages permis", () => {
  const d = { statut: "ENVOYE", validite: new Date("2026-12-31T00:00:00Z") };
  assert.equal(statutAffiche(d, "2026-12-31"), "ENVOYE");
  assert.equal(statutAffiche(d, "2027-01-01"), "EXPIRE");
  assert.equal(statutAffiche({ ...d, statut: "ACCEPTE" }, "2027-01-01"), "ACCEPTE");
  assert.ok(passagePermis("BROUILLON", "ENVOYE") && passagePermis("ENVOYE", "ACCEPTE") && passagePermis("ACCEPTE", "ENVOYE"));
  assert.ok(!passagePermis("BROUILLON", "ACCEPTE") && !passagePermis("REFUSE", "BROUILLON") && !passagePermis("X", "ENVOYE"));
});
