import type { UtilisateurConnecte } from "@/lib/auth";
import { libelleFonction } from "@/lib/droits";
import { espaceDirection } from "@/lib/espaces";
import MenuApps from "./MenuApps";
import OublierGestion from "./OublierGestion";
import PiedMenu from "./PiedMenu";

// Apps de l'espace Direction : le directeur pilote les codes de gestion de son secteur
export default async function MenuDirection({ u }: { u: UtilisateurConnecte }) {
  return (
    <>
      <OublierGestion />
      <MenuApps espace={await espaceDirection(u)}><PiedMenu nom={u.nom} role={`${libelleFonction(u.fonction) ?? "Directeur"} · ${u.email}`} compte="/direction/compte" /></MenuApps>
    </>
  );
}
