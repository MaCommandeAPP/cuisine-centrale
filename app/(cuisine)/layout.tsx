import Link from "next/link";
import LienMenu from "@/components/LienMenu";
import GroupeMenu from "@/components/GroupeMenu";
import { exigerRole } from "@/lib/auth";
import { deconnexion } from "@/lib/actions-auth";

export const dynamic = "force-dynamic";

const LIBELLE_ROLE = { ADMIN: "Administrateur", CUISINE: "Équipe cuisine", ETABLISSEMENT: "Établissement", CHAUFFEUR: "Chauffeur", GESTION: "Gestion" };

// Espace cuisine et administration (menu latéral)
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerRole("ADMIN", "CUISINE");
  const admin = u.role === "ADMIN";
  return (
    <div className="app">
      <nav className="menu">
        <div className="marque"><div className="logo">CC</div><div><strong>Cuisine centrale</strong><span>Gestion des commandes</span></div></div>
        <LienMenu href="/" icone="accueil">Tableau de bord</LienMenu>
        <GroupeMenu id="production" titre="Production" ouvertParDefaut chemins={["/commandes", "/production"]}>
          <LienMenu href="/commandes" icone="commandes">Commandes</LienMenu>
          <LienMenu href="/production" icone="production">Plan de production</LienMenu>
          <LienMenu href="/production/historique" icone="historique">Plans enregistrés</LienMenu>
        </GroupeMenu>
        <GroupeMenu id="livraisons" titre="Livraisons" ouvertParDefaut chemins={["/livraisons", "/admin/tournees", "/admin/chauffeurs", "/admin/vehicules"]}>
          <LienMenu href="/livraisons" icone="livraison" exact>Plan de livraison</LienMenu>
          <LienMenu href="/livraisons/assistant" icone="analyse">Assistant de tournées</LienMenu>
          {admin && <LienMenu href="/admin/tournees" icone="tournees">Tournées</LienMenu>}
          {admin && <LienMenu href="/admin/chauffeurs" icone="chauffeurs">Chauffeurs</LienMenu>}
          {admin && <LienMenu href="/admin/vehicules" icone="livraison">Véhicules</LienMenu>}
          <LienMenu href="/chauffeur" icone="telephone" nouvelOnglet>Espace chauffeur</LienMenu>
        </GroupeMenu>
        {admin && (
          <>
            <GroupeMenu id="gestion" titre="Gestion des sites" chemins={["/admin/gestion"]}>
              <LienMenu href="/gestion" icone="analyse" nouvelOnglet>Analyse consolidée</LienMenu>
              <LienMenu href="/admin/gestion" icone="cle" exact>Codes de gestion</LienMenu>
              <LienMenu href="/admin/gestion/envois" icone="fournisseurs">Factures des sites</LienMenu>
              <LienMenu href="/admin/gestion/parametres" icone="pourcentage">Taux de charges et TVA</LienMenu>
            </GroupeMenu>
            <GroupeMenu id="referentiels" titre="Cuisine : référentiels" chemins={["/admin/menus", "/admin/recettes", "/admin/produits", "/admin/fournisseurs", "/admin/convives"]}>
              <LienMenu href="/admin/menus" icone="menus">Menus</LienMenu>
              <LienMenu href="/admin/recettes" icone="recettes">Fiches recettes</LienMenu>
              <LienMenu href="/admin/produits" icone="produits">Catalogue produits</LienMenu>
              <LienMenu href="/admin/fournisseurs" icone="fournisseurs">Fournisseurs</LienMenu>
              <LienMenu href="/admin/convives" icone="convives">Types de convives</LienMenu>
            </GroupeMenu>
            <GroupeMenu id="clients" titre="Clients" chemins={["/admin/etablissements"]}>
              <LienMenu href="/admin/etablissements" icone="etablissements">Établissements</LienMenu>
              <LienMenu href="/client" icone="client" nouvelOnglet>Site de commande</LienMenu>
            </GroupeMenu>
            <GroupeMenu id="reglages" titre="Réglages" chemins={["/admin/utilisateurs", "/admin/parametres", "/admin/mise-a-jour"]}>
              <LienMenu href="/admin/utilisateurs" icone="utilisateurs">Utilisateurs</LienMenu>
              <LienMenu href="/admin/parametres" icone="parametres">Paramètres de la cuisine</LienMenu>
              <LienMenu href="/admin/mise-a-jour" icone="historique">Mise à jour</LienMenu>
            </GroupeMenu>
          </>
        )}
        <div className="pied">
          <div className="nom">{u.nom}</div>
          <div className="role">{LIBELLE_ROLE[u.role]} · {u.email}</div>
          <div className="actions">
            {u.role === "GESTION" ? <Link href="/gestion">Espace gestion</Link> : <Link href="/compte">Mon compte</Link>}
            <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
          </div>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}
