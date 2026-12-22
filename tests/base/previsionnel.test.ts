// Prévisionnel des commandes clients, avec la base de données (DATABASE_URL).
// Les données créées portent le préfixe « PREVI » et sont supprimées à la fin.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "../../lib/db";
import { enregistrerPrevisions } from "../../lib/previsionnel";
import { calculerProduction } from "../../lib/production";
import { carteParDefaut } from "../../lib/menus";
import { ajouterJours, versDate } from "../../lib/dates";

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

test("production sur le prévisionnel : mêmes besoins que le réel quand le même menu revient ; le réel n'est pas touché", async () => {
  await nettoyer();
  const convive = await db.typeConvive.findFirstOrThrow({ where: { grammages: { some: {} } } });
  // Menu d'exemple : les mêmes plats reviennent deux jours plus tard
  const menu = await db.menu.findFirstOrThrow({ where: { carteId: (await carteParDefaut()).id, repas: "MIDI", plats: { some: {} } }, orderBy: { date: "asc" }, include: { plats: { include: { recette: true } } } });
  const date = ajouterJours(menu.date, 2);
  const e = await db.etablissement.create({ data: { nom: "PREVI Production", type: "École", services: { create: [1, 2, 3, 4, 5, 6, 7].map((jour) => ({ jour, repas: "MIDI" as const })) } } });
  const veg = (r: { regimes: string[] }) => r.regimes.includes("Végétarien");
  const lignes = menu.plats.map((p) => ({ recetteId: p.recetteId, typeConviveId: convive.id, quantite: p.composante !== "Plat" ? 50 : veg(p.recette) ? 8 : 42 }));
  await db.commande.create({ data: { etablissementId: e.id, date: menu.date, repas: "MIDI", statut: "LIVREE", lignes: { create: lignes } } });
  const filtre = { etablissement: { nom: { startsWith: "PREVI " } } };
  await enregistrerPrevisions(filtre.etablissement, [{ date, reference: menu.date }], null);

  const reel = await calculerProduction(menu.date, "MIDI", filtre);
  const previ = await calculerProduction(date, "MIDI", filtre, null, "previ");
  assert.ok(reel.besoins.length > 0);
  assert.deepEqual(previ.besoins, reel.besoins);
  assert.deepEqual(previ.portions, reel.portions);
  assert.equal(previ.totalRepas, 50);
  // Sans choisir le prévisionnel, rien n'est produit pour ce jour
  assert.equal((await calculerProduction(date, "MIDI", filtre)).commandes.length, 0);
  // Jour servi sans prévisionnel : signalé
  assert.match((await calculerProduction(ajouterJours(date, 1), "MIDI", filtre, null, "previ")).alertes.join(), /1 service\(s\) sans prévisionnel/);
});
