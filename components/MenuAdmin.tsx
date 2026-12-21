import Link from "next/link";
import MemoEspace from "./MemoEspace";
import OublierGestion from "./OublierGestion";
import LienMenu from "@/components/LienMenu";
import GroupeMenu from "@/components/GroupeMenu";
import { deconnexion } from "@/lib/actions-auth";
import type { UtilisateurConnecte } from "@/lib/auth";
import { multiSocietes } from "@/lib/hote";
import { estVendu } from "@/lib/modules-vendus";

// Menu latéral de l'administration (patron)
export default function MenuAdmin({ u }: { u: UtilisateurConnecte }) {
  // Plusieurs sociétés : seuls les modules vendus à la société apparaissent
  const v = (cle: string) => estVendu(u.vendus, cle);
  return (
    <nav className="menu menu-admin" data-contexte={`${u.nom} · Administration`}>
      <MemoEspace espace="admin" />
      <OublierGestion />
      <div className="marque"><div className="logo logo-admin">A</div><div><strong>Administration</strong><span>Tous les sites</span></div></div>
      <LienMenu href="/admin" icone="accueil" exact>Tableau de bord</LienMenu>
      {v("cuisine") && <GroupeMenu id="a-clients" titre="Clients" ouvertParDefaut chemins={["/admin/etablissements"]}>
        <LienMenu href="/admin/etablissements" icone="etablissements">Établissements</LienMenu>
        <LienMenu href="/client" icone="client" nouvelOnglet>Site de commande des clients</LienMenu>
      </GroupeMenu>}
      <GroupeMenu id="a-codes" titre="Codes de gestion" ouvertParDefaut chemins={["/admin/gestion"]}>
        <LienMenu href="/admin/gestion" icone="cle" exact>Codes et modules</LienMenu>
        <LienMenu href="/gestion" icone="analyse" exact>Analyse consolidée</LienMenu>
        <LienMenu href="/gestion/donnees" icone="budget">Données des gestions</LienMenu>
        <LienMenu href="/admin/gestion/envois" icone="fournisseurs">Factures des sites</LienMenu>
        <LienMenu href="/admin/gestion/parametres" icone="pourcentage">Taux de charges et TVA</LienMenu>
      </GroupeMenu>
      <GroupeMenu id="a-fiches" titre="Fiches et référentiels" ouvertParDefaut chemins={["/admin/recettes", "/admin/produits", "/admin/fournisseurs", "/admin/convives"]}>
        {(v("referentiels") || v("cuisine")) && <>
          <LienMenu href="/admin/recettes" icone="recettes">Fiches recettes</LienMenu>
          <LienMenu href="/admin/produits" icone="produits">Catalogue produits</LienMenu>
          <LienMenu href="/admin/fournisseurs" icone="fournisseurs">Fournisseurs</LienMenu>
        </>}
        <LienMenu href="/admin/convives" icone="convives">Types de convives</LienMenu>
      </GroupeMenu>
      <GroupeMenu id="a-modules" titre="Ouvrir un module" ouvertParDefaut chemins={[]}>
        {v("cuisine") && <LienMenu href="/" icone="production" exact>Cuisine centrale</LienMenu>}
        {(v("fournisseurs") || v("cuisine")) && <LienMenu href="/commandes-fournisseurs" icone="panier">Commandes fournisseurs</LienMenu>}
        {v("haccp") && <LienMenu href="/haccp/cuisine" icone="alerte">HACCP</LienMenu>}
        {v("allotissement") && <LienMenu href="/allotissement" icone="etageres">Allotissement</LienMenu>}
        {v("cuisine") && <LienMenu href="/chauffeur" icone="telephone" nouvelOnglet>Espace chauffeur</LienMenu>}
      </GroupeMenu>
      <GroupeMenu id="a-reglages" titre="Réglages" chemins={["/admin/premiers-pas", "/admin/utilisateurs", "/admin/parametres", "/admin/mise-a-jour", "/admin/vider"]}>
        <LienMenu href="/admin/premiers-pas" icone="accueil">Premiers pas</LienMenu>
        <LienMenu href="/admin/utilisateurs" icone="utilisateurs">Utilisateurs</LienMenu>
        <LienMenu href="/admin/parametres" icone="parametres">Paramètres, e-mails et IA</LienMenu>
        {/* Plusieurs sociétés : les mises à jour sont lancées par l'éditeur pour toutes les sociétés */}
        {!multiSocietes() && <LienMenu href="/admin/mise-a-jour" icone="historique">Mise à jour</LienMenu>}
        <LienMenu href="/admin/vider" icone="alerte">Vider la base</LienMenu>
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
  );
}
