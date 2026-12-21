// Conditionnement par modèle : répartition d'un poids dans les contenants permis.
import { test } from "node:test";
import assert from "node:assert/strict";
import { repartir, type ContenantCalcul } from "../lib/conditionnement-calcul";

const GN = (id: number, libelle: string, poidsMax: number): ContenantCalcul => ({ id, libelle, collectif: true, poidsMin: null, poidsMax });
const BACS = [GN(1, "GN 1/1", 6000), GN(2, "GN 1/2", 3000), GN(3, "GN 1/4", 1400)];

test("les grands bacs sont remplis, le reste va dans le plus petit bac qui le contient", () => {
  const r = repartir(14_500, 100, 145, BACS);
  assert.deepEqual(r.map((x) => [x.c.libelle, x.nb, x.poids]), [["GN 1/1", 2, 6000], ["GN 1/2", 1, 2500]]);
});

test("petit reste : petit bac", () => {
  const r = repartir(900, 6, 150, BACS);
  assert.deepEqual(r.map((x) => [x.c.libelle, x.nb, x.poids]), [["GN 1/4", 1, 900]]);
});

test("contenant individuel : un par portion", () => {
  const r = repartir(1250, 10, 125, [{ id: 9, libelle: "Barquette", collectif: false, poidsMin: null, poidsMax: null }]);
  assert.deepEqual(r.map((x) => [x.c.libelle, x.nb, x.poids]), [["Barquette", 10, 125]]);
});

test("aucun poids : aucun contenant", () => {
  assert.equal(repartir(0, 10, 0, BACS).length, 0);
});
