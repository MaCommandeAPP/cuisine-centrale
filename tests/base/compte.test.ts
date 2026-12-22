// Compte du mois avec la base (DATABASE_URL) : provisions, factures qui les soldent, contrôle du siège, N-1.
// Les données créées appartiennent aux codes de gestion « ESSAI-COMPTE » et « ESSAI-COMPTE-2 », supprimés à la fin.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "../../lib/db";
import { compteDuMois } from "../../lib/compte";
import { analyseSite } from "../../lib/gestion";
import { versDate } from "../../lib/dates";
import { mouvementsDuMois, rubriquesFrais } from "../../lib/compte";
import { paieAFiger } from "../../lib/gestion";
import { lignesAControler } from "../../lib/compte-calcul";
import { etatDuMois, moisVerrouille } from "../../lib/cloture";

const CODE = "ESSAI-COMPTE", EMAIL = "essai-compte@code-gestion", CODE2 = "ESSAI-COMPTE-2", EMAIL2 = "essai-compte-2@code-gestion";
const nettoyer = async () => { await db.siteGestion.deleteMany({ where: { code: { in: [CODE, CODE2] } } }); await db.utilisateur.deleteMany({ where: { email: { in: [EMAIL, EMAIL2] } } }); };
after(async () => { await nettoyer(); await db.$disconnect(); });

const nouveauSite = async () => {
  await nettoyer();
  return db.siteGestion.create({ data: { code: CODE, nom: "Essai", type: "Restaurant scolaire", services: ["Déjeuner"], convives: ["Adultes"], utilisateur: { create: { email: EMAIL, nom: "Essai", role: "GESTION" } } } });
};

test("une provision compte jusqu'à sa facture, et revient si la facture est supprimée", async () => {
  const site = await nouveauSite();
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

test("intérim : la mission compte jusqu'à la facture ; formation et paie réelle vont au personnel, pas aux frais", async () => {
  const site = await nouveauSite();
  const profil = await db.profilCharges.findFirstOrThrow();
  await db.salarie.create({ data: { siteId: site.id, nom: "Essai", poste: "Cuisinier", salaireBrut: 2000, profilId: profil.id, entreeLe: versDate("2030-01-01") } });
  const mission = await db.missionInterim.create({ data: { siteId: site.id, mois: "2031-01", nom: "Essai", agence: "Agence", debut: versDate("2031-01-06"), fin: versDate("2031-01-10"), heuresPrevues: 35, tauxHT: 20 } });
  let a = await analyseSite(site.id, "2031-01", "2031-01");
  assert.equal(a.interim, 700);
  assert.equal(a.provisionsHT, 700);
  assert.equal(a.fraisHT, 0);
  assert.ok(Math.abs(a.etp - (1 + 35 / 151.67)) < 0.001);

  const envoi = await db.envoiDecade.create({ data: { siteId: site.id, mois: "2031-01", decade: 2, statut: "CONTROLE" } });
  const facture = await db.depense.create({ data: { siteId: site.id, nature: "FRAIS", date: versDate("2031-01-12"), categorie: "Intérim", montantHT: 720, tauxTva: 20, envoiId: envoi.id } });
  await db.missionInterim.update({ where: { id: mission.id }, data: { depenseId: facture.id, heuresFacturees: 36 } });
  await db.depense.create({ data: { siteId: site.id, nature: "FRAIS", date: versDate("2031-01-13"), categorie: "Formation", montantHT: 150, tauxTva: 20 } });
  await db.paieReelle.create({ data: { siteId: site.id, mois: "2031-01", brut: 2100, charges: 800 } });
  a = await analyseSite(site.id, "2031-01", "2031-01");
  assert.equal(a.interim, 720);
  assert.equal(a.fraisHT, 0);
  assert.equal(a.ecartsInterim.length, 1);
  assert.equal(a.personnel, 2100 + 800 + 720 + 150);
  const p = (await compteDuMois(site, "2031-01")).postes.find((x) => x.code === "PERSONNEL")!;
  assert.equal(p.fdm, -3770);
  assert.equal(p.compte, -720); // la facture de la décade contrôlée ; la paie et la formation attendent le siège
  const { groupeDe } = await rubriquesFrais();
  const controler = async () => { for (const l of lignesAControler(await mouvementsDuMois(site, "2031-01", groupeDe))) await db.controleCompte.upsert({ where: { siteId_mois_poste_libelle: { siteId: site.id, mois: "2031-01", poste: l.poste, libelle: l.libelle } }, update: { montant: l.montant }, create: { siteId: site.id, mois: "2031-01", poste: l.poste, libelle: l.libelle, montant: l.montant, par: "Siège" } }); };
  await controler();
  assert.equal((await compteDuMois(site, "2031-01")).aControler, 0);

  await db.depense.delete({ where: { id: facture.id } });
  assert.equal((await analyseSite(site.id, "2031-01", "2031-01")).interim, 700);
});

test("une cession acceptée passe d'un compte à l'autre, du même montant", async () => {
  const a = await nouveauSite();
  const b = await db.siteGestion.create({ data: { code: CODE2, nom: "Essai 2", utilisateur: { create: { email: EMAIL2, nom: "Essai 2", role: "GESTION" } } } });
  const col = async (site: typeof a, code: string) => { const p = (await compteDuMois(site, "2031-01")).postes.find((x) => x.code === code)!; return [p.fdm, p.compte]; };
  const c = await db.cession.create({ data: { deSiteId: a.id, versSiteId: b.id, mois: "2031-01", nature: "DENREES", categorie: "Épicerie", description: "Essai", montantHT: 64.8 } });
  assert.equal((await col(a, "DENREES"))[0], 0); // en attente : rien ne bouge
  assert.equal((await etatDuMois(a, "2031-01", false)).site.length, 1);
  assert.equal((await etatDuMois(b, "2031-01", false)).site.length, 1);
  await db.cession.update({ where: { id: c.id }, data: { statut: "ACCEPTEE" } });
  assert.deepEqual(await col(a, "DENREES"), [64.8, null]);
  assert.deepEqual(await col(b, "DENREES"), [-64.8, null]);
  await db.cession.createMany({ data: [
    { deSiteId: a.id, versSiteId: b.id, mois: "2031-01", nature: "FRAIS", categorie: "Personnel prêté ou reçu", description: "Essai", montantHT: 200, statut: "ACCEPTEE" },
    { versSiteId: b.id, mois: "2031-01", nature: "FRAIS", categorie: "Télécoms et informatique", description: "Siège", montantHT: 30, statut: "ACCEPTEE" },
  ] });
  assert.deepEqual(await col(a, "PERSONNEL"), [200, null]);
  assert.deepEqual(await col(b, "PERSONNEL"), [-200, null]);
  assert.deepEqual(await col(b, "GENERAUX"), [-30, null]);
  const [x, y] = await Promise.all([a, b].map((s) => analyseSite(s.id, "2031-01", "2031-01")));
  assert.equal(Math.round((x.coutTotal + y.coutTotal) * 100) / 100, 30); // seule la charge du siège s'ajoute au total des sites
});

test("mois clôturé : saisies refusées, chiffres figés, et repris en N-1", async () => {
  const site = await nouveauSite();
  const profil = await db.profilCharges.findFirstOrThrow();
  const s = await db.salarie.create({ data: { siteId: site.id, nom: "Essai", poste: "Cuisinier", salaireBrut: 2000, profilId: profil.id, entreeLe: versDate("2030-01-01") } });
  await db.depense.create({ data: { siteId: site.id, nature: "FRAIS", date: versDate("2031-01-05"), categorie: "Eau", montantHT: 100, tauxTva: 5.5 } });
  const avant = await compteDuMois(site, "2031-01"), resultat = (await analyseSite(site.id, "2031-01", "2031-01")).resultat;
  const { groupeDe } = await rubriquesFrais();
  const json = (x: unknown) => JSON.parse(JSON.stringify(x));
  const c = await db.clotureMois.create({ data: { siteId: site.id, mois: "2031-01", statut: "CLOTURE", paie: json(await paieAFiger(site.id, "2031-01")), compte: json(await mouvementsDuMois(site, "2031-01", groupeDe)) } });
  await db.compteReference.create({ data: { siteId: site.id, mois: "2031-01", poste: "GENERAUX", montant: 5 } });
  await db.salarie.update({ where: { id: s.id }, data: { salaireBrut: 9000 } });
  assert.ok(Math.abs((await compteDuMois(site, "2031-01")).resultat.fdm - avant.resultat.fdm) < 0.001);
  assert.equal((await analyseSite(site.id, "2031-01", "2031-01")).resultat, resultat);
  assert.equal((await compteDuMois(site, "2032-01")).postes.find((p) => p.code === "GENERAUX")!.n1, -100);

  assert.match((await moisVerrouille(site.id, "2031-01"))!, /clôturé/);
  assert.equal(await moisVerrouille(site.id, "2031-02"), null);
  assert.ok(await moisVerrouille(site.id, "2030-12", null)); // provision sans fin commencée avant
  await db.clotureMois.update({ where: { id: c.id }, data: { statut: "A_CORRIGER", paie: undefined } });
  assert.equal(await moisVerrouille(site.id, "2031-01"), null);
  assert.notEqual((await analyseSite(site.id, "2031-01", "2031-01")).resultat, resultat);
});

test("cuisine centrale : un mois facturé client par client ne compte pas ses repas deux fois", async () => {
  const site = await nouveauSite();
  const cuisine = await db.siteGestion.update({ where: { id: site.id }, data: { accesCuisineCentrale: true } });
  await db.tarifRepas.create({ data: { siteId: site.id, service: "Déjeuner", convive: "Adultes", prixHT: 5 } });
  await db.frequentation.create({ data: { siteId: site.id, date: versDate("2031-01-06"), service: "Déjeuner", categorie: "Adultes", nbRepas: 100 } });
  const ventes = async () => { const p = (await compteDuMois(cuisine, "2031-01")).postes.find((x) => x.code === "VENTES")!; return [p.fdm, p.compte]; };
  assert.deepEqual(await ventes(), [500, null]); // à facturer
  await db.facture.create({ data: { siteId: site.id, type: "LIVRAISONS", mois: "2031-01", numero: "ESSAI-1", statut: "EMISE", date: versDate("2031-01-31"), clientNom: "Essai", lignes: { create: { designation: "Repas", quantite: 100, prixHT: 5, tauxTva: 10 } } } });
  assert.deepEqual(await ventes(), [500, null]); // facturé, pas encore contrôlé par le siège
  const controle = await db.controleCompte.create({ data: { siteId: site.id, mois: "2031-01", poste: "VENTES", libelle: "Factures émises", montant: 500, par: "Siège" } });
  assert.deepEqual(await ventes(), [500, 500]);
  await db.controleCompte.update({ where: { id: controle.id }, data: { montant: 450 } }); // montant changé depuis
  assert.deepEqual(await ventes(), [500, null]);
});

test("jours servis : ceux des effectifs, puis ceux saisis à la main pour le mois", async () => {
  const site = await nouveauSite();
  await db.frequentation.createMany({ data: ["2031-01-06", "2031-01-07", "2031-02-03"].map((d) => ({ siteId: site.id, date: versDate(d), service: "Déjeuner", categorie: "Adultes", nbRepas: 100 })) });
  assert.equal((await compteDuMois(site, "2031-01")).jours.fdm, 2);
  await db.joursServis.create({ data: { siteId: site.id, mois: "2031-01", jours: 4 } });
  assert.equal((await compteDuMois(site, "2031-01")).jours.fdm, 4);
  const a = await analyseSite(site.id, "2031-01", "2031-02");
  assert.deepEqual([a.jours, a.moyenneJour], [5, 60]);
  assert.equal((await compteDuMois(site, "2032-01")).jours.n1, 4);
});
