// Jours prévus et jours de référence du prévisionnel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { associerReferences, estDateISO, joursAPrevoir, repartirPrevision } from "../lib/previsionnel-calcul";
import { versDate, versISO } from "../lib/dates";

const texte = (l: { date: Date; reference: Date }[]) => l.map((c) => `${versISO(c.date)} < ${versISO(c.reference)}`);

test("semaine à prévoir : du lundi au dimanche du jour affiché", () => {
  const j = joursAPrevoir(versDate("2026-12-23"), "semaine").map(versISO);
  assert.equal(j.length, 7);
  assert.deepEqual([j[0], j[6]], ["2026-12-21", "2026-12-27"]);
});

test("d'après une semaine : chaque jour reprend le même jour de la semaine", () => {
  // Référence donnée en milieu de semaine : c'est toute sa semaine qui sert
  const c = associerReferences(joursAPrevoir(versDate("2026-12-23"), "semaine"), "semaine", versDate("2026-12-10"));
  assert.deepEqual([texte(c)[0], texte(c)[6]], ["2026-12-21 < 2026-12-07", "2026-12-27 < 2026-12-13"]);
});

test("d'après un jour précis : seuls les jours suivants sont prévus", () => {
  const c = associerReferences(joursAPrevoir(versDate("2026-12-23"), "semaine"), "jour", versDate("2026-12-25"));
  assert.deepEqual(texte(c), ["2026-12-26 < 2026-12-25", "2026-12-27 < 2026-12-25"]);
  assert.equal(associerReferences([versDate("2026-12-23")], "jour", versDate("2026-12-23")).length, 0);
});

test("dates saisies", () => {
  assert.ok(estDateISO("2026-12-23"));
  for (const x of ["", "2026-02-30", "2026-13-01", "demain"]) assert.equal(estDateISO(x), false);
});

// ---------- Répartition sur les plats du menu ----------
const plat = (recetteId: number, composante: string, plus: { option?: string; regimes?: string[]; textures?: string[] } = {}) =>
  ({ recetteId, option: plus.option ?? null, recette: { composante, regimes: plus.regimes ?? [], textures: plus.textures ?? ["Normale"] } });
const ref = (recetteId: number, composante: string, quantite: number, plus: { option?: string; regimes?: string[]; texture?: string } = {}) =>
  ({ recetteId, typeConviveId: 1, texture: plus.texture ?? "Normale", quantite, option: plus.option ?? null, recette: { composante, regimes: plus.regimes ?? [] } });
const VEG = { regimes: ["Végétarien"] };
const repartir = (n: number, nRef: number, plats: ReturnType<typeof plat>[], refs: ReturnType<typeof ref>[], compo = ["Entrée", "Plat", "Garniture", "Dessert"]) =>
  repartirPrevision([{ typeConviveId: 1, quantite: n }], plats, refs, new Set(compo), new Map(nRef ? [[1, nRef]] : []));
const parPlat = (r: ReturnType<typeof repartir>) => Object.fromEntries(r.lignes.map((l) => [`${l.recetteId}${l.texture === "Normale" ? "" : ` ${l.texture}`}`, l.quantite]));

test("plats au choix : la part végétarienne suit, le reste est partagé entre les autres plats", () => {
  const r = repartir(100, 100, [plat(1, "Plat"), plat(2, "Plat"), plat(3, "Plat", VEG)], [ref(8, "Plat", 85), ref(9, "Plat", 15, VEG)]);
  assert.deepEqual(parPlat(r), { 1: 43, 2: 42, 3: 15 });
});

test("composantes : non prise alors que proposée = rien ; pas proposée au jour de référence = tous les convives", () => {
  const r = repartir(50, 50, [plat(1, "Plat"), plat(2, "Entrée"), plat(3, "Goûter")], [ref(8, "Plat", 50)]);
  assert.deepEqual(parPlat(r), { 1: 50, 3: 50 });
});

test("garnitures servies ensemble : chacune pour tous les convives", () => {
  assert.deepEqual(parPlat(repartir(40, 40, [plat(1, "Garniture"), plat(2, "Garniture")], [ref(8, "Garniture", 40)])), { 1: 40, 2: 40 });
  assert.deepEqual(parPlat(repartir(40, 40, [plat(1, "Garniture")], [ref(8, "Garniture", 40), ref(9, "Garniture", 40)])), { 1: 40 });
});

test("options et textures : gardées si le menu les propose, sinon plat standard", () => {
  const refs = [ref(7, "Plat", 60), ref(8, "Plat", 10, { option: "Sans porc" }), ref(7, "Plat", 15, { texture: "Mixée" })];
  assert.deepEqual(parPlat(repartir(85, 85, [plat(1, "Plat", { textures: ["Normale", "Mixée"] }), plat(2, "Plat", { option: "Sans porc" })], refs)), { 2: 10, 1: 60, "1 Mixée": 15 });
  const r = repartir(85, 85, [plat(1, "Plat")], refs);
  assert.deepEqual([parPlat(r), r.texturesRemplacees], [{ 1: 85 }, 15]);
});

test("sans commande de référence, tous les convives prennent chaque composante ; sinon les quantités suivent les repas prévus", () => {
  assert.deepEqual(parPlat(repartir(31, 0, [plat(1, "Plat"), plat(2, "Plat", VEG), plat(3, "Dessert")], [])), { 1: 31, 3: 31 });
  assert.deepEqual(parPlat(repartir(50, 100, [plat(1, "Plat"), plat(3, "Dessert")], [ref(8, "Plat", 100), ref(9, "Dessert", 80)])), { 1: 50, 3: 40 });
});
