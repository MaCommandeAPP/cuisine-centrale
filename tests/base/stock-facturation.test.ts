// Tests avec la base de données (DATABASE_URL) : stock par espace et sélection des commandes à facturer.
// Les données créées portent le préfixe « TEST » et sont supprimées à la fin.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "../../lib/db";
import { opStock, fixerStock, stocksDe } from "../../lib/stock";
import { commandesAFacturer } from "../../lib/gestion";
import { versDate } from "../../lib/dates";

const ESPACE = "TEST-stock";

after(async () => {
  await db.stockProduit.deleteMany({ where: { espace: ESPACE } });
  await db.commande.deleteMany({ where: { etablissement: { nom: { startsWith: "TEST " } } } });
  await db.etablissement.deleteMany({ where: { nom: { startsWith: "TEST " } } });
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
