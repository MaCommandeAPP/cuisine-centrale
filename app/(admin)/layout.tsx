import Link from "next/link";
import LienMenu from "@/components/LienMenu";
import GroupeMenu from "@/components/GroupeMenu";
import { exigerRole } from "@/lib/auth";
import { deconnexion } from "@/lib/actions-auth";

export const dynamic = "force-dynamic";

// Espace administration (patron) : référentiel commun à tous les sites.
// Les modules (cuisine centrale, gestion) s'ouvrent depuis le tableau de bord, selon les codes de gestion.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerRole("ADMIN");
  return (
    <div className="app">
      <nav className="menu menu-admin">
        <div className="marque"><div className="logo logo-admin">A</div><div><strong>Administration</strong><span>Tous les sites</span></div></div>
        <LienMenu href="/admin" icone="accueil" exact>Tableau de bord</LienMenu>
        <GroupeMenu id="a-clients" titre="Clients" ouvertParDefaut chemins={["/admin/etablissements"]}>
          <LienMenu href="/admin/etablissements" icone="etablissements">Établissements</LienMenu>
          <LienMenu href="/client" icone="client" nouvelOnglet>Site de commande des clients</LienMenu>
        </GroupeMenu>
        <GroupeMenu id="a-codes" titre="Codes de gestion" ouvertParDefaut chemins={["/admin/gestion"]}>
          <LienMenu href="/admin/gestion" icone="cle" exact>Codes et modules</LienMenu>
          <LienMenu href="/gestion" icone="analyse">Analyse consolidée</LienMenu>
          <LienMenu href="/admin/gestion/envois" icone="fournisseurs">Factures des sites</LienMenu>
          <LienMenu href="/admin/gestion/parametres" icone="pourcentage">Taux de charges et TVA</LienMenu>
        </GroupeMenu>
        <GroupeMenu id="a-fiches" titre="Fiches et référentiels" ouvertParDefaut chemins={["/admin/recettes", "/admin/produits", "/admin/fournisseurs", "/admin/convives"]}>
          <LienMenu href="/admin/recettes" icone="recettes">Fiches recettes</LienMenu>
          <LienMenu href="/admin/produits" icone="produits">Catalogue produits</LienMenu>
          <LienMenu href="/admin/fournisseurs" icone="fournisseurs">Fournisseurs</LienMenu>
          <LienMenu href="/admin/convives" icone="convives">Types de convives</LienMenu>
        </GroupeMenu>
        <GroupeMenu id="a-modules" titre="Ouvrir un module" ouvertParDefaut chemins={[]}>
          <LienMenu href="/" icone="production" exact>Cuisine centrale</LienMenu>
          <LienMenu href="/chauffeur" icone="telephone" nouvelOnglet>Espace chauffeur</LienMenu>
        </GroupeMenu>
        <GroupeMenu id="a-reglages" titre="Réglages" chemins={["/admin/utilisateurs", "/admin/parametres", "/admin/mise-a-jour"]}>
          <LienMenu href="/admin/utilisateurs" icone="utilisateurs">Utilisateurs</LienMenu>
          <LienMenu href="/admin/parametres" icone="parametres">Paramètres et IA</LienMenu>
          <LienMenu href="/admin/mise-a-jour" icone="historique">Mise à jour</LienMenu>
        </GroupeMenu>
        <div className="pied">
          <div className="nom">{u.nom}</div>
          <div className="role">Administrateur · {u.email}</div>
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
