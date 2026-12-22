// Compte du mois avec la base (DATABASE_URL) : provisions, factures qui les soldent, contrôle du siège, N-1.
// Les données créées appartiennent au code de gestion « ESSAI-COMPTE », supprimé à la fin.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "../../lib/db";
import { compteDuMois } from "../../lib/compte";
import { analyseSite } from "../../lib/gestion";
import { versDate } from "../../lib/dates";

const CODE = "ESSAI-COMPTE", EMAIL = "essai-compte@code-gestion";
const nettoyer = async () => { await db.siteGestion.deleteMany({ where: { code: CODE } }); await db.utilisateur.deleteMany({ where: { email: EMAIL } }); };
after(async () => { await nettoyer(); await db.$disconnect(); });

test("une provision compte jusqu'à sa facture, et revient si la facture est supprimée", async () => {
  await nettoyer();
  const site = await db.siteGestion.create({ data: { code: CODE, nom: "Essai", type: "Restaurant scolaire", services: ["Déjeuner"], convives: ["Adultes"], utilisateur: { create: { email: EMAIL, nom: "Essai", role: "GESTION" } } } });
  const col = async (code: string, mois: string) => { const p = (await compteDuMois(site, mois)).postes.find((x) => x.code === code)!; return { n1: p.n1, fdm: p.fdm, compte: p.compte }; };
  const p = await db.provision.create({ data: { siteId: site.id, categorie: "Énergie (électricité, gaz)", montantHT: 1000, moisDebut: "2031-01" } });
  assert.equal((await col("GENERAUX", "2031-01")).fdm, -1000);
  assert.equal((await col("GENERAUX", "2031-02")).fdm, -1000);
  assert.equal((await analyseSite(site.id, "2031-01", "2031-03")).provisionsHT, 3000);

  // Facture datée de février, comptée en janvier, qui remplace la provision de janvier
  const envoi = await db.envoiDecade.create({ data: { siteId: site.id, mois: "2031-02", decade: 1, statut: "CONTROLE" } });
  const d = await db.depense.create({ data: { siteId: site.id, nature: "FRAIS", date: versDate("2031-02-03"), mois: "2031-01", categorie: p.categorie, montantHT: 1080, tauxTva: 20, envoiId: envoi.id, soldes: { create: { provisionId: p.id, mois: "2031-01" } } } });
  assert.deepEqual(await col("GENERAUX", "2031-01"), { n1: null, fdm: -1080, compte: -1080 });
  assert.deepEqual(await col("GENERAUX", "2031-02"), { n1: null, fdm: -1000, compte: null });

  await db.depense.delete({ where: { id: d.id } });
  assert.deepEqual(await col("GENERAUX", "2031-01"), { n1: null, fdm: -1000, compte: null });

  await db.compteReference.create({ data: { siteId: site.id, mois: "2030-01", poste: "GENERAUX", montant: 950 } });
  assert.equal((await col("GENERAUX", "2031-01")).n1, -950);
});
