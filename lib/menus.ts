// Plusieurs menus (ex. Menu scolaire, Menu EHPAD), chacun attribuable à un code de gestion
import { redirect } from "next/navigation";
import { db } from "./db";
import { exigerRole, type UtilisateurConnecte } from "./auth";

export async function carteParDefaut() {
  const c = await db.carteMenu.findFirst({ where: { actif: true }, orderBy: [{ ordre: "asc" }, { id: "asc" }] });
  return c ?? db.carteMenu.create({ data: { nom: "Menu principal", description: "Menu proposé par défaut aux établissements" } });
}

/** Menu proposé à un établissement (le sien, sinon le menu par défaut). */
export async function carteIdEtablissement(etab: { carteId: number | null }) {
  return etab.carteId ?? (await carteParDefaut()).id;
}

/** Cuisine : tous les menus. Code de gestion : les menus attribués à son site (tous s'il a le module cuisine). */
export async function droitsMenus(u: UtilisateurConnecte) {
  if (u.role === "ADMIN" || ((u.role === "CUISINE" || u.role === "DIRECTEUR") && u.droits.includes("production"))) return { tous: true, gerer: true, siteId: null as number | null };
  if (u.role === "GESTION") {
    const site = await db.siteGestion.findUnique({ where: { utilisateurId: u.id } });
    if (site?.accesCuisineCentrale) return { tous: true, gerer: true, siteId: site.id };
    return { tous: false, gerer: false, siteId: site?.id ?? -1 };
  }
  return { tous: false, gerer: false, siteId: -1 };
}

export async function cartesAccessibles(u: UtilisateurConnecte) {
  const d = await droitsMenus(u);
  return db.carteMenu.findMany({
    where: d.tous ? {} : { siteId: d.siteId },
    orderBy: [{ actif: "desc" }, { ordre: "asc" }, { id: "asc" }],
    include: { site: { select: { id: true, code: true, nom: true } }, _count: { select: { etablissements: true } } },
  });
}

/** Contrôle qu'on peut modifier ce menu (ajout de plats, publication…). */
export async function exigerCarte(carteId: number) {
  const u = await exigerRole("ADMIN", "CUISINE", "GESTION");
  const carte = await db.carteMenu.findUnique({ where: { id: carteId } });
  if (!carte) redirect("/");
  const d = await droitsMenus(u);
  if (!d.tous && carte.siteId !== d.siteId) redirect("/");
  return { u, carte, d };
}
