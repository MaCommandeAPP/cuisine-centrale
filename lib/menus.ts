// Plusieurs menus (ex. Menu scolaire, Menu EHPAD), chacun attribuable à un code de gestion
import { redirect } from "next/navigation";
import { db } from "./db";
import { exigerRole, peutModifier, sitesAttribues, type UtilisateurConnecte } from "./auth";
import { estLimite, modulesOuverts } from "./droits";
import { estVendu } from "./modules-vendus";

export async function carteParDefaut() {
  const c = await db.carteMenu.findFirst({ where: { actif: true }, orderBy: [{ ordre: "asc" }, { id: "asc" }] });
  return c ?? db.carteMenu.create({ data: { nom: "Menu principal", description: "Menu proposé par défaut aux établissements" } });
}

/** Menu proposé à un établissement (le sien, sinon le menu par défaut). */
export async function carteIdEtablissement(etab: { carteId: number | null }) {
  return etab.carteId ?? (await carteParDefaut()).id;
}

/**
 * Qui voit et qui compose les menus.
 * Menus de référence : composés par l'administrateur et les comptes qui ont le droit « Menus de référence »
 * (diététicienne, directeur de secteur) ; toutes les gestions et tous les comptes qui ont les menus les consultent et les reprennent.
 * Avec le module « Menus » vendu : seuls ces mêmes comptes composent les menus de la cuisine ; la cuisine les consulte.
 * Sans ce module : comme avant, la cuisine (droit Production) compose les menus.
 * Un code de gestion qui a le module « Menus » compose ses propres menus (souvent repris d'un menu de référence).
 * tous : voit tous les menus (sinon ceux du site et les menus de référence) ; gerer : crée et compose les menus de la cuisine ;
 * reference : crée et compose les menus de référence ; siteModifie : compose les menus du site.
 */
export async function droitsMenus(u: UtilisateurConnecte, siteOuvert?: { id: number; modules: string[] } | null) {
  const reserve = estVendu(u.vendus, "menus");
  const equipe = u.role === "CUISINE" || u.role === "DIRECTEUR";
  const referent = u.role === "ADMIN" || (equipe && reserve && peutModifier(u, "menus"));
  const r = (tous: boolean, gerer: boolean, siteId: number | null, siteModifie = false) => ({ tous, gerer, siteId, siteModifie, reserve, reference: referent });
  // Espace d'un code de gestion (/gestion/<id>/menus) : les menus de ce site, plus les menus de référence
  if (siteOuvert) return r(false, false, siteOuvert.id, modulesOuverts(siteOuvert.modules, u.role === "CUISINE" ? u.droits : null, true).includes("menus") || (!reserve && !(u.role === "CUISINE" && estLimite(u.droits))));
  if (referent) return r(true, true, null);
  if (equipe && (u.droits.includes("production") || u.droits.includes("menus"))) return r(true, !reserve && peutModifier(u, "production"), null);
  if (u.role === "GESTION") {
    const site = await db.siteGestion.findUnique({ where: { utilisateurId: u.id } });
    if (site?.accesCuisineCentrale) return r(true, !reserve, site.id);
    return r(false, false, site?.id ?? -1, !!site && (site.modules.includes("menus") || !reserve));
  }
  return r(false, false, -1);
}

/** Peut composer ce menu (plats, publication) ? */
export const peutComposer = (d: Awaited<ReturnType<typeof droitsMenus>>, carte: { siteId: number | null; reference?: boolean }) =>
  carte.reference ? d.reference : d.gerer || (d.siteModifie && carte.siteId === d.siteId);

export async function cartesAccessibles(u: UtilisateurConnecte, siteOuvert?: { id: number; modules: string[] } | null) {
  const d = await droitsMenus(u, siteOuvert);
  return db.carteMenu.findMany({
    where: d.tous ? {} : { OR: [{ siteId: d.siteId }, { reference: true, actif: true }] },
    orderBy: [{ actif: "desc" }, { reference: "desc" }, { ordre: "asc" }, { id: "asc" }],
    include: { site: { select: { id: true, code: true, nom: true } }, typeConvive: { select: { id: true, nom: true } }, _count: { select: { etablissements: true } } },
  });
}

/** Site dont la personne compose les menus pour ce menu (code de gestion qui lui est ouvert), sinon null. */
async function siteDeLaCarte(u: UtilisateurConnecte, siteId: number | null) {
  if (!siteId) return null;
  const site = await db.siteGestion.findUnique({ where: { id: siteId }, select: { id: true, modules: true, utilisateurId: true } });
  if (!site) return null;
  if (u.role === "ADMIN" || (u.role === "GESTION" && site.utilisateurId === u.id)) return site;
  if ((u.role === "CUISINE" || u.role === "DIRECTEUR") && (await sitesAttribues(u)).some((s) => s.id === site.id)) return site;
  return null;
}

/** Contrôle qu'on peut modifier ce menu (ajout de plats, publication…). */
export async function exigerCarte(carteId: number) {
  const u = await exigerRole("ADMIN", "CUISINE", "GESTION", "DIRECTEUR");
  const carte = await db.carteMenu.findUnique({ where: { id: carteId } });
  if (!carte) redirect("/");
  const general = await droitsMenus(u);
  const site = !carte.reference && !general.gerer ? await siteDeLaCarte(u, carte.siteId) : null;
  const d = site ? await droitsMenus(u, site) : general;
  if (!d.tous && carte.siteId !== d.siteId && !carte.reference) redirect("/");
  if (!peutComposer(d, carte)) redirect(`/admin/menus?carte=${carte.id}&erreur=${encodeURIComponent(carte.reference ? "Les menus de référence sont composés par la diététicienne, le directeur de secteur ou l'administrateur." : "Ce menu est composé par la diététicienne, le directeur de secteur ou l'administrateur.")}`);
  return { u, carte, d };
}
