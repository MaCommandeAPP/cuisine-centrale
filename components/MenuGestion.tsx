import { estVendu, droitVendu } from "@/lib/modules-vendus";
import LogoSociete from "@/components/LogoSociete";
import Link from "next/link";
import LienMenu from "@/components/LienMenu";
import GroupeMenu from "@/components/GroupeMenu";
import { deconnexion } from "@/lib/actions-auth";
import { sitesAttribues, type UtilisateurConnecte } from "@/lib/auth";
import { aDroitCuisine, libelleFonction } from "@/lib/droits";
import type { SiteGestion } from "@prisma/client";
import { db } from "@/lib/db";
import SelecteurSite from "@/components/SelecteurSite";

// Menu latéral unique d'un code de gestion : tous les modules ouverts par le code
// (gestion, cuisine centrale, HACCP) sont intégrés ici, sans changer d'application.
export default async function MenuGestion({ u, site }: { u: UtilisateurConnecte; site: SiteGestion }) {
  const directeur = u.role === "DIRECTEUR";
  // Compte de l'équipe à qui l'administrateur a attribué ce code (chef gérant…)
  const equipe = u.role === "CUISINE";
  const autres = u.role === "ADMIN" ? await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } }) : directeur || equipe ? await sitesAttribues(u) : [];
  const b = `/gestion/${site.id}`;
  // Seuls les modules vendus à la société s'affichent
  const m = (cle: string) => site.modules.includes(cle) && estVendu(u.vendus, cle);
  // Un directeur de secteur pilote la gestion sans la cuisine ni le HACCP ; s'il a aussi des droits cuisine
  // (ex. directeur de cuisine centrale qui dirige aussi un secteur), il ouvre ces modules comme l'équipe.
  const cuisine = site.accesCuisineCentrale && estVendu(u.vendus, "cuisine") && (!(equipe || directeur) || aDroitCuisine(u.droits));
  // Droit sur un module (l'équipe ne voit que ce que l'administrateur lui a donné)
  const d = (cle: string) => droitVendu(u.vendus, cle) && (!(equipe || directeur) || u.droits.includes(cle));
  const voitHaccp = m("haccp") && (directeur ? site.accesCuisineCentrale && u.droits.includes("haccp") : !equipe || u.droits.includes("haccp") || (!site.accesCuisineCentrale && u.droits.includes("haccp_site")));
  // Un site qui a la cuisine centrale tient le HACCP de la cuisine (production, réceptions, livraisons)
  const espaceHaccp = String(site.id); // une cuisine centrale a son propre HACCP, comme un site
  const h = `/haccp/${espaceHaccp}`;
  const [nbMenus, nc] = await Promise.all([
    db.carteMenu.count({ where: { siteId: site.id } }),
    voitHaccp ? db.haccpNonConformite.count({ where: { espace: espaceHaccp, statut: "OUVERTE" } }) : 0,
  ]);
  return (
    <nav className="menu gs-menu" data-contexte={`${site.code} · ${site.nom}`}>
      <div className="gs-code-bloc">
        <LogoSociete className="gs-logo-societe" />
        <span className="gs-code-titre">Code de gestion</span>
        <strong className="gs-code">{site.code}</strong>
        <span className="gs-code-nom">{site.nom}</span>
        <span className="gs-code-type">{site.type}</span>
      </div>
      {/* Retour au profil principal, toujours visible */}
      {u.role === "ADMIN" && <a href="/profil" className="retour-admin retour-accueil">⌂ Mon profil · Administration</a>}
      {directeur && <a href="/profil" className="retour-admin retour-accueil">⌂ Mon profil · Direction</a>}
      {equipe && <a href="/profil" className="retour-admin retour-accueil">⌂ Mon profil{autres.length > 1 ? " · mes établissements" : ""}</a>}
      {(u.role === "ADMIN" || autres.length > 1) && <SelecteurSite actuel={site.id} sites={autres.some((a) => a.id === site.id) ? autres : [{ id: site.id, code: site.code, nom: site.nom }, ...autres]} />}
      {u.role === "ADMIN" && <Link href="/gestion" className="lien-consolide">Vue consolidée de tous les sites</Link>}
      {site.modules.length > 0 && <LienMenu href={b} icone="analyse" exact>Tableau de bord gestion</LienMenu>}
      {cuisine && (
        <>
          {d("production") && <GroupeMenu id="gs-cuisine" titre="Cuisine centrale" ouvertParDefaut chemins={["/", "/commandes", "/production", "/admin/menus", "/conditionnement"]}>
            <LienMenu href="/" icone="accueil" exact>Tableau de bord cuisine</LienMenu>
            <LienMenu href="/commandes" icone="commandes">Commandes reçues</LienMenu>
            <LienMenu href="/admin/menus" icone="menus">Menus</LienMenu>
            <LienMenu href="/production" icone="production">Plan de production</LienMenu>
            <LienMenu href="/conditionnement" icone="production" exact>Générer les conditionnements</LienMenu>
            <LienMenu href="/production/historique" icone="historique">Plans enregistrés</LienMenu>
          </GroupeMenu>}
          {d("production") && <GroupeMenu id="gs-conditionnement" titre="Conditionnement" chemins={["/conditionnement"]}>
            <LienMenu href="/conditionnement/contenants" icone="produits">Mes conditionnements</LienMenu>
            <LienMenu href="/conditionnement/modeles" icone="recettes">Mes modèles</LienMenu>
            <LienMenu href="/conditionnement/attribution" icone="cle">Attribution condi.</LienMenu>
            <LienMenu href="/conditionnement/formats" icone="parametres">Formats GN et règles</LienMenu>
          </GroupeMenu>}
          {d("livraisons") && <GroupeMenu id="gs-livraisons" titre="Livraisons" chemins={["/livraisons", "/admin/tournees", "/admin/chauffeurs", "/admin/vehicules"]}>
            <LienMenu href="/livraisons" icone="livraison" exact>Plan de livraison</LienMenu>
            <LienMenu href="/livraisons/assistant" icone="analyse">Assistant de tournées</LienMenu>
            <LienMenu href="/admin/tournees" icone="tournees">Tournées</LienMenu>
            <LienMenu href="/admin/chauffeurs" icone="chauffeurs">Chauffeurs</LienMenu>
            <LienMenu href="/admin/vehicules" icone="livraison">Véhicules</LienMenu>
            <LienMenu href="/chauffeur" icone="telephone" nouvelOnglet>Espace chauffeur</LienMenu>
          </GroupeMenu>}
          {m("allotissement") && d("allotissement") && <GroupeMenu id="gs-allotissement" titre="Allotissement" chemins={["/allotissement"]}>
            <LienMenu href="/allotissement" icone="etageres" exact>Plan et vue 3D</LienMenu>
            <LienMenu href="/allotissement/controle" icone="alerte">Contrôle de fin d&apos;allot</LienMenu>
            <LienMenu href="/allotissement/ouverture" icone="etablissements">Nouvelle ouverture</LienMenu>
            <LienMenu href="/allotissement/clients" icone="convives">Clients et agréments</LienMenu>
            <LienMenu href="/allotissement/tournees" icone="tournees">Tournées et chauffeurs</LienMenu>
            <LienMenu href="/allotissement/local" icone="parametres">Local et étagères</LienMenu>
          </GroupeMenu>}
          {d("clients") && <GroupeMenu id="gs-clients" titre="Clients" ouvertParDefaut chemins={["/admin/etablissements"]}>
            <LienMenu href="/admin/etablissements" icone="etablissements">Établissements clients</LienMenu>
            <LienMenu href="/client" icone="client" nouvelOnglet>Site de commande des clients</LienMenu>
          </GroupeMenu>}
          {d("referentiels") && <GroupeMenu id="gs-referentiels" titre="Fiches et référentiels" chemins={["/admin/recettes", "/admin/produits", "/admin/fournisseurs", "/admin/convives"]}>
            <LienMenu href="/admin/recettes" icone="recettes">Fiches recettes</LienMenu>
            <LienMenu href="/admin/produits" icone="produits">Catalogue produits</LienMenu>
            <LienMenu href="/admin/fournisseurs" icone="fournisseurs">Fournisseurs</LienMenu>
            <LienMenu href="/admin/convives" icone="convives">Types de convives</LienMenu>
          </GroupeMenu>}
          {d("fournisseurs") && <GroupeMenu id="gs-fournisseurs" titre="Commandes fournisseurs" ouvertParDefaut chemins={["/commandes-fournisseurs"]}>
        <LienMenu href="/commandes-fournisseurs" icone="panier" exact>Tableau de bord achats</LienMenu>
        <LienMenu href="/commandes-fournisseurs/catalogue" icone="produits">Catalogue de commande</LienMenu>
        <LienMenu href="/commandes-fournisseurs/besoins" icone="analyse">Besoins et propositions</LienMenu>
        <LienMenu href="/commandes-fournisseurs/commandes" icone="commandes">Bons de commande</LienMenu>
        <LienMenu href="/commandes-fournisseurs/mercuriale" icone="euro">Mercuriale</LienMenu>
      </GroupeMenu>}
        </>
      )}
      {/* Modules Fiches et référentiels / Commandes fournisseurs sur un site sans cuisine centrale */}
      {!cuisine && !directeur && d("referentiels") && m("referentiels") && (
        <GroupeMenu id="gs-referentiels" titre="Fiches et référentiels" chemins={["/admin/recettes", "/admin/produits", "/admin/fournisseurs", "/admin/convives"]}>
            <LienMenu href="/admin/recettes" icone="recettes">Fiches recettes</LienMenu>
            <LienMenu href="/admin/produits" icone="produits">Catalogue produits</LienMenu>
            <LienMenu href="/admin/fournisseurs" icone="fournisseurs">Fournisseurs</LienMenu>
            <LienMenu href="/admin/convives" icone="convives">Types de convives</LienMenu>
          </GroupeMenu>)}
      {!cuisine && !directeur && d("fournisseurs") && m("fournisseurs") && (
        <GroupeMenu id="gs-fournisseurs" titre="Commandes fournisseurs" ouvertParDefaut chemins={["/commandes-fournisseurs"]}>
        <LienMenu href="/commandes-fournisseurs" icone="panier" exact>Tableau de bord achats</LienMenu>
        <LienMenu href="/commandes-fournisseurs/catalogue" icone="produits">Catalogue de commande</LienMenu>
        <LienMenu href="/commandes-fournisseurs/commandes" icone="commandes">Bons de commande</LienMenu>
        <LienMenu href="/commandes-fournisseurs/mercuriale" icone="euro">Mercuriale</LienMenu>
      </GroupeMenu>)}
      {voitHaccp && (
        <GroupeMenu id="gs-haccp" titre={`HACCP${nc ? ` (${nc} NC)` : ""}`} chemins={[h]}>
          <LienMenu href={h} icone="accueil" exact>Tableau de bord HACCP</LienMenu>
          <LienMenu href={`${h}/receptions`} icone="panier">Réception et lots</LienMenu>
          <LienMenu href={`${h}/temperatures`} icone="alerte">Températures</LienMenu>
          <LienMenu href={`${h}/cuissons`} icone="production">Cuissons et refroidissement</LienMenu>
          <LienMenu href={`${h}/plats-temoins`} icone="menus">Plats témoins</LienMenu>
          <LienMenu href={`${h}/nettoyage`} icone="historique">Nettoyage et désinfection</LienMenu>
          <LienMenu href={`${h}/tracabilite`} icone="cle">Traçabilité</LienMenu>
          <LienMenu href={`${h}/non-conformites`} icone="alerte">Non-conformités{nc ? ` (${nc})` : ""}</LienMenu>
          <LienMenu href={`${h}/controles`} icone="analyse">Contrôles périodiques</LienMenu>
          {cuisine && <LienMenu href={`${h}/livraisons`} icone="livraison">Températures de livraison</LienMenu>}
          <LienMenu href={`${h}/registre`} icone="recettes">Registre imprimable</LienMenu>
          <LienMenu href={`${h}/parametres`} icone="parametres">Paramétrage HACCP</LienMenu>
        </GroupeMenu>
      )}
      {["effectifs", "achats", "frais", "personnel", "ventes", "factures"].some(m) && (
        <GroupeMenu id="gs-saisies" titre="Saisies" ouvertParDefaut chemins={["effectifs", "achats", "stocks", "frais", "personnel", "ventes", "factures"].map((x) => `${b}/${x}`)}>
          {m("effectifs") && <LienMenu href={`${b}/effectifs`} icone="convives">Effectifs</LienMenu>}
          {m("achats") && <LienMenu href={`${b}/achats`} icone="panier">Achats (factures)</LienMenu>}
          {m("achats") && <LienMenu href={`${b}/stocks`} icone="produits">Stocks et inventaire</LienMenu>}
          {m("frais") && <LienMenu href={`${b}/frais`} icone="euro">Frais généraux</LienMenu>}
          {m("personnel") && <LienMenu href={`${b}/personnel`} icone="utilisateurs">Personnel et paie</LienMenu>}
          {m("ventes") && <LienMenu href={`${b}/ventes`} icone="commandes">Ventes</LienMenu>}
          {m("factures") && <LienMenu href={`${b}/factures`} icone="recettes">Factures et MAD</LienMenu>}
        </GroupeMenu>
      )}
      {(m("menus") || nbMenus > 0) && !cuisine && <><div className="groupe">Menus</div><LienMenu href={`${b}/menus`} icone="menus">Menus du site</LienMenu></>}
      <div className="groupe">Pilotage</div>
      {m("pilotage") && <LienMenu href={`${b}/budget`} icone="budget">Budget</LienMenu>}
      {m("pilotage") && <LienMenu href={`${b}/rapport`} icone="recettes">Rapport et EGalim</LienMenu>}
      <LienMenu href={`${b}/reglages`} icone="parametres">Réglages du site</LienMenu>
      <div className="pied">
        <div className="nom">{u.role === "ADMIN" || directeur || equipe ? u.nom : site.responsable ?? site.nom}</div>
        <div className="role">{u.role === "ADMIN" ? "Administrateur" : directeur || equipe ? libelleFonction(u.fonction) ?? (directeur ? "Directeur" : "Équipe") : `Code ${site.code}`}</div>
        <div className="actions">
          <a href="/profil">Mon profil</a>
          {equipe && <Link href="/compte">Mon compte</Link>}
          <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
        </div>
      </div>
    </nav>
  );
}
