import { cookies } from "next/headers";
import { db } from "./db";
import { sitesAttribues, type UtilisateurConnecte } from "./auth";

export const COOKIE_GESTION = "gestion";

/**
 * Gestion ouverte : le code de gestion que la personne a ouvert (code saisi ou validé à l'ouverture).
 * Tant qu'une gestion est ouverte, tous les modules (cuisine, HACCP, commandes fournisseurs…) restent dans son menu.
 * Un code de gestion connecté par son code est toujours dans sa propre gestion.
 */
export async function gestionActive(u: UtilisateurConnecte) {
  if (u.role === "GESTION") return db.siteGestion.findUnique({ where: { utilisateurId: u.id } });
  const id = Number((await cookies()).get(COOKIE_GESTION)?.value) || 0;
  if (!id || !["ADMIN", "DIRECTEUR", "CUISINE"].includes(u.role)) return null;
  if (u.role !== "ADMIN" && !(await sitesAttribues(u)).some((s) => s.id === id)) return null;
  return db.siteGestion.findUnique({ where: { id } });
}
