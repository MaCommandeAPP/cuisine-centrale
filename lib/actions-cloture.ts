"use server";

// Clôture du mois : terminer, valider, verrouiller, renvoyer ou rouvrir, et date limite des saisies.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { exigerSiege, exigerSiegeOuDirecteur } from "./auth";
import { etatDuMois } from "./cloture";
import { exigerCompte, mouvementsDuMois, rubriquesFrais } from "./compte";
import { cleControle, lignesAControler, memeMontant } from "./compte-calcul";
import { versDate, versISO } from "./dates";
import { db } from "./db";
import { debutMois, libelleMois, moisCourant, moisSuivant, moisValide, paieAFiger } from "./gestion";
import { estVendu } from "./modules-vendus";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const json = (x: unknown) => JSON.parse(JSON.stringify(x)) as Prisma.InputJsonValue;
const rafraichir = (siteId: number) => { revalidatePath(`/gestion/${siteId}`, "layout"); revalidatePath("/admin/gestion/cloture"); revalidatePath("/admin/gestion/controle"); revalidatePath("/direction", "layout"); };

async function moisDuSite(f: FormData) {
  const r = await exigerCompte(Number(txt(f, "siteId")) || 0, true);
  const mois = moisValide(txt(f, "mois")), page = `/gestion/${r.site.id}/compte?mois=${mois}`;
  return { ...r, mois, page, erreur: (m: string): never => redirect(`${page}&erreur=${encodeURIComponent(m)}`) };
}

/** Le site a terminé : ses saisies du mois sont bloquées et sa paie est figée. */
export async function terminerMois(f: FormData) {
  const { u, site, mois, page, decades, erreur } = await moisDuSite(f);
  if (mois >= moisCourant()) erreur("Le mois n'est pas fini : vous pourrez le terminer à partir du 1er du mois suivant.");
  const ancienne = await db.clotureMois.findUnique({ where: { siteId_mois: { siteId: site.id, mois } } });
  if (ancienne && ancienne.statut !== "A_CORRIGER") erreur("Les saisies de ce mois sont déjà terminées.");
  const { site: reste } = await etatDuMois(site, mois, decades);
  if (reste.length) erreur(`Avant de terminer : ${reste.map((x) => x.texte).join(", ")}.`);
  const data = { statut: "SOUMIS", soumisLe: new Date(), soumisPar: u.nom, valideLe: null, validePar: null, clotureLe: null, cloturePar: null, commentaire: null, paie: json(await paieAFiger(site.id, mois)), compte: Prisma.DbNull };
  await db.clotureMois.upsert({ where: { siteId_mois: { siteId: site.id, mois } }, update: data, create: { siteId: site.id, mois, ...data } });
  rafraichir(site.id);
  redirect(`${page}&ok=termine`);
}

/** Le site reprend ses saisies tant que personne n'a validé. */
export async function reprendreMois(f: FormData) {
  const { site, mois, page, erreur } = await moisDuSite(f);
  const { count } = await db.clotureMois.deleteMany({ where: { siteId: site.id, mois, statut: "SOUMIS" } });
  if (!count) erreur("Ce mois est déjà validé : demandez à votre directeur ou au siège de vous le renvoyer.");
  rafraichir(site.id);
  redirect(page);
}

/** Directeur : valider ou renvoyer. Administrateur : clôturer, renvoyer ou rouvrir. */
export async function traiterCloture(f: FormData) {
  const { u, sites } = await exigerSiegeOuDirecteur("siege_cloture");
  const directeur = u.role === "DIRECTEUR", base = directeur ? "/direction/cloture" : "/admin/gestion/cloture";
  const c = await db.clotureMois.findFirst({ where: { id: Number(txt(f, "clotureId")) || 0, ...(directeur ? { site: { directeurId: u.id } } : sites ? { siteId: { in: sites } } : {}) }, include: { site: true } });
  if (!c) redirect(base);
  const page = `${base}?mois=${c.mois}`, action = txt(f, "decision"), commentaire = txt(f, "commentaire");
  const erreur = (m: string): never => redirect(`${page}&erreur=${encodeURIComponent(`${c.site.nom} : ${m}`)}`);
  // La condition sur le statut évite de traiter deux fois un mois que quelqu'un d'autre vient de changer
  const changer = async (de: string[], data: Prisma.ClotureMoisUpdateManyMutationInput) => {
    const { count } = await db.clotureMois.updateMany({ where: { id: c.id, statut: { in: de } }, data });
    if (!count) erreur("ce mois a changé d'état entre-temps, vérifiez avant de recommencer.");
  };
  if (action === "VALIDER" && directeur) await changer(["SOUMIS"], { statut: "VALIDE", valideLe: new Date(), validePar: u.nom });
  else if (action === "CLOTURER" && !directeur) {
    const { siege } = await etatDuMois(c.site, c.mois, c.site.modules.includes("achats") && estVendu(u.vendus, "achats"));
    if (siege.length) erreur(`${siege.join(", ")} avant de clôturer.`);
    const mouvements = await mouvementsDuMois(c.site, c.mois, (await rubriquesFrais()).groupeDe), lignes = lignesAControler(mouvements).length;
    if (lignes) erreur(`${lignes} ligne${lignes > 1 ? "s" : ""} du compte à contrôler avant de clôturer (Contrôle des comptes).`);
    const compte = json(mouvements);
    await changer(["SOUMIS", "VALIDE"], { statut: "CLOTURE", clotureLe: new Date(), cloturePar: u.nom, compte });
  } else if (action === "RENVOYER" || (action === "ROUVRIR" && !directeur)) {
    if (!commentaire) erreur("indiquez au site ce qu'il doit corriger.");
    await changer(action === "ROUVRIR" ? ["CLOTURE"] : directeur ? ["SOUMIS"] : ["SOUMIS", "VALIDE"], {
      statut: "A_CORRIGER", commentaire: `${directeur ? "Directeur" : "Siège"} : ${commentaire}`, valideLe: null, validePar: null, clotureLe: null, cloturePar: null, paie: Prisma.DbNull, compte: Prisma.DbNull,
    });
  } else redirect(page);
  rafraichir(c.siteId);
  redirect(`${page}&ok=1`);
}

/**
 * Siège : contrôler une ligne du compte, tout un poste ou tout le compte, ou annuler un contrôle.
 * « vu » porte les montants affichés : un montant changé entre-temps n'est pas contrôlé à l'aveugle.
 */
export async function controlerCompte(f: FormData) {
  const { u, sites } = await exigerSiege("siege_controle"), siteId = Number(txt(f, "siteId")) || 0;
  const site = sites && !sites.includes(siteId) ? null : await db.siteGestion.findUnique({ where: { id: siteId } }), mois = moisValide(txt(f, "mois"));
  if (!site) redirect("/admin/gestion/controle");
  const page = `/admin/gestion/controle?mois=${mois}&site=${site.id}`, [action, poste, ...nom] = txt(f, "decision").split("|"), libelle = nom.join("|");
  const erreur = (m: string): never => redirect(`${page}&erreur=${encodeURIComponent(m)}`);
  if (await db.clotureMois.count({ where: { siteId: site.id, mois, statut: "CLOTURE" } })) erreur("Ce mois est clôturé : rouvrez-le dans Clôture des mois pour changer un contrôle.");
  if (action === "ANNULER") await db.controleCompte.deleteMany({ where: { siteId: site.id, mois, poste, libelle } });
  else if (action === "CONTROLER") {
    const vus = new Map(f.getAll("vu").map((v) => { const [p, m, ...l] = String(v).split("|"); return [cleControle(p, l.join("|")), Number(m)]; }));
    const lignes = lignesAControler(await mouvementsDuMois(site, mois, (await rubriquesFrais()).groupeDe)).filter((l) => (!poste || l.poste === poste) && (!libelle || l.libelle === libelle));
    const sures = lignes.filter((l) => memeMontant(vus.get(cleControle(l.poste, l.libelle)) ?? NaN, l.montant));
    await db.$transaction(sures.map((l) => {
      const cle = { siteId: site.id, mois, poste: l.poste, libelle: l.libelle }, data = { montant: l.montant, par: u.nom, le: new Date() };
      return db.controleCompte.upsert({ where: { siteId_mois_poste_libelle: cle }, update: data, create: { ...cle, ...data } });
    }));
    if (sures.length < lignes.length) { rafraichir(site.id); erreur("Des montants ont changé pendant votre contrôle : vérifiez les lignes encore à contrôler."); }
  }
  rafraichir(site.id);
  redirect(`${page}&ok=1`);
}

/** Fin des saisies d'un mois et clôture globale du compte, les mêmes pour tous les sites ; vides : aucune. */
export async function fixerDateCloture(f: FormData) {
  await exigerSiege("siege_cloture");
  const mois = moisValide(txt(f, "mois")), v = txt(f, "date"), fin = txt(f, "compte"), page = `/admin/gestion/cloture?mois=${mois}`;
  const lire = (x: string) => (/^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x)) ? versDate(x) : null);
  const erreur = (m: string): never => redirect(`${page}&erreur=${encodeURIComponent(m)}`);
  if (!v && fin) erreur("Fixez aussi la date limite des saisies : les sites terminent avant la clôture du compte.");
  if (!v) await db.dateCloture.deleteMany({ where: { mois } });
  else {
    const date = lire(v), compte = fin ? lire(fin) : null;
    if (!date || versISO(date) < versISO(debutMois(moisSuivant(mois)))) return erreur(`La date limite doit être après la fin de ${libelleMois(mois).toLowerCase()}.`);
    if (fin && (!compte || compte < date)) erreur("La clôture du compte ne peut pas être avant la date limite des saisies.");
    await db.dateCloture.upsert({ where: { mois }, update: { date, compte }, create: { mois, date, compte } });
  }
  revalidatePath("/gestion", "layout");
  redirect(`${page}&ok=1`);
}
