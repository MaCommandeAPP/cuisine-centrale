import Link from "next/link";
import MemoEspace from "./MemoEspace";
import LienMenu from "@/components/LienMenu";
import GroupeMenu from "@/components/GroupeMenu";
import { deconnexion } from "@/lib/actions-auth";
import type { UtilisateurConnecte } from "@/lib/auth";
import { db } from "@/lib/db";

const LIBELLE_ROLE = { ADMIN: "Administrateur", CUISINE: "Équipe cuisine", ETABLISSEMENT: "Établissement", CHAUFFEUR: "Chauffeur", GESTION: "Code de gestion" };

// Menu latéral du module « Cuisine centrale »
export default async function MenuCuisine({ u }: { u: UtilisateurConnecte }) {
  const site = u.role === "GESTION" ? await db.siteGestion.findUnique({ where: { utilisateurId: u.id } }) : null;
  return (
    <nav className="menu">
      <MemoEspace espace="cuisine" />
      <div className="marque"><div className="logo">CC</div><div><strong>Cuisine centrale</strong><span>{site ? `Code ${site.code}` : "Commandes, production, livraisons"}</span></div></div>
      {u.role === "ADMIN" && <Link href="/admin" className="retour-admin">← Administration</Link>}
      {site && site.modules.length > 0 && <Link href={`/gestion/${site.id}`} className="retour-admin">← Espace gestion du site</Link>}
      <LienMenu href="/" icone="accueil" exact>Tableau de bord</LienMenu>
      <GroupeMenu id="production" titre="Production" ouvertParDefaut chemins={["/commandes", "/production", "/admin/menus"]}>
        <LienMenu href="/commandes" icone="commandes">Commandes reçues</LienMenu>
        <LienMenu href="/admin/menus" icone="menus">Menus</LienMenu>
        <LienMenu href="/production" icone="production">Plan de production</LienMenu>
        <LienMenu href="/production/historique" icone="historique">Plans enregistrés</LienMenu>
      </GroupeMenu>
      <GroupeMenu id="livraisons" titre="Livraisons" ouvertParDefaut chemins={["/livraisons", "/admin/tournees", "/admin/chauffeurs", "/admin/vehicules"]}>
        <LienMenu href="/livraisons" icone="livraison" exact>Plan de livraison</LienMenu>
        <LienMenu href="/livraisons/assistant" icone="analyse">Assistant de tournées</LienMenu>
        <LienMenu href="/admin/tournees" icone="tournees">Tournées</LienMenu>
        <LienMenu href="/admin/chauffeurs" icone="chauffeurs">Chauffeurs</LienMenu>
        <LienMenu href="/admin/vehicules" icone="livraison">Véhicules</LienMenu>
        <LienMenu href="/chauffeur" icone="telephone" nouvelOnglet>Espace chauffeur</LienMenu>
      </GroupeMenu>
      <GroupeMenu id="referentiels" titre="Fiches et référentiels" ouvertParDefaut chemins={["/admin/recettes", "/admin/produits", "/admin/fournisseurs", "/admin/convives"]}>
        <LienMenu href="/admin/recettes" icone="recettes">Fiches recettes</LienMenu>
        <LienMenu href="/admin/produits" icone="produits">Catalogue produits</LienMenu>
        <LienMenu href="/admin/fournisseurs" icone="fournisseurs">Fournisseurs</LienMenu>
        <LienMenu href="/admin/convives" icone="convives">Types de convives</LienMenu>
      </GroupeMenu>
      <GroupeMenu id="hygiene" titre="Hygiène" ouvertParDefaut chemins={["/haccp/cuisine"]}>
        <LienMenu href="/haccp/cuisine" icone="alerte">HACCP et traçabilité</LienMenu>
      </GroupeMenu>
      <div className="pied">
        <div className="nom">{site ? site.nom : u.nom}</div>
        <div className="role">{LIBELLE_ROLE[u.role]}{site ? "" : ` · ${u.email}`}</div>
        <div className="actions">
          {u.role !== "GESTION" && <Link href="/compte">Mon compte</Link>}
          <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
        </div>
      </div>
    </nav>
  );
}
