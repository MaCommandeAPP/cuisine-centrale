// Tests avec la base de données (DATABASE_URL) : stock par espace et sélection des commandes à facturer.
// Les données créées portent le préfixe « TEST » et sont supprimées à la fin.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "../../lib/db";
import { opStock, fixerStock, stocksDe } from "../../lib/stock";
import { commandesAFacturer, livraisonsAFacturer } from "../../lib/gestion";
import { versDate } from "../../lib/dates";

const ESPACE = "TEST-stock";

after(async () => {
  await db.stockProduit.deleteMany({ where: { espace: ESPACE } });
  await db.commande.deleteMany({ where: { etablissement: { nom: { startsWith: "TEST " } } } });
  await db.etablissement.deleteMany({ where: { nom: { startsWith: "TEST " } } });
  await db.siteGestion.deleteMany({ where: { code: "TEST-PRIX" } });
  await db.utilisateur.deleteMany({ where: { email: "test-prix@code-gestion" } });
  await db.$disconnect();
});

test("stock : entrées, sorties et inventaire d'un espace", async () => {
  const p = await db.produit.findFirst({ select: { id: true } });
  assert.ok(p, "il faut au moins un produit (données d'exemple)");
  await db.$transaction([opStock(ESPACE, p.id, 1000), opStock(ESPACE, p.id, 500), opStock(ESPACE, p.id, -300)]);
  assert.equal((await stocksDe(ESPACE)).get(p.id), 1200);
  await fixerStock(ESPACE, p.id, 50);
  assert.equal((await stocksDe(ESPACE, [p.id])).get(p.id), 50);
  // Un autre espace n'est pas touché
  assert.equal((await stocksDe("TEST-autre")).get(p.id), undefined);
});

test("facturation : commandes confirmées, non facturées, jusqu'à la date de la facture", async () => {
  const e = await db.etablissement.create({ data: { nom: "TEST Facturation", type: "École" } });
  const cree = (date: string, statut: "BROUILLON" | "ENVOYEE" | "LIVREE" | "FACTUREE") =>
    db.commande.create({ data: { etablissementId: e.id, date: versDate(date), repas: "MIDI", statut } });
  await cree("2026-11-30", "LIVREE"); // mois précédent
  await cree("2026-12-01", "LIVREE");
  await cree("2026-12-02", "ENVOYEE");
  await cree("2026-12-03", "BROUILLON"); // non confirmée
  await cree("2026-12-04", "FACTUREE"); // déjà facturée
  await cree("2026-12-20", "ENVOYEE"); // après la date de la facture
  const l = await db.commande.findMany({ where: commandesAFacturer(e.id, "2026-12", versDate("2026-12-15")), orderBy: { date: "asc" } });
  assert.deepEqual(l.map((c) => c.date.toISOString().slice(0, 10)), ["2026-12-01", "2026-12-02"]);
});

test("facturation : prix propres au client, au repas puis à l'élément", async () => {
  const site = await db.siteGestion.create({ data: { code: "TEST-PRIX", nom: "Essai", type: "Cuisine centrale", accesCuisineCentrale: true, utilisateur: { create: { email: "test-prix@code-gestion", nom: "Essai", role: "GESTION" } } } });
  const e = await db.etablissement.create({ data: { nom: "TEST Prix", type: "École", cuisineId: site.id } });
  const convive = await db.typeConvive.findFirstOrThrow();
  const [entree, plat] = await Promise.all(["Entrée", "Plat"].map((composante) => db.recette.findFirstOrThrow({ where: { composante } })));
  await db.commande.create({ data: { etablissementId: e.id, date: versDate("2026-10-01"), repas: "MIDI", statut: "LIVREE", lignes: { create: [{ recetteId: entree.id, typeConviveId: convive.id, quantite: 8 }, { recetteId: plat.id, typeConviveId: convive.id, quantite: 10 }] } } });
  await db.tarifRepas.create({ data: { siteId: site.id, service: "Déjeuner", convive: convive.nom, prixHT: 5 } });
  const facture = async () => { const c = (await livraisonsAFacturer(site, "2026-10")).clients[0]; return { total: c.totalHT, repas: c.nbRepas, manquants: c.manquants.map((l) => l.service) }; };
  assert.deepEqual(await facture(), { total: 50, repas: 10, manquants: [] }); // tarif général
  const prix = (mode: string, element: string, prixHT: number) => db.tarifClient.create({ data: { etablissementId: e.id, mode, element, convive: convive.nom, prixHT } });
  await prix("REPAS", "Déjeuner", 4);
  assert.deepEqual(await facture(), { total: 40, repas: 10, manquants: [] });
  await db.etablissement.update({ where: { id: e.id }, data: { facturation: "ELEMENT" } });
  await prix("ELEMENT", "Déjeuner · Plat", 3);
  assert.deepEqual(await facture(), { total: 30, repas: 10, manquants: ["Déjeuner · Entrée"] });
  await prix("ELEMENT", "Déjeuner · Entrée", 1);
  assert.deepEqual(await facture(), { total: 38, repas: 10, manquants: [] });
});
