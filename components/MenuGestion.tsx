import type { SiteGestion } from "@prisma/client";
import type { EspaceApps } from "@/lib/apps";
import type { UtilisateurConnecte } from "@/lib/auth";
import { libelleFonction } from "@/lib/droits";
import { espaceGestion } from "@/lib/espaces";
import { sitesAuChoix } from "./ChoixSite";
import MenuApps from "./MenuApps";
import PiedMenu from "./PiedMenu";
import SelecteurSite from "./SelecteurSite";

// Apps d'un code de gestion : tous les modules ouverts par le code (gestion, cuisine centrale, HACCP).
// Le code du site ouvert reste affiché en haut à gauche ; un compte qui a plusieurs codes y passe de l'un à l'autre.
export default async function MenuGestion({ u, site, espace: dejaLu }: { u: UtilisateurConnecte; site: SiteGestion; espace?: EspaceApps }) {
  const espace = dejaLu ?? await espaceGestion(u, site);
  const sites = await sitesAuChoix(u, site);
  const personne = u.role !== "GESTION";
  const role = u.role === "ADMIN" ? "Administrateur" : personne ? libelleFonction(u.fonction) ?? (u.role === "DIRECTEUR" ? "Directeur" : "Équipe") : `Code ${site.code}`;
  return <MenuApps espace={espace} choix={sites.length > 0 && <SelecteurSite key="choix" actuel={site.id} sites={sites} />}><PiedMenu nom={personne ? u.nom : site.responsable ?? site.nom} role={role} compte={espace.compte} /></MenuApps>;
}
