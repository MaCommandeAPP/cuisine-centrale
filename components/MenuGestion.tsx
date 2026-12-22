import type { SiteGestion } from "@prisma/client";
import type { EspaceApps } from "@/lib/apps";
import type { UtilisateurConnecte } from "@/lib/auth";
import { libelleFonction } from "@/lib/droits";
import { espaceGestion } from "@/lib/espaces";
import ChoixSite from "./ChoixSite";
import LogoSociete from "./LogoSociete";
import MenuApps from "./MenuApps";
import PiedMenu from "./PiedMenu";

// Apps d'un code de gestion : tous les modules ouverts par le code (gestion, cuisine centrale, HACCP).
// Le code du site ouvert reste affiché en grand en haut du menu de chaque app.
export default async function MenuGestion({ u, site, espace: dejaLu }: { u: UtilisateurConnecte; site: SiteGestion; espace?: EspaceApps }) {
  const espace = dejaLu ?? await espaceGestion(u, site);
  const entete = (
    <>
      <div className="gs-code-bloc">
        <LogoSociete className="gs-logo-societe" />
        <span className="gs-code-titre">Code de gestion</span>
        <strong className="gs-code">{site.code}</strong>
        <span className="gs-code-nom">{site.nom}</span>
        <span className="gs-code-type">{site.type}</span>
      </div>
      <ChoixSite u={u} site={site} />
    </>
  );
  const personne = u.role !== "GESTION";
  const role = u.role === "ADMIN" ? "Administrateur" : personne ? libelleFonction(u.fonction) ?? (u.role === "DIRECTEUR" ? "Directeur" : "Équipe") : `Code ${site.code}`;
  return <MenuApps espace={espace} entete={entete}><PiedMenu nom={personne ? u.nom : site.responsable ?? site.nom} role={role} compte={espace.compte} /></MenuApps>;
}
