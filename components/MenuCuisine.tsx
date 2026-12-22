import type { UtilisateurConnecte } from "@/lib/auth";
import { gestionActive } from "@/lib/contexte";
import { libelleFonction } from "@/lib/droits";
import { espaceDirection, espaceEquipe } from "@/lib/espaces";
import MemoEspace from "./MemoEspace";
import MenuApps from "./MenuApps";
import MenuGestion from "./MenuGestion";
import PiedMenu from "./PiedMenu";

// Apps des pages « Cuisine centrale ». profil : toujours celles du compte, même si une gestion est ouverte.
export default async function MenuCuisine({ u, profil }: { u: UtilisateurConnecte; profil?: boolean }) {
  const site = profil ? null : await gestionActive(u);
  // Un code de gestion garde ses propres apps, où la cuisine centrale est intégrée
  if (site) return <MenuGestion u={u} site={site} />;
  const espace = u.role === "DIRECTEUR" ? await espaceDirection(u) : await espaceEquipe(u);
  const role = libelleFonction(u.fonction) ?? (u.role === "ADMIN" ? "Administrateur" : u.role === "DIRECTEUR" ? "Directeur" : "Cuisine centrale");
  return (
    <>
      <MemoEspace espace="cuisine" />
      <MenuApps espace={espace}><PiedMenu nom={u.nom} role={`${role} · ${u.email}`} compte={espace.compte} /></MenuApps>
    </>
  );
}
