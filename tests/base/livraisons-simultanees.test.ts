// Tests avec la base de données (DATABASE_URL) : plan de livraison préparé par plusieurs personnes au même instant.
// Les données créées portent le préfixe « ESSAI » (et une date lointaine) et sont supprimées à la fin.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "../../lib/db";
import { preparerLivraisons } from "../../lib/livraisons";
import { versDate } from "../../lib/dates";

const LIVRAISON = versDate("2031-01-14"); // mardi, pour les repas du mercredi
const REPAS = versDate("2031-01-15");

after(async () => {
  await db.tourneeJour.deleteMany({ where: { date: LIVRAISON } });
  await db.commande.deleteMany({ where: { etablissement: { nom: { startsWith: "ESSAI " } } } });
  await db.etablissement.deleteMany({ where: { nom: { startsWith: "ESSAI " } } });
  await db.tournee.deleteMany({ where: { nom: { startsWith: "ESSAI " } } });
  await db.$disconnect();
});

test("premières ouvertures simultanées de la journée : aucune erreur, aucun doublon", async () => {
  const tournee = await db.tournee.create({ data: { nom: "ESSAI Tournée", couleur: "#2563eb", heureDepart: "14:00" } });
  const [recette, convive] = await Promise.all([db.recette.findFirst({ select: { id: true } }), db.typeConvive.findFirst({ select: { id: true } })]);
  assert.ok(recette && convive, "il faut au moins une recette et un type de convive (données d'exemple)");
  const clients = await Promise.all([1, 2, 3].map((n) => db.etablissement.create({ data: { nom: `ESSAI Client ${n}`, type: "École", tourneeId: tournee.id, ordreTournee: n } })));
  for (const e of clients) await db.commande.create({ data: { etablissementId: e.id, date: REPAS, repas: "MIDI", statut: "ENVOYEE", lignes: { create: [{ recetteId: recette.id, typeConviveId: convive.id, quantite: 10 }] } } });

  await Promise.all(Array.from({ length: 8 }, () => preparerLivraisons(LIVRAISON)));

  const jours = await db.tourneeJour.findMany({ where: { date: LIVRAISON, tourneeId: tournee.id }, include: { arrets: { orderBy: { ordre: "asc" } } } });
  assert.equal(jours.length, 1);
  assert.deepEqual(jours[0].arrets.map((a) => [a.etablissementId, a.ordre]), clients.map((e, i) => [e.id, (i + 1) * 10]));
});
