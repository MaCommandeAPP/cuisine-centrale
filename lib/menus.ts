// Plusieurs menus (ex. Menu scolaire, Menu EHPAD), chacun attribuable à un code de gestion
import { redirect } from "next/navigation";
import { db } from "./db";
import { exigerRole, type UtilisateurConnecte } from "./auth";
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
 * Avec le module « Menus et diététique » : seuls l'administrateur et les comptes qui ont le droit « Menus »
 * (diététicienne, directeur de secteur) composent les menus ; la cuisine et les codes de gestion les consultent.
 * Sans ce module : comme avant, la cuisine (droit Production) compose les menus et un site modifie le menu qui lui est attribué.
 * tous : voit tous les menus (sinon ceux de son site) ; gerer : crée et compose tous les menus ; siteModifie : compose le menu de son site.
 */
export async function droitsMenus(u: UtilisateurConnecte) {
  const reserve = estVendu(u.vendus, "menus");
  const equipe = u.role === "CUISINE" || u.role === "DIRECTEUR";
  const r = (tous: boolean, gerer: boolean, siteId: number | null, siteModifie = false) => ({ tous, gerer, siteId, siteModifie, reserve });
  if (u.role === "ADMIN") return r(true, true, null);
  if (equipe && reserve && u.droits.includes("menus")) return r(true, true, null);
  if (equipe && u.droits.includes("production")) return r(true, !reserve, null);
  if (u.role === "GESTION") {
    const site = await db.siteGestion.findUnique({ where: { utilisateurId: u.id } });
    if (site?.accesCuisineCentrale) return r(true, !reserve, site.id);
    return r(false, false, site?.id ?? -1, !reserve);
  }
  return r(false, false, -1);
}

/** Peut composer ce menu (plats, publication) ? */
export const peutComposer = (d: Awaited<ReturnType<typeof droitsMenus>>, carte: { siteId: number | null }) =>
  d.gerer || (d.siteModifie && carte.siteId === d.siteId);

export async function cartesAccessibles(u: UtilisateurConnecte) {
  const d = await droitsMenus(u);
  return db.carteMenu.findMany({
    where: d.tous ? {} : { siteId: d.siteId },
    orderBy: [{ actif: "desc" }, { ordre: "asc" }, { id: "asc" }],
    include: { site: { select: { id: true, code: true, nom: true } }, typeConvive: { select: { id: true, nom: true } }, _count: { select: { etablissements: true } } },
  });
}

/** Contrôle qu'on peut modifier ce menu (ajout de plats, publication…). */
export async function exigerCarte(carteId: number) {
  const u = await exigerRole("ADMIN", "CUISINE", "GESTION", "DIRECTEUR");
  const carte = await db.carteMenu.findUnique({ where: { id: carteId } });
  if (!carte) redirect("/");
  const d = await droitsMenus(u);
  if (!d.tous && carte.siteId !== d.siteId) redirect("/");
  if (!peutComposer(d, carte)) redirect(`/admin/menus?carte=${carte.id}&erreur=${encodeURIComponent("Les menus sont composés par la diététicienne, le directeur de secteur ou l'administrateur.")}`);
  return { u, carte, d };
}
