// Jours prévus et jours de référence du prévisionnel.
import { test } from "node:test";
import assert from "node:assert/strict";
import { associerReferences, estDateISO, joursAPrevoir } from "../lib/previsionnel-calcul";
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
