// Facture lue, avec la base (DATABASE_URL) : rubrique habituelle, provision, doublon, mois terminé, mission d'intérim.
// Les données créées appartiennent au code de gestion « ESSAI-LECTURE », supprimé à la fin.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { db } from "../../lib/db";
import { versDate } from "../../lib/dates";
import { lireFactureElectronique } from "../../lib/facture-electronique";
import { preremplir } from "../../lib/lecture-facture";

const CODE = "ESSAI-LECTURE", EMAIL = "essai-lecture@code-gestion", ENERGIE = "Énergie (électricité, gaz)", RUBRIQUES = [ENERGIE, "Intérim"];
const nettoyer = async () => { await db.siteGestion.deleteMany({ where: { code: CODE } }); await db.utilisateur.deleteMany({ where: { email: EMAIL } }); };
after(async () => { await nettoyer(); await db.$disconnect(); });
const lire = (nom: string) => lireFactureElectronique(new Uint8Array(readFileSync(new URL(`../factures/${nom}`, import.meta.url))))!;

test("le formulaire est complété avec ce que le site connaît", async () => {
  await nettoyer();
  const site = await db.siteGestion.create({ data: { code: CODE, nom: "Essai", utilisateur: { create: { email: EMAIL, nom: "Essai", role: "GESTION" } } } }), siteId = site.id;
  const elec = lire("factur-x-electricite.pdf");
  const inconnu = await preremplir(site, elec, "ELECTRONIQUE", RUBRIQUES, true);
  assert.deepEqual([inconnu.mois, inconnu.repartition.map((l) => l.categorie), inconnu.alertes], ["2026-11", ["", ""], []]);

  const depense = { siteId, nature: "FRAIS", fournisseur: "Energie exemple", categorie: ENERGIE, montantHT: 900, tauxTva: 20 };
  await db.depense.create({ data: { ...depense, date: versDate("2026-10-05"), numeroFacture: "EL-1" } });
  const p = await db.provision.create({ data: { siteId, categorie: ENERGIE, fournisseur: "Énergie Exemple", montantHT: 1000, moisDebut: "2026-10" } });
  const connu = await preremplir(site, elec, "ELECTRONIQUE", RUBRIQUES, true);
  assert.deepEqual([connu.fournisseur, connu.repartition.map((l) => l.categorie), connu.provisions], ["Energie exemple", [ENERGIE, ENERGIE], [p.id]]);
  assert.deepEqual((await preremplir(site, elec, "ELECTRONIQUE", ["Intérim"], true)).repartition.map((l) => l.categorie), ["", ""], "rubrique d'un module fermé");

  await db.clotureMois.create({ data: { siteId, mois: "2026-11" } });
  await db.depense.create({ data: { ...depense, date: versDate("2026-12-04"), numeroFacture: "el-2026-1187" } });
  const tard = await preremplir(site, elec, "ELECTRONIQUE", RUBRIQUES, true);
  assert.deepEqual([tard.mois, tard.alertes.length], ["2026-12", 2]);

  const m = await db.missionInterim.create({ data: { siteId, mois: "2026-12", nom: "Paul Durand", agence: "INTERIM PLUS", debut: versDate("2026-12-07"), fin: versDate("2026-12-10"), heuresPrevues: 28, tauxHT: 25 } });
  const interim = await preremplir(site, lire("ubl-interim.xml"), "ELECTRONIQUE", RUBRIQUES, true);
  assert.deepEqual([interim.repartition, interim.heures], [[{ categorie: "Intérim", montantHT: 800, tauxTva: 20 }], { [m.id]: 31.5 }]);
  assert.deepEqual((await preremplir(site, lire("ubl-interim.xml"), "ELECTRONIQUE", [ENERGIE], false)).heures, {}, "sans le module Personnel, aucune mission");
});
