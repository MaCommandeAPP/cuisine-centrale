// Dates de livraison : livraison la veille (J-1), une livraison couvre les jours sans livraison qui suivent.
import { test } from "node:test";
import assert from "node:assert/strict";
import { joursConsommesSelon, dateLivraisonSelon } from "../lib/livraisons";
import { versDate, versISO, heureLimiteCommande } from "../lib/dates";

const TOUS = [0, 1, 2, 3, 4, 5, 6];
const LUN_VEN = [1, 2, 3, 4, 5];
const iso = (l: Date[]) => l.map(versISO);

test("livraison tous les jours : le lundi apporte le mardi", () => {
  assert.deepEqual(iso(joursConsommesSelon(versDate("2026-12-21"), TOUS)), ["2026-12-22"]);
});

test("livraison du lundi au vendredi : le vendredi apporte samedi, dimanche et lundi", () => {
  assert.deepEqual(iso(joursConsommesSelon(versDate("2026-12-25"), LUN_VEN)), ["2026-12-26", "2026-12-27", "2026-12-28"]);
  assert.deepEqual(iso(joursConsommesSelon(versDate("2026-12-22"), LUN_VEN)), ["2026-12-23"]);
});

test("pas de livraison un jour non livré", () => {
  assert.deepEqual(joursConsommesSelon(versDate("2026-12-26"), LUN_VEN), []);
});

test("date de livraison d'un jour de consommation", () => {
  assert.equal(versISO(dateLivraisonSelon(versDate("2026-12-22"), TOUS)), "2026-12-21");
  // Repas du lundi 28 : livrés le vendredi 25
  assert.equal(versISO(dateLivraisonSelon(versDate("2026-12-28"), LUN_VEN)), "2026-12-25");
  assert.equal(versISO(dateLivraisonSelon(versDate("2026-12-27"), LUN_VEN)), "2026-12-25");
});

test("les deux calculs sont cohérents sur un mois", () => {
  for (const jours of [TOUS, LUN_VEN, [1, 3, 5]]) {
    for (let j = 1; j <= 31; j++) {
      const livraison = versDate(`2026-12-${String(j).padStart(2, "0")}`);
      for (const conso of joursConsommesSelon(livraison, jours)) assert.equal(versISO(dateLivraisonSelon(conso, jours)), versISO(livraison));
    }
  }
});

test("heure limite de commande à l'heure de Paris (hiver et été)", () => {
  // J-2 à 10:00 heure de Paris = 09:00 UTC en hiver, 08:00 UTC en été
  assert.equal(heureLimiteCommande(versDate("2026-12-23"), 2, "10:00").toISOString(), "2026-12-21T09:00:00.000Z");
  assert.equal(heureLimiteCommande(versDate("2026-07-10"), 2, "10:00").toISOString(), "2026-07-08T08:00:00.000Z");
});
