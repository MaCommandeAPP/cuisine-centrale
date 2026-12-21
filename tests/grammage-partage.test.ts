import { test } from "node:test";
import assert from "node:assert/strict";
import { partsDuGrammage } from "../lib/grammage-partage";

const l = (id: number, recetteId: number, composante: string, typeConviveId = 1, texture = "Normale") => ({ id, recetteId, typeConviveId, texture, recette: { composante } });

test("deux garnitures au même repas : chacune la moitié du grammage", () => {
  const p = partsDuGrammage([l(1, 10, "Plat"), l(2, 20, "Garniture"), l(3, 21, "Garniture"), l(4, 30, "Dessert")]);
  assert.equal(p.get(1), 1);
  assert.equal(p.get(2), 0.5);
  assert.equal(p.get(3), 0.5);
  assert.equal(p.get(4), 1);
});

test("le partage se fait par type de convive et par texture", () => {
  const p = partsDuGrammage([l(1, 20, "Garniture", 1), l(2, 21, "Garniture", 1), l(3, 20, "Garniture", 2), l(4, 20, "Garniture", 1, "Mixée")]);
  assert.equal(p.get(1), 0.5);
  assert.equal(p.get(3), 1);
  assert.equal(p.get(4), 1);
});

test("deux plats au choix ne sont pas divisés", () => {
  const p = partsDuGrammage([l(1, 10, "Plat"), l(2, 11, "Plat")]);
  assert.equal(p.get(1), 1);
  assert.equal(p.get(2), 1);
});

test("une option de régime ne compte pas comme garniture en plus et reçoit la même part", () => {
  const p = partsDuGrammage([
    { id: 1, recetteId: 20, typeConviveId: 1, texture: "Normale", recette: { composante: "Garniture" } },
    { id: 2, recetteId: 21, typeConviveId: 1, texture: "Normale", recette: { composante: "Garniture" } },
    { id: 3, recetteId: 22, typeConviveId: 1, texture: "Normale", option: "Sans gluten", recette: { composante: "Garniture" } },
  ]);
  assert.equal(p.get(1), 0.5);
  assert.equal(p.get(3), 0.5);
});
