// Suivi des saisies et factures à contrôler du siège, avec la base de données (DATABASE_URL).
// Les sites créés portent le préfixe « SIEGE » et sont supprimés à la fin.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "../../lib/db";
import { versDate } from "../../lib/dates";
import { suiviSaisies } from "../../lib/siege";

const nettoyer = async () => {
  await db.siteGestion.deleteMany({ where: { code: { startsWith: "SIEGE-" } } });
  await db.utilisateur.deleteMany({ where: { email: { startsWith: "siege-" } } });
};
after(async () => { await nettoyer(); await db.$disconnect(); });

test("chaque case dit ce qui est fait, ce qui manque et ce qui n'est pas attendu", async () => {
  await nettoyer();
  const creer = (n: number, modules: string[], creeLe: string) => db.siteGestion.create({ data: { code: `SIEGE-${n}`, nom: `Site ${n}`, modules, creeLe: versDate(creeLe), utilisateur: { create: { email: `siege-${n}@test`, nom: `Site ${n}`, role: "GESTION" } } } });
  const complet = await creer(1, ["effectifs", "achats", "ventes", "frais"], "2025-01-01"), partiel = await creer(2, ["effectifs"], "2025-01-01"), recent = await creer(3, ["effectifs", "achats", "frais"], "2026-02-01");
  await db.frequentation.createMany({ data: ["2025-03-03", "2025-03-04"].flatMap((d) => ["Déjeuner", "Goûter"].map((service) => ({ siteId: complet.id, date: versDate(d), service, categorie: "Adultes", nbRepas: 10 }))) });
  await db.envoiDecade.createMany({ data: [{ siteId: complet.id, mois: "2025-03", decade: 1, statut: "CONTROLE", nbFactures: 2, totalHT: 1, totalTTC: 1 }, { siteId: complet.id, mois: "2025-03", decade: 2, statut: "A_CORRIGER", nbFactures: 1, totalHT: 1, totalTTC: 1 }] });
  await db.inventaire.create({ data: { siteId: complet.id, mois: "2025-03", valeurHT: 100 } });
  const etats = async (vendus: string[] | null) => (await suiviSaisies([complet, partiel, recent], "2025-03", vendus)).map((l) => l.cases.map((c) => c.etat));
  const [a, b, c] = await etats(null);
  assert.deepEqual(a, ["fait", "fait", "partiel", "manque", "manque", "sans", "fait", "manque"]);
  assert.deepEqual(b, ["manque", "sans", "sans", "sans", "sans", "sans", "sans", "sans"]);
  assert.deepEqual(c, ["attente", "attente", "attente", "attente", "sans", "sans", "attente", "attente"]);
  // Module non vendu à la société : rien n'est attendu
  assert.deepEqual((await etats(["effectifs"]))[0], ["fait", "sans", "sans", "sans", "sans", "sans", "sans", "sans"]);
  const [premier] = await suiviSaisies([complet], "2025-03", null);
  assert.equal(premier.cases[0].texte, "2 j, au 04/03");
});
