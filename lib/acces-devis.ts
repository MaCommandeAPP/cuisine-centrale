// App Devis vue du profil (administration, direction, équipe) : les gestions où la personne peut faire des devis
import { sitesAttribues, type UtilisateurConnecte } from "./auth";
import { db } from "./db";
import { modulesOuverts, niveau } from "./droits";
import { estVendu } from "./modules-vendus";

export async function gestionsDevis(u: UtilisateurConnecte) {
  const rien = { visible: false, ouvertes: [], fermees: [] };
  if (!estVendu(u.vendus, "devis") || !["ADMIN", "DIRECTEUR", "CUISINE"].includes(u.role)) return rien;
  if (u.role === "CUISINE" && !modulesOuverts(["devis"], u.droits).includes("devis")) return rien;
  const sites = await db.siteGestion.findMany({
    where: { actif: true, ...(u.role === "ADMIN" ? {} : { id: { in: (await sitesAttribues(u)).map((s) => s.id) } }) },
    orderBy: { code: "asc" }, select: { id: true, code: true, nom: true, modules: true },
  });
  const ouvertes = sites.filter((s) => s.modules.includes("devis")), fermees = sites.filter((s) => !s.modules.includes("devis"));
  // Droit donné sans module ouvert : l'app s'affiche quand même et dit ce qui manque
  return { visible: ouvertes.length > 0 || u.role === "ADMIN" || niveau(u.droits, "g:devis") !== "aucun", ouvertes, fermees };
}
