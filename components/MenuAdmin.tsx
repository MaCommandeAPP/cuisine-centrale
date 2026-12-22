import type { UtilisateurConnecte } from "@/lib/auth";
import { espaceAdministration } from "@/lib/espaces";
import MemoEspace from "./MemoEspace";
import MenuApps from "./MenuApps";
import OublierGestion from "./OublierGestion";
import PiedMenu from "./PiedMenu";

// Apps de l'administration (patron)
export default async function MenuAdmin({ u }: { u: UtilisateurConnecte }) {
  return (
    <>
      <MemoEspace espace="admin" />
      <OublierGestion />
      <MenuApps espace={await espaceAdministration(u)}><PiedMenu nom={u.nom} role={`Administrateur · ${u.email}`} compte="/compte" /></MenuApps>
    </>
  );
}
