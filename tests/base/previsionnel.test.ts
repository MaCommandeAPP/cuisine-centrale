// Prévisionnel des commandes clients, avec la base de données (DATABASE_URL).
// Les données créées portent le préfixe « PREVI » et sont supprimées à la fin.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "../../lib/db";
import { enregistrerPrevisions } from "../../lib/previsionnel";
import { versDate } from "../../lib/dates";

const nettoyer = async () => {
  await db.commande.deleteMany({ where: { etablissement: { nom: { startsWith: "PREVI " } } } });
  await db.etablissement.deleteMany({ where: { nom: { startsWith: "PREVI " } } });
};
after(async () => { await nettoyer(); await db.$disconnect(); });

test("prévisionnel repris des commandes de référence, pour tous les clients ou la sélection", async () => {
  await nettoyer();
  const [plat, dessert, convive] = await Promise.all([
    db.recette.findFirstOrThrow({ where: { composante: "Plat" } }), db.recette.findFirstOrThrow({ where: { composante: "Dessert" } }), db.typeConvive.findFirstOrThrow(),
  ]);
  const client = (nom: string) => db.etablissement.create({ data: { nom: `PREVI ${nom}`, type: "École", services: { create: [{ jour: 3, repas: "MIDI" }] } } });
  const [a, b, brouillon] = [await client("A"), await client("B"), await client("Brouillon")];
  const commander = (etablissementId: number, date: string, n: number, statut: "LIVREE" | "BROUILLON" = "LIVREE") => db.commande.create({ data: { etablissementId, date: versDate(date), repas: "MIDI", statut,
    lignes: { create: [{ recetteId: plat.id, typeConviveId: convive.id, quantite: n }, { recetteId: dessert.id, typeConviveId: convive.id, quantite: n - 5 }] } } });
  await commander(a.id, "2026-12-09", 40);
  await commander(b.id, "2026-12-09", 60);
  await commander(brouillon.id, "2026-12-09", 10, "BROUILLON");
  await commander(a.id, "2026-12-16", 45);

  const filtre = { nom: { startsWith: "PREVI " } };
  const date = versDate("2026-12-23");
  const lire = async () => Object.fromEntries((await db.prevision.findMany({ where: { etablissement: filtre }, include: { lignes: true } })).map((p) => [p.etablissementId, p.lignes.map((l) => l.quantite)]));

  // Plat et dessert font un seul repas ; un brouillon ne sert pas de référence
  assert.deepEqual(await enregistrerPrevisions(filtre, [{ date, reference: versDate("2026-12-09") }], null), { crees: 2, sansReference: 1, repas: 100 });
  assert.deepEqual(await lire(), { [a.id]: [40], [b.id]: [60] });

  // Sélection : seul le client coché est remplacé
  await enregistrerPrevisions(filtre, [{ date, reference: versDate("2026-12-16") }], [{ etablissementId: a.id, repas: "MIDI" }]);
  assert.deepEqual(await lire(), { [a.id]: [45], [b.id]: [60] });

  // Client sans commande à la date de référence : son prévisionnel reste ; les commandes réelles ne changent pas
  await enregistrerPrevisions(filtre, [{ date, reference: versDate("2026-12-16") }], null);
  assert.deepEqual(await lire(), { [a.id]: [45], [b.id]: [60] });
  assert.equal(await db.commande.count({ where: { etablissement: filtre, date } }), 0);
});
