// Fonctions de l'organigramme et droits que l'administrateur peut cocher pour chaque compte.
// Fichier sans dépendance serveur : utilisé aussi par le formulaire (composant client).
//
// Droits enregistrés sur un compte (Utilisateur.droits) :
//   production, haccp…        module de la cuisine, consultation et modification
//   production:lire           le même module, en consultation seule
//   siege_factures…           contrôle de gestion : ce que fait le siège sur les comptes des sites
//   g:limite                  dans les gestions attribuées, seuls les modules g:… ci-dessous sont ouverts (sinon tous)
//   g:achats, g:achats:lire   module d'une gestion, modifiable ou en consultation seule

export const DROITS_CUISINE = ["production", "livraisons", "allotissement", "clients", "referentiels", "fournisseurs", "haccp"] as const;
export type DroitCuisine = (typeof DROITS_CUISINE)[number];
export type DroitSiege = "siege_factures" | "siege_controle" | "siege_cloture" | "siege_cessions";
export type Niveau = "aucun" | "lire" | "modifier";
export type Acces = { cle: string; libelle: string; detail: string };

export const DROITS_GENERAUX: Acces[] = [
  { cle: "admin", libelle: "Administration complète", detail: "Accès à tout : paramètres, comptes, tous les codes de gestion" },
  { cle: "direction", libelle: "Direction de secteur", detail: "Crée et pilote les codes de gestion de son secteur, vise les envois" },
];
/** Modules de la cuisine centrale et référentiels : aucun accès, consultation ou modification. */
export const DROITS_MODULES: Acces[] = [
  { cle: "production", libelle: "Production", detail: "Commandes reçues, menus, plans de production, conditionnement" },
  { cle: "livraisons", libelle: "Livraisons", detail: "Plan de livraison, assistant, tournées, chauffeurs, véhicules" },
  { cle: "allotissement", libelle: "Allotissement", detail: "Local et étagères, place des clients, vue 3D, contrôle des NC" },
  { cle: "clients", libelle: "Clients", detail: "Établissements clients et accès au site de commande" },
  { cle: "referentiels", libelle: "Fiches et référentiels", detail: "Fiches recettes, produits, fournisseurs, types de convives" },
  { cle: "fournisseurs", libelle: "Commandes fournisseurs", detail: "Besoins, bons de commande, envoi (e-mail, EDI), réception" },
  { cle: "haccp", libelle: "HACCP", detail: "Températures, traçabilité, nettoyage, registre de chaque site" },
  { cle: "menus", libelle: "Menus de référence", detail: "Menus par type de convive, que les gestions reprennent" },
];
export const DROITS_SIEGE: Acces[] = [
  { cle: "siege_sites", libelle: "Toutes les gestions", detail: "Ouvre tous les codes de gestion, sans les attribuer un par un" },
  { cle: "siege_factures", libelle: "Factures des sites", detail: "Contrôle ou renvoie les décades, export comptable" },
  { cle: "siege_controle", libelle: "Contrôle des comptes", detail: "Fait entrer chaque ligne dans la colonne Compte" },
  { cle: "siege_cloture", libelle: "Clôture des mois", detail: "Clôture, renvoie ou rouvre un mois, fixe la date limite" },
  { cle: "siege_cessions", libelle: "Cessions et frais du siège", detail: "Répartit une charge du siège entre les sites" },
];
/** Modules d'une gestion, plus finement que ceux du code : `module` est celui qui doit être ouvert sur le code. */
export const DROITS_GESTION: (Acces & { module: string })[] = [
  { cle: "effectifs", module: "effectifs", libelle: "Effectifs", detail: "Repas servis par type de convive" },
  { cle: "achats", module: "achats", libelle: "Achats", detail: "Factures de denrées, envoi des décades" },
  { cle: "stocks", module: "achats", libelle: "Stocks et inventaire", detail: "Inventaire de fin de mois" },
  { cle: "frais", module: "frais", libelle: "Compte du mois et frais", detail: "Compte N-1 / FDM / Compte, factures hors denrées, provisions" },
  { cle: "personnel", module: "personnel", libelle: "Personnel et paie", detail: "Salariés, salaires, intérim, primes" },
  { cle: "ventes", module: "ventes", libelle: "Ventes", detail: "Recettes encaissées" },
  { cle: "factures", module: "factures", libelle: "Facturation", detail: "Factures clients, avoirs, MAD" },
  { cle: "prix_clients", module: "factures", libelle: "Clients et prix de vente", detail: "Tarifs de chaque client" },
  { cle: "devis", module: "devis", libelle: "Devis", detail: "Devis clients et suivi des réponses" },
  { cle: "pilotage", module: "pilotage", libelle: "Budget et rapport", detail: "Budget, rapport mensuel, EGalim, réglages du site" },
  { cle: "menus", module: "menus", libelle: "Menus du site", detail: "Menus composés pour ce site" },
];
export const GESTION_LIMITEE = "g:limite";

const g = (niveau: "lire" | "modifier", ...cles: string[]) => cles.map((c) => `g:${c}${niveau === "lire" ? ":lire" : ""}`);
const TOUT_LIRE = g("lire", ...DROITS_GESTION.map((d) => d.cle));

export const FONCTIONS: { cle: string; libelle: string; droits: string[] }[] = [
  { cle: "administrateur", libelle: "Administrateur", droits: ["admin"] },
  { cle: "directeur_secteur", libelle: "Directeur de secteur", droits: ["direction", "menus"] },
  { cle: "chef_secteur", libelle: "Chef de secteur", droits: ["direction"] },
  { cle: "controleur_gestion", libelle: "Contrôleur de gestion", droits: ["siege_sites", "siege_factures", "siege_controle", "siege_cloture", "siege_cessions", GESTION_LIMITEE, ...TOUT_LIRE] },
  { cle: "comptable", libelle: "Comptable", droits: ["siege_sites", "siege_factures", GESTION_LIMITEE, ...g("lire", "achats", "stocks", "frais", "ventes", "prix_clients", "devis"), ...g("modifier", "factures")] },
  { cle: "gestionnaire_paie", libelle: "Gestionnaire de paie", droits: ["siege_sites", GESTION_LIMITEE, ...g("modifier", "personnel")] },
  { cle: "directeur_cuisine", libelle: "Directeur de cuisine centrale", droits: [...DROITS_CUISINE] },
  { cle: "chef_production", libelle: "Chef de production", droits: ["production", "referentiels", "haccp", "allotissement:lire", "fournisseurs:lire", GESTION_LIMITEE, ...g("modifier", "stocks"), ...g("lire", "effectifs", "menus")] },
  { cle: "chef_cuisine", libelle: "Chef de cuisine", droits: ["production", "referentiels", "fournisseurs", "haccp", GESTION_LIMITEE, ...g("modifier", "effectifs", "achats", "stocks", "menus")] },
  { cle: "chef_gerant", libelle: "Chef gérant", droits: ["production", "referentiels", "fournisseurs", "haccp"] },
  { cle: "cuisinier", libelle: "Cuisinier", droits: ["production:lire", "referentiels:lire", "haccp", GESTION_LIMITEE] },
  { cle: "magasinier", libelle: "Magasinier", droits: ["fournisseurs", "haccp", "referentiels:lire", GESTION_LIMITEE, ...g("modifier", "stocks")] },
  { cle: "responsable_logistique", libelle: "Responsable logistique", droits: ["livraisons", "allotissement", "production:lire", "clients:lire", GESTION_LIMITEE] },
  { cle: "responsable_qualite", libelle: "Responsable qualité", droits: ["haccp", "production:lire", "referentiels:lire", "allotissement:lire", "fournisseurs:lire", GESTION_LIMITEE] },
  { cle: "dieteticienne", libelle: "Diététicienne", droits: ["menus", "referentiels"] },
  { cle: "charge_clientele", libelle: "Chargé de clientèle", droits: ["clients", "production"] },
];

export const libelleFonction = (cle: string | null | undefined) => FONCTIONS.find((f) => f.cle === cle)?.libelle ?? null;

const LIRE = ":lire";
export const niveau = (droits: string[], cle: string): Niveau => (droits.includes(cle) ? "modifier" : droits.includes(cle + LIRE) ? "lire" : "aucun");
export const changerNiveau = (droits: string[], cle: string, n: Niveau) =>
  [...droits.filter((d) => d !== cle && d !== cle + LIRE), ...(n === "aucun" ? [] : [n === "lire" ? cle + LIRE : cle])];

/** Libellé d'un droit enregistré, ou null s'il n'existe pas. */
export function libelleDroit(droit: string): string | null {
  if (droit === GESTION_LIMITEE) return "Gestions : modules choisis";
  const lire = droit.endsWith(LIRE), cle = lire ? droit.slice(0, -LIRE.length) : droit;
  const d = cle.startsWith("g:") ? DROITS_GESTION.find((x) => x.cle === cle.slice(2))
    : lire ? DROITS_MODULES.find((x) => x.cle === cle) : [...DROITS_GENERAUX, ...DROITS_MODULES, ...DROITS_SIEGE].find((x) => x.cle === cle);
  return d ? d.libelle + (lire ? " (consultation)" : "") : null;
}

/** Droits à enregistrer : inconnus écartés, un seul niveau par module, et rien qui n'aille pas avec le rôle. */
export function droitsValides(recus: string[]): string[] {
  const l = [...new Set(recus)].filter((d) => libelleDroit(d) !== null && !(d.endsWith(LIRE) && recus.includes(d.slice(0, -LIRE.length))));
  if (l.includes("admin")) return ["admin"];
  // Un directeur de secteur garde toutes ses gestions et vise les envois : il n'est pas aussi le siège qui les contrôle
  if (l.includes("direction")) return l.filter((d) => !d.startsWith("g:") && !d.startsWith("siege_"));
  return l.includes(GESTION_LIMITEE) ? l : l.filter((d) => !d.startsWith("g:"));
}

/** Sépare ce qui est ouvert (droits) de ce qui n'est ouvert qu'en consultation (lecture), pour les modules de la cuisine. */
export function lireDroits(enregistres: string[]): { droits: string[]; lecture: string[] } {
  const seuls = enregistres.filter((d) => d.endsWith(LIRE) && !d.startsWith("g:")).map((d) => d.slice(0, -LIRE.length)).filter((d) => !enregistres.includes(d));
  return { droits: [...enregistres.filter((d) => d.startsWith("g:") || !d.endsWith(LIRE)), ...seuls], lecture: seuls };
}

export const estLimite = (droits: string[]) => droits.includes(GESTION_LIMITEE);
/**
 * Modules d'un code ouverts à la personne (droits null : compte sans limite, comme le compte du code).
 * Les sous-modules « stocks » et « prix_clients » s'ajoutent à la liste du code. Les modules qui ne figurent pas dans
 * DROITS_GESTION (HACCP, fiches…) restent : ils dépendent des droits de la cuisine.
 */
export function modulesOuverts(modules: string[], droits: string[] | null, modifier = false): string[] {
  const tous = [...modules, ...DROITS_GESTION.filter((d) => d.cle !== d.module && modules.includes(d.module)).map((d) => d.cle)];
  if (!droits || !estLimite(droits)) return tous;
  return tous.filter((m) => { const n = DROITS_GESTION.some((d) => d.cle === m) ? niveau(droits, `g:${m}`) : "modifier"; return modifier ? n === "modifier" : n !== "aucun"; });
}
/** Résultats d'un site (coûts, masse salariale, marge) : cachés à qui n'a ni le compte du mois ni le budget. */
export const voitResultats = (droits: string[]) => !estLimite(droits) || ["frais", "pilotage"].some((m) => niveau(droits, `g:${m}`) !== "aucun");

/** Rôle technique déduit des droits cochés : administration > direction > cuisine. */
export function roleDesDroits(droits: string[]): "ADMIN" | "DIRECTEUR" | "CUISINE" {
  return droits.includes("admin") ? "ADMIN" : droits.includes("direction") ? "DIRECTEUR" : "CUISINE";
}
export const aDroitCuisine = (droits: string[]) => droits.some((d) => (DROITS_CUISINE as readonly string[]).includes(d));

/** Pages en consultation seule pour la personne : débuts d'adresse, « * » pour le code de gestion. */
export function pagesEnLecture(droits: string[], lecture: string[]): string[] {
  const CUISINE: Record<string, string[]> = {
    production: ["/commandes", "/production", "/conditionnement", ...(droits.includes("menus") && !lecture.includes("menus") ? [] : ["/admin/menus"])],
    livraisons: ["/livraisons", "/admin/tournees", "/admin/chauffeurs", "/admin/vehicules"], allotissement: ["/allotissement"], clients: ["/admin/etablissements"],
    referentiels: ["/admin/recettes", "/admin/produits", "/admin/fournisseurs", "/admin/convives"], fournisseurs: ["/commandes-fournisseurs"], haccp: ["/haccp"],
    menus: droits.includes("production") && !lecture.includes("production") ? [] : ["/admin/menus"],
  };
  const GESTION: Record<string, string[]> = { frais: ["compte"], prix_clients: ["clients"], pilotage: ["budget", "rapport", "reglages"] };
  const seuls = estLimite(droits) ? DROITS_GESTION.filter((d) => niveau(droits, `g:${d.cle}`) === "lire").map((d) => d.cle) : [];
  return [...lecture.flatMap((d) => CUISINE[d] ?? []), ...seuls.flatMap((c) => (GESTION[c] ?? [c]).map((p) => `/gestion/*/${p}`))];
}
