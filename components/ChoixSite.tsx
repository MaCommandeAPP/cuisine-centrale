import type { SiteGestion } from "@prisma/client";
import { sitesAttribues, type UtilisateurConnecte } from "@/lib/auth";
import { db } from "@/lib/db";
import SelecteurSite from "./SelecteurSite";

/** Codes de gestion entre lesquels la personne peut passer ; vide si elle n'en a qu'un. */
export async function sitesAuChoix(u: UtilisateurConnecte, site: Pick<SiteGestion, "id" | "code" | "nom">) {
  if (u.role === "GESTION") return [];
  const sites = u.role === "ADMIN"
    ? await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } })
    : (await sitesAttribues(u)).map(({ id, code, nom }) => ({ id, code, nom }));
  // Un code suspendu n'est pas dans la liste : on l'ajoute pour montrer où l'on est
  const tous = sites.some((s) => s.id === site.id) ? sites : [{ id: site.id, code: site.code, nom: site.nom }, ...sites];
  return tous.length > 1 ? tous : [];
}

/** Passage d'un code de gestion à un autre, pour les comptes qui en ont plusieurs. */
export default async function ChoixSite({ u, site }: { u: UtilisateurConnecte; site: Pick<SiteGestion, "id" | "code" | "nom"> }) {
  const sites = await sitesAuChoix(u, site);
  return sites.length ? <SelecteurSite actuel={site.id} sites={sites} /> : null;
}
