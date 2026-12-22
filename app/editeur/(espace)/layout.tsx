import Link from "next/link";
import { exigerEditeur } from "@/lib/editeur";
import { deconnexionEditeur } from "@/lib/actions-editeur";
import LienMenu from "@/components/LienMenu";

export const dynamic = "force-dynamic";

// Espace éditeur : réservé à l'adresse editeur.<domaine> (voir middleware)
export default async function Layout({ children }: { children: React.ReactNode }) {
  await exigerEditeur();
  return (
    <div className="app">
      <nav className="menu menu-admin" data-contexte="Espace éditeur" data-espace="editeur">
        <div className="marque"><div className="logo logo-admin">É</div><div><strong>Espace éditeur</strong><span>Sociétés clientes</span></div></div>
        <LienMenu href="/editeur" icone="etablissements" exact>Sociétés</LienMenu>
        <LienMenu href="/editeur/nouvelle" icone="cle">Nouvelle société</LienMenu>
        <LienMenu href="/editeur/mise-a-jour" icone="historique">Mise à jour</LienMenu>
        <LienMenu href="/editeur/securite" icone="cle">Sécurité</LienMenu>
        <div className="pied">
          <div className="nom">Éditeur</div>
          <div className="actions">
            <Link href="/editeur">Accueil</Link>
            <form action={deconnexionEditeur}><button className="lien-bouton">Se déconnecter</button></form>
          </div>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}
