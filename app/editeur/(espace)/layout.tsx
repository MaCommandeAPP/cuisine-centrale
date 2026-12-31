import { exigerEditeur } from "@/lib/editeur";
import { deconnexionEditeur } from "@/lib/actions-editeur";
import MenuApps from "@/components/MenuApps";
import PiedMenu from "@/components/PiedMenu";
import type { EspaceApps } from "@/lib/apps";

export const dynamic = "force-dynamic";

const ESPACE: EspaceApps = {
  contexte: "Espace éditeur", accueil: "/editeur", sansAccueil: true, nom: "Espace éditeur", sousTitre: "Sociétés clientes", sigle: "É", logo: null, estProfil: true,
  apps: [{
    cle: "editeur", titre: "Espace éditeur", icone: "etablissements", detail: "", pages: [
      { href: "/editeur", titre: "Sociétés", icone: "etablissements" },
      { href: "/editeur/nouvelle", titre: "Nouvelle société", icone: "cle" },
      { href: "/editeur/mise-a-jour", titre: "Mise à jour", icone: "historique" },
      { href: "/editeur/securite", titre: "Sécurité", icone: "cle" },
    ],
  }],
};

// Espace éditeur : réservé à l'adresse editeur.<domaine> (voir middleware)
export default async function Layout({ children }: { children: React.ReactNode }) {
  await exigerEditeur();
  return (
    <div className="app">
      <MenuApps espace={ESPACE}><PiedMenu nom="Éditeur" role="Sociétés clientes" sortie={deconnexionEditeur} /></MenuApps>
      <main>{children}</main>
    </div>
  );
}
