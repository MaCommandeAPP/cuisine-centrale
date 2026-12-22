// Comptage des repas facturés et des totaux de facture.
import { test } from "node:test";
import assert from "node:assert/strict";
import { quantitesAFacturer, prixClient, repasDeCommande, SERVICE_DU_REPAS } from "../lib/repas";
import { totauxFacture } from "../lib/factures";

let recetteId = 0; // chaque ligne : un plat différent
const l = (quantite: number, composante: string, convive: string, texture = "Normale", option: string | null = null) => ({ recetteId: ++recetteId, texture, option, quantite, recette: { composante }, typeConvive: { nom: convive } });

test("un repas = la composante la plus commandée, par type de convive", () => {
  const r = repasDeCommande([
    l(50, "Entrée", "Élémentaire"), l(30, "Plat", "Élémentaire"), l(20, "Plat", "Élémentaire"), l(50, "Dessert", "Élémentaire"),
    l(10, "Plat", "Adulte"), l(8, "Dessert", "Adulte"),
  ]);
  // Deux plats au choix (30 + 20) font 50 repas, pas 100
  assert.equal(r.get("Élémentaire"), 50);
  assert.equal(r.get("Adulte"), 10);
});

test("deux garnitures servies ensemble ne comptent qu'une fois", () => {
  const compter = (...lignes: ReturnType<typeof l>[]) => repasDeCommande(lignes).get("Adulte");
  assert.equal(compter(l(30, "Plat", "Adulte"), l(30, "Garniture", "Adulte"), l(30, "Garniture", "Adulte")), 30);
  // Une garniture moins demandée : la plus commandée fait foi
  assert.equal(compter(l(30, "Garniture", "Adulte"), l(10, "Garniture", "Adulte")), 30);
  // Option de régime : remplace une garniture pour 3 convives
  assert.equal(compter(l(30, "Garniture", "Adulte"), l(27, "Garniture", "Adulte"), l(3, "Garniture", "Adulte", "Normale", "Sans gluten")), 30);
  assert.equal(compter(l(27, "Garniture", "Adulte"), l(3, "Garniture", "Adulte", "Normale", "Sans gluten")), 30);
  // Textures différentes : des convives différents
  assert.equal(compter(l(30, "Garniture", "Adulte"), l(30, "Garniture", "Adulte"), l(5, "Garniture", "Adulte", "Mixée"), l(5, "Garniture", "Adulte", "Mixée")), 35);
});

test("commande vide : aucun repas", () => {
  assert.equal(repasDeCommande([]).size, 0);
});

test("services des repas", () => {
  assert.equal(SERVICE_DU_REPAS.MIDI, "Déjeuner");
  assert.equal(SERVICE_DU_REPAS.SOIR, "Dîner");
});

test("totaux d'une facture ventilés par taux de TVA, arrondis au centime", () => {
  const t = totauxFacture([{ quantite: 405, prixHT: 3.8, tauxTva: 10 }, { quantite: 3, prixHT: 1.333, tauxTva: 5.5 }]);
  assert.deepEqual(t.ventilation, [{ taux: 5.5, base: 4, tva: 0.22 }, { taux: 10, base: 1539, tva: 153.9 }]);
  assert.equal(Math.round(t.ttc * 100) / 100, 1697.12);
});

test("un avoir (quantités négatives) annule la facture", () => {
  const lignes = [{ quantite: 405, prixHT: 3.8, tauxTva: 10 }];
  const t = totauxFacture([...lignes, ...lignes.map((x) => ({ ...x, quantite: -x.quantite }))]);
  assert.equal(t.ttc, 0);
});

test("quantités à facturer : au repas, goûter compris ou à part, puis à l'élément", () => {
  const lignes = [
    l(50, "Entrée", "Adulte"), l(30, "Plat", "Adulte"), l(22, "Plat", "Adulte"), l(52, "Garniture", "Adulte"), l(52, "Garniture", "Adulte"), l(60, "Goûter", "Adulte"), l(10, "Plat", "Enfant"),
  ];
  assert.deepEqual([...quantitesAFacturer("MIDI", lignes, "REPAS", false)], [["Déjeuner|Adulte", 60], ["Déjeuner|Enfant", 10]]);
  assert.deepEqual([...quantitesAFacturer("MIDI", lignes, "REPAS", true)], [["Déjeuner|Adulte", 52], ["Déjeuner|Enfant", 10], ["Goûter|Adulte", 60]]);
  assert.deepEqual([...quantitesAFacturer("SOIR", lignes, "ELEMENT", false)], [["Dîner · Entrée|Adulte", 50], ["Dîner · Plat|Adulte", 52], ["Dîner · Garniture|Adulte", 52], ["Goûter|Adulte", 60], ["Dîner · Plat|Enfant", 10]]);
});

test("prix d'un client : le sien, sinon le tarif général (au repas seulement)", () => {
  const generaux = [{ service: "Déjeuner", convive: "Adulte", prixHT: 5, tauxTva: 10 }];
  const p = (mode: string, element: string, prixHT: number | null, tauxTva = 10) => ({ mode, element, convive: "Adulte", prixHT, tauxTva });
  assert.deepEqual(prixClient("REPAS", "Déjeuner", "Adulte", [], generaux), { prixHT: 5, tauxTva: 10 });
  assert.deepEqual(prixClient("REPAS", "Déjeuner", "Adulte", [p("REPAS", "Déjeuner", 4.2, 5.5)], generaux), { prixHT: 4.2, tauxTva: 5.5 });
  assert.deepEqual(prixClient("REPAS", "Déjeuner", "Adulte", [p("REPAS", "Déjeuner", null, 5.5)], generaux), { prixHT: 5, tauxTva: 5.5 });
  assert.deepEqual(prixClient("ELEMENT", "Déjeuner · Pain", "Adulte", [p("ELEMENT", "Déjeuner · Pain", 0)], generaux), { prixHT: 0, tauxTva: 10 });
  assert.equal(prixClient("ELEMENT", "Plat", "Adulte", [p("REPAS", "Déjeuner", 4)], generaux).prixHT, null);
});
