"use server";

// Clôture du mois : terminer, valider, verrouiller, renvoyer ou rouvrir, et date limite des saisies.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { exigerRole } from "./auth";
import { etatDuMois } from "./cloture";
import { exigerCompte, mouvementsDuMois, rubriquesFrais } from "./compte";
import { versDate, versISO } from "./dates";
import { db } from "./db";
import { debutMois, libelleMois, moisCourant, moisSuivant, moisValide, paieAFiger } from "./gestion";
import { estVendu } from "./modules-vendus";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const json = (x: unknown) => JSON.parse(JSON.stringify(x)) as Prisma.InputJsonValue;
const rafraichir = (siteId: number) => { revalidatePath(`/gestion/${siteId}`, "layout"); revalidatePath("/admin/gestion/cloture"); revalidatePath("/direction", "layout"); };

async function moisDuSite(f: FormData) {
  const r = await exigerCompte(Number(txt(f, "siteId")) || 0);
  const mois = moisValide(txt(f, "mois")), page = `/gestion/${r.site.id}/compte?mois=${mois}`;
  return { ...r, mois, page, erreur: (m: string): never => redirect(`${page}&erreur=${encodeURIComponent(m)}`) };
}

/** Le site a terminé : ses saisies du mois sont bloquées et sa paie est figée. */
export async function terminerMois(f: FormData) {
  const { u, site, mois, page, ouvert, erreur } = await moisDuSite(f);
  if (mois >= moisCourant()) erreur("Le mois n'est pas fini : vous pourrez le terminer à partir du 1er du mois suivant.");
  const ancienne = await db.clotureMois.findUnique({ where: { siteId_mois: { siteId: site.id, mois } } });
  if (ancienne && ancienne.statut !== "A_CORRIGER") erreur("Les saisies de ce mois sont déjà terminées.");
  const { site: reste } = await etatDuMois(site, mois, ouvert("achats"));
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
  const u = await exigerRole("ADMIN", "DIRECTEUR");
  const directeur = u.role === "DIRECTEUR", base = directeur ? "/direction/cloture" : "/admin/gestion/cloture";
  const c = await db.clotureMois.findFirst({ where: { id: Number(txt(f, "clotureId")) || 0, ...(directeur ? { site: { directeurId: u.id } } : {}) }, include: { site: true } });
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
    const compte = json(await mouvementsDuMois(c.site, c.mois, (await rubriquesFrais()).groupeDe));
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

/** Date limite des saisies d'un mois, la même pour tous les sites ; vide : aucune. */
export async function fixerDateCloture(f: FormData) {
  await exigerRole("ADMIN");
  const mois = moisValide(txt(f, "mois")), v = txt(f, "date"), page = `/admin/gestion/cloture?mois=${mois}`;
  if (!v) await db.dateCloture.deleteMany({ where: { mois } });
  else {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? versDate(v) : null;
    if (!date || versISO(date) < versISO(debutMois(moisSuivant(mois)))) redirect(`${page}&erreur=${encodeURIComponent(`La date limite doit être après la fin de ${libelleMois(mois).toLowerCase()}.`)}`);
    await db.dateCloture.upsert({ where: { mois }, update: { date }, create: { mois, date } });
  }
  revalidatePath("/gestion", "layout");
  redirect(`${page}&ok=1`);
}
