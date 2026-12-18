import Link from "next/link";
import LienMenu from "@/components/LienMenu";
import { exigerRole } from "@/lib/auth";
import { deconnexion } from "@/lib/actions-auth";

export const dynamic = "force-dynamic";

const LIBELLE_ROLE = { ADMIN: "Administrateur", CUISINE: "Équipe cuisine", ETABLISSEMENT: "Établissement", CHAUFFEUR: "Chauffeur" };

// Espace cuisine et administration (menu latéral)
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerRole("ADMIN", "CUISINE");
  const admin = u.role === "ADMIN";
  return (
    <div className="app">
      <nav className="menu">
        <div className="marque"><div className="logo">CC</div><div><strong>Cuisine centrale</strong><span>Gestion des commandes</span></div></div>
        <LienMenu href="/" icone="accueil">Tableau de bord</LienMenu>
        <div className="groupe">Cuisine</div>
        <LienMenu href="/commandes" icone="commandes">Commandes</LienMenu>
        <LienMenu href="/production" icone="production">Plan de production</LienMenu>
        <LienMenu href="/production/historique" icone="historique">Plans enregistrés</LienMenu>
        <div className="groupe">Livraisons</div>
        <LienMenu href="/livraisons" icone="livraison">Plan de livraison</LienMenu>
        <LienMenu href="/chauffeur" icone="telephone" nouvelOnglet>Espace chauffeur</LienMenu>
        {admin && (
          <>
            <div className="groupe">Administration</div>
            <LienMenu href="/admin/menus" icone="menus">Menus</LienMenu>
            <LienMenu href="/admin/recettes" icone="recettes">Fiches recettes</LienMenu>
            <LienMenu href="/admin/produits" icone="produits">Catalogue produits</LienMenu>
            <LienMenu href="/admin/fournisseurs" icone="fournisseurs">Fournisseurs</LienMenu>
            <LienMenu href="/admin/convives" icone="convives">Types de convives</LienMenu>
            <LienMenu href="/admin/etablissements" icone="etablissements">Établissements</LienMenu>
            <LienMenu href="/admin/tournees" icone="tournees">Tournées</LienMenu>
            <LienMenu href="/admin/chauffeurs" icone="chauffeurs">Chauffeurs</LienMenu>
            <LienMenu href="/admin/vehicules" icone="livraison">Véhicules</LienMenu>
            <LienMenu href="/admin/utilisateurs" icone="utilisateurs">Utilisateurs</LienMenu>
            <LienMenu href="/admin/parametres" icone="parametres">Paramètres</LienMenu>
            <div className="groupe">Côté client</div>
            <LienMenu href="/client" icone="client" nouvelOnglet>Site de commande</LienMenu>
          </>
        )}
        <div className="pied">
          <div className="nom">{u.nom}</div>
          <div className="role">{LIBELLE_ROLE[u.role]} · {u.email}</div>
          <div className="actions">
            <Link href="/compte">Mon compte</Link>
            <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
          </div>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}
