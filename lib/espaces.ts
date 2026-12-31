// Apps proposées à chaque personne, selon son rôle, ses droits, ses codes de gestion et les modules vendus.
import type { SiteGestion } from "@prisma/client";
import { accueilUtilisateur, peut, sitesAttribues, type UtilisateurConnecte } from "./auth";
import type { AppModule, EspaceApps, PageApp } from "./apps";
import type { ContexteHaccp } from "./haccp";
import { gestionsDevis } from "./acces-devis";
import { cuisineCourante, gestionActive } from "./contexte";
import { db } from "./db";
import { aDroitCuisine, estLimite, libelleFonction, modulesOuverts, pagesEnLecture, type DroitSiege } from "./droits";
import { multiSocietes } from "./hote";
import { adresseLogo } from "./logo";
import { droitVendu, estVendu } from "./modules-vendus";
import { parametresCuisine } from "./parametres";
import { attenteSiege } from "./siege";

const LIBELLE_ROLE = { ADMIN: "Administrateur", CUISINE: "Cuisine centrale", ETABLISSEMENT: "Établissement", CHAUFFEUR: "Chauffeur", GESTION: "Code de gestion", DIRECTEUR: "Directeur" };
const fonctionDe = (u: UtilisateurConnecte) => libelleFonction(u.fonction) ?? LIBELLE_ROLE[u.role];
const sigleDe = (nom: string) => nom.split(/\s+/).filter(Boolean).map((m) => m[0]).join("").slice(0, 2).toUpperCase();
const p = (href: string, icone: string, titre: string, plus: Partial<PageApp> = {}): PageApp => ({ href, icone, titre, ...plus });

/** Pages d'une même partie de l'app (voir PageApp.onglet). */
const sous = (onglet: string, pages: PageApp[]) => pages.map((page) => ({ ...page, onglet }));

/* ----- Apps communes à plusieurs espaces ----- */

const production = (titre: string, tableauDeBord: boolean): AppModule => ({
  cle: "production", titre, icone: "production", detail: "Commandes reçues, menus, plan de production", principale: true,
  pages: [
    ...(tableauDeBord ? [p("/", "accueil", "Tableau de bord cuisine")] : []),
    p("/commandes", "commandes", "Commandes reçues"),
    p("/admin/menus", "menus", "Menus"),
    p("/production", "production", "Plan de production"),
    p("/conditionnement", "production", "Générer la production"),
    p("/production/historique", "historique", "Plans enregistrés"),
  ],
});
const conditionnement: AppModule = {
  cle: "conditionnement", titre: "Conditionnement", icone: "produits", detail: "Contenants, modèles, formats GN",
  pages: [
    p("/conditionnement/contenants", "produits", "Mes conditionnements"),
    p("/conditionnement/modeles", "recettes", "Mes modèles"),
    p("/conditionnement/attribution", "cle", "Attribution condi."),
    p("/conditionnement/formats", "parametres", "Formats GN et règles", { chemins: ["/conditionnement/regles"] }),
  ],
};
const livraisons: AppModule = {
  cle: "livraisons", titre: "Livraisons", icone: "livraison", detail: "Plan, tournées, chauffeurs, véhicules", principale: true,
  pages: [
    p("/livraisons", "livraison", "Plan de livraison"),
    p("/livraisons/assistant", "analyse", "Assistant de tournées"),
    p("/admin/tournees", "tournees", "Tournées"),
    p("/admin/chauffeurs", "chauffeurs", "Chauffeurs"),
    p("/admin/vehicules", "livraison", "Véhicules"),
    p("/chauffeur", "telephone", "Espace chauffeur", { nouvelOnglet: true }),
  ],
};
const allotissement: AppModule = {
  cle: "allotissement", titre: "Allotissement", icone: "etageres", detail: "Plan 3D, contrôle, local",
  pages: [
    p("/allotissement", "etageres", "Plan et vue 3D"),
    p("/allotissement/controle", "alerte", "Contrôle de fin d'allot"),
    p("/allotissement/ouverture", "etablissements", "Nouvelle ouverture"),
    p("/allotissement/clients", "convives", "Clients et agréments"),
    p("/allotissement/tournees", "tournees", "Tournées et chauffeurs"),
    p("/allotissement/local", "parametres", "Local et étagères"),
  ],
};
const clients: AppModule = {
  cle: "clients", titre: "Clients", icone: "etablissements", detail: "Établissements, site de commande", principale: true,
  pages: [
    p("/admin/etablissements", "etablissements", "Établissements clients"),
    p("/client", "client", "Site de commande des clients", { nouvelOnglet: true }),
  ],
};
const PAGES_FICHES = [
  p("/admin/recettes", "recettes", "Fiches recettes"),
  p("/admin/produits", "produits", "Catalogue produits"),
  p("/admin/fournisseurs", "fournisseurs", "Fournisseurs"),
];
const CONVIVES = p("/admin/convives", "convives", "Types de convives");
const referentiels: AppModule = {
  cle: "referentiels", titre: "Fiches et référentiels", titreCourt: "Fiches", icone: "recettes", detail: "Recettes, produits, fournisseurs", pages: [...PAGES_FICHES, CONVIVES],
};
// Les besoins sont calculés par la cuisine centrale : un site commande sans cette page
const fournisseurs = (besoins: boolean): AppModule => ({
  cle: "fournisseurs", titre: "Commandes fournisseurs", titreCourt: "Fournisseurs", icone: "panier", detail: besoins ? "Besoins, bons de commande, mercuriale" : "Catalogue, bons de commande, mercuriale",
  pages: [
    p("/commandes-fournisseurs", "panier", "Tableau de bord achats"),
    p("/commandes-fournisseurs/catalogue", "produits", "Catalogue de commande"),
    ...(besoins ? [p("/commandes-fournisseurs/besoins", "analyse", "Besoins et propositions")] : []),
    p("/commandes-fournisseurs/commandes", "commandes", "Bons de commande"),
    p("/commandes-fournisseurs/mercuriale", "euro", "Mercuriale"),
  ],
});
const haccp = (espace: string, temperaturesLivraison: boolean, nc: number): AppModule => {
  const h = `/haccp/${espace}`;
  // Deux parties, pour que les douze pages tiennent dans la ligne d'onglets
  const jour = (l: PageApp[]) => sous("Relevés du jour", l), suivi = (l: PageApp[]) => sous(`Suivi${nc ? ` (${nc})` : ""}`, l);
  return {
    cle: "haccp", titre: "HACCP", icone: "alerte", detail: "Températures, traçabilité, registre", badge: nc ? `${nc} NC` : undefined,
    pages: [
      ...jour([
        p(h, "accueil", "Tableau de bord HACCP"),
        p(`${h}/receptions`, "panier", "Réception et lots"),
        p(`${h}/temperatures`, "alerte", "Températures"),
        p(`${h}/cuissons`, "production", "Cuissons et refroidissement"),
        p(`${h}/plats-temoins`, "menus", "Plats témoins"),
        p(`${h}/nettoyage`, "historique", "Nettoyage et désinfection"),
      ]),
      ...suivi([
        p(`${h}/tracabilite`, "cle", "Traçabilité"),
        p(`${h}/non-conformites`, "alerte", `Non-conformités${nc ? ` (${nc})` : ""}`),
        p(`${h}/controles`, "analyse", "Contrôles périodiques"),
        ...(temperaturesLivraison ? [p(`${h}/livraisons`, "livraison", "Températures de livraison")] : []),
        p(`${h}/registre`, "recettes", "Registre imprimable"),
        p(`${h}/parametres`, "parametres", "Paramétrage HACCP"),
      ]),
    ],
  };
};
const menusParConvive: AppModule = { cle: "menus", titre: "Menus", icone: "menus", detail: "Menus par type de convive", principale: true, pages: [p("/admin/menus", "menus", "Menus par convive")] };
const monCompte = (href: string): AppModule => ({ cle: "compte", titre: "Mon compte", icone: "utilisateurs", detail: "", sansTuile: true, pages: [p(href, "utilisateurs", "Mon compte")] });

/** Devis depuis le profil : la page fait choisir la gestion, ou l'ouvre s'il n'y en a qu'une. */
const devisDuProfil = async (u: UtilisateurConnecte): Promise<AppModule[]> => ((await gestionsDevis(u)).visible
  ? [{ cle: "devis", titre: "Devis", icone: "devis", detail: "Créer, imprimer et suivre les devis", pages: [p("/gestion/devis", "devis", "Devis de mes gestions")] }] : []);

/** Codes de gestion de la personne : synthèse (si ce n'est pas déjà son accueil), données et ouverture de chaque code. */
function mesGestions(sites: { id: number; code: string; nom: string }[], synthese: boolean): AppModule {
  const codes = sites.length <= 2 ? sites.map((s) => s.code).join(", ") : `${sites.length} codes de gestion`;
  return {
    cle: "gestions", titre: "Mes gestions", icone: "analyse", detail: [synthese ? "Synthèse" : "", "données", codes].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase()),
    pages: [
      ...(synthese ? [p("/gestion", "analyse", "Synthèse de mes codes")] : []),
      p("/gestion/donnees", "budget", "Données de mes gestions"),
      ...sites.map((s) => p(`/gestion/${s.id}`, "cle", `${s.code} · ${s.nom}`)),
    ],
  };
}

/** Apps de la cuisine centrale ouvertes par les droits de la personne. */
function appsCuisine(u: UtilisateurConnecte, tableauDeBord: boolean): AppModule[] {
  const prod = peut(u, "production");
  return [
    ...(prod ? [production("Production", tableauDeBord), conditionnement] : []),
    ...(!prod && u.droits.includes("menus") && peut(u, "menus") ? [menusParConvive] : []),
    ...(peut(u, "livraisons") ? [livraisons] : []),
    ...(peut(u, "allotissement") ? [allotissement] : []),
    ...(peut(u, "clients") ? [clients] : []),
    ...(peut(u, "referentiels") ? [referentiels] : []),
    ...(peut(u, "fournisseurs") ? [fournisseurs(true)] : []),
    ...(peut(u, "haccp") ? [haccp("cuisine", true, 0)] : []),
  ];
}

/** Contrôle de gestion donné à un compte de l'équipe : les pages du siège qui lui sont ouvertes. */
function controleGestion(u: UtilisateurConnecte): AppModule[] {
  const pages: [DroitSiege, PageApp][] = [
    ["siege_cloture", p("/admin/gestion/suivi", "analyse", "Suivi des saisies")],
    ["siege_factures", p("/admin/gestion/envois", "fournisseurs", "Factures des sites")],
    ["siege_controle", p("/admin/gestion/controle", "budget", "Contrôle des comptes")],
    ["siege_cloture", p("/admin/gestion/cloture", "cle", "Clôture des mois")],
    ["siege_cessions", p("/admin/gestion/cessions", "livraison", "Cessions et frais du siège")],
  ];
  const ouvertes = pages.filter(([d]) => u.droits.includes(d)).map(([, page]) => page);
  return ouvertes.length ? [{ cle: "siege", titre: "Contrôle de gestion", titreCourt: "Contrôle", icone: "budget", detail: "Factures, comptes et clôtures des sites", principale: true, pages: ouvertes }] : [];
}

/* ----- Espaces ----- */

export async function espaceAdministration(u: UtilisateurConnecte): Promise<EspaceApps> {
  // Plusieurs sociétés : seuls les modules vendus à la société apparaissent
  const v = (cle: string) => estVendu(u.vendus, cle);
  const [{ factures, clotures }, sites] = await Promise.all([
    attenteSiege(), db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } }),
  ]);
  const aTraiter = factures.length + clotures.length, nombre = (n: number) => (n ? ` (${n})` : "");
  return {
    raccourcis: [
      ...sites.map((s) => ({ href: `/gestion/${s.id}`, titre: `${s.code} · ${s.nom}`, groupe: "Ouvrir un site", icone: "cle" })),
      { href: "/admin/gestion#nouveau", titre: "Nouveau code de gestion", groupe: "Créer", icone: "cle" },
      { href: "/admin/utilisateurs#nouveau", titre: "Nouvel utilisateur", groupe: "Créer", icone: "utilisateurs" },
    ],
    contexte: `${u.nom} · Siège`, accueil: "/admin", nom: "Siège", sousTitre: u.nom, sigle: null, logo: await adresseLogo(), estProfil: true, compte: "/compte",
    apps: [
      ...(v("cuisine") ? [clients] : []),
      {
        cle: "siege", titre: "Contrôle de gestion", titreCourt: "Contrôle", icone: "budget", detail: "Suivi des saisies, factures, comptes, clôture", principale: true, badge: aTraiter ? `${aTraiter} à traiter` : undefined,
        pages: [
          p("/admin/gestion/suivi", "analyse", "Suivi des saisies"),
          p("/admin/gestion/envois", "fournisseurs", `Factures des sites${nombre(factures.length)}`),
          p("/admin/gestion/controle", "budget", "Contrôle des comptes"),
          p("/admin/gestion/cloture", "cle", `Clôture des mois${nombre(clotures.length)}`),
          p("/admin/gestion/cessions", "livraison", "Cessions et frais du siège"),
        ],
      },
      {
        cle: "codes", titre: "Codes de gestion", titreCourt: "Codes", icone: "cle", detail: "Sites, modules, données, taux", principale: true,
        pages: [
          p("/admin/gestion", "cle", "Codes et modules"),
          p("/gestion/donnees", "budget", "Données des gestions"),
          p("/admin/gestion/parametres", "pourcentage", "Taux de charges et TVA"),
        ],
      },
      ...await devisDuProfil(u),
      {
        ...referentiels, principale: true, ...(v("referentiels") || v("cuisine") ? {} : { detail: "Types de convives, menus" }),
        pages: [
          ...(v("referentiels") || v("cuisine") ? PAGES_FICHES : []), CONVIVES,
          ...(v("menus") || v("cuisine") ? [p("/admin/menus", "menus", "Menus par convive")] : []),
        ],
      },
      {
        cle: "reglages", titre: "Réglages", icone: "parametres", detail: "Utilisateurs, e-mails, IA",
        pages: [
          p("/admin/utilisateurs", "utilisateurs", "Utilisateurs"),
          p("/admin/parametres", "parametres", "Paramètres, e-mails et IA"),
          p("/admin/premiers-pas", "accueil", "Premiers pas"),
          // Plusieurs sociétés : les mises à jour sont lancées par l'éditeur pour toutes les sociétés
          ...(!multiSocietes() ? [p("/admin/mise-a-jour", "historique", "Mise à jour")] : []),
          p("/admin/vider", "alerte", "Vider la base"),
        ],
      },
      monCompte("/compte"),
    ],
  };
}

export async function espaceDirection(u: UtilisateurConnecte): Promise<EspaceApps> {
  const [moi, sites, aViser, aValider, logo] = await Promise.all([
    db.utilisateur.findUnique({ where: { id: u.id }, select: { secteur: true } }),
    db.siteGestion.findMany({ where: { OR: [{ directeurId: u.id }, { equipe: { some: { id: u.id } } }] }, orderBy: [{ actif: "desc" }, { code: "asc" }], select: { id: true, code: true, nom: true, actif: true } }),
    db.envoiDecade.count({ where: { statut: "ENVOYE", site: { directeurId: u.id } } }),
    db.clotureMois.count({ where: { statut: "SOUMIS", site: { directeurId: u.id } } }),
    adresseLogo(),
  ]);
  return {
    contexte: `${u.nom} · Direction`, accueil: "/direction", nom: "Direction", sousTitre: `${u.nom} · ${moi?.secteur ?? "Mon secteur"}`, sigle: null, logo, estProfil: true, compte: "/direction/compte", lecture: pagesEnLecture(u.droits, u.lecture),
    apps: [
      {
        cle: "codes", titre: "Codes de gestion", titreCourt: "Codes", icone: "cle", detail: "Codes, modules, factures des sites", badge: aViser + aValider ? `${aViser + aValider} à traiter` : undefined, principale: true,
        pages: [p("/direction/codes", "cle", "Codes et modules"), p("/direction/envois", "fournisseurs", `Factures des sites${aViser ? ` (${aViser})` : ""}`), p("/direction/cloture", "cle", `Clôture des mois${aValider ? ` (${aValider})` : ""}`)],
      },
      { ...mesGestions(sites.map((s) => ({ ...s, nom: `${s.nom}${s.actif ? "" : " (suspendu)"}` })), false), principale: true },
      ...await devisDuProfil(u),
      ...appsCuisine(u, true),
      monCompte("/direction/compte"),
    ],
  };
}

/** Équipe (selon ses droits et ses codes), ou administrateur entré dans la cuisine centrale. */
export async function espaceEquipe(u: UtilisateurConnecte): Promise<EspaceApps> {
  const [param, sites, logo, accueil] = await Promise.all([
    cuisineCourante(u).then((c) => parametresCuisine(c)), sitesAttribues(u), adresseLogo(),
    u.role === "ADMIN" ? "/" : accueilUtilisateur(u),
  ]);
  const cuisine = param?.nomCuisine ?? "Cuisine centrale";
  return {
    contexte: sites.length ? `${u.nom} · Mon profil` : `${u.nom} · ${cuisine}`, accueil,
    ...(sites.length ? { nom: u.nom, sousTitre: fonctionDe(u), sigle: sigleDe(u.nom), logo: null } : { nom: cuisine, sousTitre: `${u.nom} · ${fonctionDe(u)}`, sigle: null, logo }),
    estProfil: u.role !== "ADMIN", compte: "/compte",
    lecture: pagesEnLecture(u.droits, u.lecture),
    apps: [...controleGestion(u), ...appsCuisine(u, accueil !== "/"), ...await devisDuProfil(u), ...(sites.length ? [mesGestions(sites, accueil !== "/gestion")] : []), monCompte("/compte")],
  };
}

/**
 * Code de gestion ouvert : tous ses modules (gestion, cuisine centrale, HACCP) sont des apps du même accueil,
 * sans changer d'application.
 */
export async function espaceGestion(u: UtilisateurConnecte, site: SiteGestion): Promise<EspaceApps> {
  const directeur = u.role === "DIRECTEUR";
  // Compte de l'équipe à qui l'administrateur a attribué ce code (chef gérant…)
  const equipe = u.role === "CUISINE";
  const b = `/gestion/${site.id}`;
  // Seuls les modules vendus à la société s'affichent
  const limite = equipe && estLimite(u.droits), modules = modulesOuverts(site.modules, equipe ? u.droits : null);
  const m = (cle: string) => modules.includes(cle) && estVendu(u.vendus, cle);
  // Un directeur de secteur pilote la gestion sans la cuisine ni le HACCP ; s'il a aussi des droits cuisine
  // (ex. directeur de cuisine centrale qui dirige aussi un secteur), il ouvre ces modules comme l'équipe.
  const cuisine = site.accesCuisineCentrale && estVendu(u.vendus, "cuisine") && (!(equipe || directeur) || aDroitCuisine(u.droits));
  // Droit sur un module (l'équipe ne voit que ce que l'administrateur lui a donné)
  const d = (cle: string) => droitVendu(u.vendus, cle) && (!(equipe || directeur) || u.droits.includes(cle));
  const voitHaccp = m("haccp") && (directeur ? site.accesCuisineCentrale && u.droits.includes("haccp") : !equipe || u.droits.includes("haccp") || (!site.accesCuisineCentrale && u.droits.includes("haccp_site")));
  // Une cuisine centrale a son propre HACCP, comme un site
  const espaceHaccp = String(site.id);
  const [nbMenus, nc, aAccepter, devisEnAttente, logo] = await Promise.all([
    db.carteMenu.count({ where: { siteId: site.id } }),
    voitHaccp ? db.haccpNonConformite.count({ where: { espace: espaceHaccp, statut: "OUVERTE" } }) : 0,
    db.cession.count({ where: { versSiteId: site.id, statut: "PROPOSEE" } }),
    m("devis") ? db.devis.count({ where: { siteId: site.id, statut: "ENVOYE" } }) : 0,
    adresseLogo(),
  ]);
  // Le personnel est une ligne du compte du mois ; sans le compte, il reste dans les saisies
  const compteOuvert = m("frais") || m("pilotage"), personnel = p(`${b}/personnel`, "utilisateurs", "Personnel et intérim");
  const cessions = p(`${b}/cessions`, "livraison", `Cessions entre sites${aAccepter ? ` (${aAccepter})` : ""}`), cessionsOuvertes = ["achats", "personnel", "frais"].some(m);
  const saisies: [string, PageApp][] = [
    ["effectifs", p(`${b}/effectifs`, "convives", "Effectifs")],
    ["achats", p(`${b}/achats`, "panier", "Achats (factures)")],
    ["stocks", p(`${b}/stocks`, "produits", "Stocks et inventaire")],
    ...(compteOuvert ? [] : [["personnel", personnel] as [string, PageApp]]),
    ["ventes", p(`${b}/ventes`, "commandes", "Ventes")],
    ["factures", p(`${b}/factures`, "recettes", "Factures et MAD")],
  ];
  if (!compteOuvert) saisies.push([m("achats") ? "achats" : "personnel", cessions]);
  const NOMS: Record<string, string> = { effectifs: "effectifs", achats: "achats", stocks: "stocks", personnel: "paie", ventes: "ventes", factures: "factures" };
  const ouvertes = Object.keys(NOMS).filter((x) => m(x) && saisies.some(([cle]) => cle === x));
  const reglages = p(`${b}/reglages`, "parametres", "Réglages du site");
  // Une seule app pour le compte, le pilotage et les saisies : une partie pour chacun
  const pagesGestion = [
    ...(compteOuvert ? sous("Compte du mois", [p(`${b}/compte`, "analyse", "Compte du mois"), ...(m("personnel") ? [personnel] : []), ...(cessionsOuvertes ? [cessions] : []), p(`${b}/compte/n-1`, "historique", "Chiffres N-1")]) : []),
    ...(m("pilotage") ? sous("Pilotage", [p(`${b}/budget`, "budget", "Budget"), p(`${b}/rapport`, "recettes", "Rapport et EGalim"), reglages]) : []),
    ...(ouvertes.length ? sous("Saisies", saisies.filter(([cle]) => m(cle)).map(([, page]) => page)) : []),
    ...(m("prix_clients") && site.accesCuisineCentrale ? sous("Clients", [p(`${b}/clients`, "clients", "Clients et prix de vente")]) : []),
    ...(m("pilotage") || limite ? [] : sous("Réglages", [reglages])),
  ];
  const maGestion: AppModule = pagesGestion.length === 1 && pagesGestion[0].href === reglages.href
    ? { cle: "gestion", titre: "Réglages du site", icone: "parametres", detail: "Modules et paramètres du site", pages: pagesGestion }
    : {
      cle: "gestion", titre: "Ma gestion", icone: "analyse", principale: true, badge: compteOuvert && aAccepter && cessionsOuvertes ? `${aAccepter} à accepter` : undefined,
      detail: [compteOuvert ? "compte du mois" : "", m("pilotage") ? "pilotage" : "", ...ouvertes.map((x) => NOMS[x])].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase()), pages: pagesGestion,
    };
  const devis: AppModule = {
    cle: "devis", titre: "Devis", icone: "devis", detail: "Créer, imprimer et suivre les devis", badge: devisEnAttente ? `${devisEnAttente} en attente` : undefined,
    pages: [p(`${b}/devis`, "devis", "Tous les devis"), p(`${b}/devis/nouveau`, "recettes", "Nouveau devis")],
  };
  return {
    contexte: `${site.code} · ${site.nom}`, accueil: b, nom: site.code, sousTitre: site.nom, sigle: sigleDe(site.nom), logo,
    estProfil: u.role === "GESTION", compte: equipe ? "/compte" : undefined, lecture: equipe || directeur ? pagesEnLecture(u.droits, u.lecture) : [],
    apps: [
      ...(pagesGestion.length ? [maGestion] : []),
      ...(m("devis") ? [devis] : []),
      ...((m("menus") || (nbMenus > 0 && !limite)) && !cuisine ? [{ cle: "menus", titre: "Menus", icone: "menus", detail: "Menus du site", principale: true, pages: [p(`${b}/menus`, "menus", "Menus du site")] }] : []),
      ...(cuisine ? [
        ...(d("production") ? [production("Cuisine centrale", true), conditionnement] : []),
        ...(d("livraisons") ? [livraisons] : []),
        ...(m("allotissement") && d("allotissement") ? [allotissement] : []),
        ...(d("clients") ? [clients] : []),
        ...(d("referentiels") ? [referentiels] : []),
        ...(d("fournisseurs") ? [fournisseurs(true)] : []),
      ] : directeur ? [] : [
        // Modules Fiches et référentiels / Commandes fournisseurs sur un site sans cuisine centrale
        ...(d("referentiels") && m("referentiels") ? [referentiels] : []),
        ...(d("fournisseurs") && m("fournisseurs") ? [fournisseurs(false)] : []),
      ]),
      ...(voitHaccp ? [haccp(espaceHaccp, cuisine, nc)] : []),
      ...(equipe ? [monCompte("/compte")] : []),
    ],
  };
}

/** Espace des pages de la cuisine centrale : la gestion ouverte s'il y en a une, sinon l'espace du compte. */
export async function espaceCourant(u: UtilisateurConnecte): Promise<EspaceApps> {
  const site = await gestionActive(u);
  if (site) return espaceGestion(u, site);
  return u.role === "DIRECTEUR" ? espaceDirection(u) : espaceEquipe(u);
}

/** HACCP ouvert seul (sans gestion ouverte) : ses pages, et l'accueil ramène à la gestion du site ou à la cuisine centrale. */
export async function espaceHaccpSeul(ctx: ContexteHaccp): Promise<EspaceApps> {
  const [nc, logo] = await Promise.all([db.haccpNonConformite.count({ where: { espace: ctx.espace, statut: "OUVERTE" } }), adresseLogo()]);
  return {
    contexte: `${ctx.u.nom} · HACCP ${ctx.nom}`, accueil: ctx.cuisine ? "/" : `/gestion/${ctx.siteId}`, nom: "HACCP", sousTitre: ctx.nom, sigle: "H", logo, estProfil: false,
    apps: [haccp(ctx.espace, ctx.cuisine, nc)],
  };
}
