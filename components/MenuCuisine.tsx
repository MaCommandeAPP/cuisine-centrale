import Link from "next/link";
import MemoEspace from "./MemoEspace";
import LienMenu from "@/components/LienMenu";
import GroupeMenu from "@/components/GroupeMenu";
import { deconnexion } from "@/lib/actions-auth";
import { peut, sitesAttribues, type UtilisateurConnecte } from "@/lib/auth";
import { libelleFonction } from "@/lib/droits";
import { db } from "@/lib/db";
import MenuGestion from "@/components/MenuGestion";
import { gestionActive } from "@/lib/contexte";

const LIBELLE_ROLE = { ADMIN: "Administrateur", CUISINE: "Cuisine centrale", ETABLISSEMENT: "Établissement", CHAUFFEUR: "Chauffeur", GESTION: "Code de gestion", DIRECTEUR: "Directeur" };

// Menu latéral du module « Cuisine centrale »
export default async function MenuCuisine({ u, profil }: { u: UtilisateurConnecte; profil?: boolean }) {
  const site = profil ? null : await gestionActive(u);
  // Un code de gestion garde son propre menu, où la cuisine centrale est intégrée
  if (site) return <MenuGestion u={u} site={site} />;
  const param = await db.parametres.findUnique({ where: { id: 1 } });
  const mesCodes = u.role === "CUISINE" ? await sitesAttribues(u) : [];
  return (
    <nav className="menu" data-contexte={`${u.nom} · ${param?.nomCuisine ?? "Cuisine centrale"}`}>
      <MemoEspace espace="cuisine" />
      <div className="marque"><div className="logo">CC</div><div><strong>{param?.nomCuisine ?? "Cuisine centrale"}</strong><span>{u.nom} · {libelleFonction(u.fonction) ?? LIBELLE_ROLE[u.role]}</span></div></div>
      {u.role === "ADMIN" && <a href="/profil" className="retour-admin">← Administration</a>}
      {u.role === "DIRECTEUR" && <Link href="/direction" className="retour-admin">← Direction</Link>}
      {mesCodes.length > 0 && <LienMenu href="/gestion" icone="analyse" exact>Mon profil · synthèse</LienMenu>}
      {mesCodes.length > 0 && (
      <GroupeMenu id="mes-codes" titre={`Mes codes de gestion (${mesCodes.length})`} ouvertParDefaut chemins={["/gestion/"]}>
        {mesCodes.map((s) => <LienMenu key={s.id} href={`/gestion/${s.id}`} icone="cle">{s.code} · {s.nom}</LienMenu>)}
      </GroupeMenu>)}
      {peut(u, "production") && <LienMenu href="/" icone="accueil" exact>Tableau de bord cuisine</LienMenu>}
      {peut(u, "production") && (
      <GroupeMenu id="production" titre="Production" ouvertParDefaut chemins={["/commandes", "/production", "/admin/menus"]}>
        <LienMenu href="/commandes" icone="commandes">Commandes reçues</LienMenu>
        <LienMenu href="/admin/menus" icone="menus">Menus</LienMenu>
        <LienMenu href="/production" icone="production">Plan de production</LienMenu>
        <LienMenu href="/production/historique" icone="historique">Plans enregistrés</LienMenu>
      </GroupeMenu>)}
      {peut(u, "livraisons") && (
      <GroupeMenu id="livraisons" titre="Livraisons" ouvertParDefaut chemins={["/livraisons", "/admin/tournees", "/admin/chauffeurs", "/admin/vehicules"]}>
        <LienMenu href="/livraisons" icone="livraison" exact>Plan de livraison</LienMenu>
        <LienMenu href="/livraisons/assistant" icone="analyse">Assistant de tournées</LienMenu>
        <LienMenu href="/admin/tournees" icone="tournees">Tournées</LienMenu>
        <LienMenu href="/admin/chauffeurs" icone="chauffeurs">Chauffeurs</LienMenu>
        <LienMenu href="/admin/vehicules" icone="livraison">Véhicules</LienMenu>
        <LienMenu href="/chauffeur" icone="telephone" nouvelOnglet>Espace chauffeur</LienMenu>
      </GroupeMenu>)}
      {peut(u, "clients") && (
      <GroupeMenu id="clients" titre="Clients" ouvertParDefaut chemins={["/admin/etablissements"]}>
        <LienMenu href="/admin/etablissements" icone="etablissements">Établissements clients</LienMenu>
        <LienMenu href="/client" icone="client" nouvelOnglet>Site de commande des clients</LienMenu>
      </GroupeMenu>)}
      {peut(u, "referentiels") && (
      <GroupeMenu id="referentiels" titre="Fiches et référentiels" ouvertParDefaut chemins={["/admin/recettes", "/admin/produits", "/admin/fournisseurs", "/admin/convives"]}>
        <LienMenu href="/admin/recettes" icone="recettes">Fiches recettes</LienMenu>
        <LienMenu href="/admin/produits" icone="produits">Catalogue produits</LienMenu>
        <LienMenu href="/admin/fournisseurs" icone="fournisseurs">Fournisseurs</LienMenu>
        <LienMenu href="/admin/convives" icone="convives">Types de convives</LienMenu>
      </GroupeMenu>)}
      {peut(u, "fournisseurs") && (
      <GroupeMenu id="fournisseurs" titre="Commandes fournisseurs" ouvertParDefaut chemins={["/commandes-fournisseurs"]}>
        <LienMenu href="/commandes-fournisseurs" icone="panier" exact>Tableau de bord achats</LienMenu>
        <LienMenu href="/commandes-fournisseurs/catalogue" icone="produits">Catalogue de commande</LienMenu>
        <LienMenu href="/commandes-fournisseurs/besoins" icone="analyse">Besoins et propositions</LienMenu>
        <LienMenu href="/commandes-fournisseurs/commandes" icone="commandes">Bons de commande</LienMenu>
        <LienMenu href="/commandes-fournisseurs/mercuriale" icone="euro">Mercuriale</LienMenu>
      </GroupeMenu>)}
      {peut(u, "haccp") && (
      <GroupeMenu id="hygiene" titre="Hygiène" ouvertParDefaut chemins={["/haccp/cuisine"]}>
        <LienMenu href="/haccp/cuisine" icone="alerte">HACCP et traçabilité</LienMenu>
      </GroupeMenu>)}
      <div className="pied">
        <div className="nom">{u.nom}</div>
        <div className="role">{libelleFonction(u.fonction) ?? LIBELLE_ROLE[u.role]} · {u.email}</div>
        <div className="actions">
          <Link href={u.role === "DIRECTEUR" ? "/direction/compte" : "/compte"}>Mon compte</Link>
          <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
        </div>
      </div>
    </nav>
  );
}
