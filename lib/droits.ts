// Fonctions de l'organigramme et droits que l'administrateur peut cocher pour chaque compte.
// Fichier sans dépendance serveur : utilisé aussi par le formulaire (composant client).

export const DROITS_CUISINE = ["production", "livraisons", "allotissement", "clients", "referentiels", "fournisseurs", "haccp"] as const;
export type DroitCuisine = (typeof DROITS_CUISINE)[number];
export type Droit = "admin" | "direction" | "menus" | DroitCuisine;

export const DROITS: { cle: Droit; libelle: string; detail: string }[] = [
  { cle: "admin", libelle: "Administration complète", detail: "Accès à tout : paramètres, comptes, tous les codes de gestion" },
  { cle: "direction", libelle: "Direction de secteur", detail: "Crée et pilote les codes de gestion de son secteur, vise les envois" },
  { cle: "menus", libelle: "Menus de référence", detail: "Compose les menus de référence par type de convive, que les gestions et les autres comptes reprennent" },
  { cle: "production", libelle: "Production", detail: "Commandes reçues, consultation des menus, plans de production" },
  { cle: "livraisons", libelle: "Livraisons", detail: "Plan de livraison, assistant, tournées, chauffeurs, véhicules" },
  { cle: "allotissement", libelle: "Allotissement", detail: "Local et étagères, place des clients, vue 3D, contrôle des NC au chargement" },
  { cle: "clients", libelle: "Clients", detail: "Établissements clients et accès au site de commande" },
  { cle: "referentiels", libelle: "Fiches et référentiels", detail: "Fiches recettes, produits, fournisseurs, types de convives" },
  { cle: "fournisseurs", libelle: "Commandes fournisseurs", detail: "Besoins, bons de commande, envoi (e-mail, EDI), réception" },
  { cle: "haccp", libelle: "HACCP", detail: "Plan de maîtrise sanitaire de chaque site : cuisine centrale, restaurant, cuisine sur place" },
];

export const FONCTIONS: { cle: string; libelle: string; droits: Droit[] }[] = [
  { cle: "administrateur", libelle: "Administrateur", droits: ["admin"] },
  { cle: "directeur_secteur", libelle: "Directeur de secteur", droits: ["direction", "menus"] },
  { cle: "chef_secteur", libelle: "Chef de secteur", droits: ["direction"] },
  { cle: "directeur_cuisine", libelle: "Directeur de cuisine centrale", droits: [...DROITS_CUISINE] },
  { cle: "chef_cuisine", libelle: "Chef de cuisine", droits: ["production", "referentiels", "fournisseurs", "haccp"] },
  { cle: "chef_gerant", libelle: "Chef gérant", droits: ["production", "referentiels", "fournisseurs", "haccp"] },
  { cle: "dieteticienne", libelle: "Diététicienne", droits: ["menus", "referentiels"] },
  { cle: "charge_clientele", libelle: "Chargé de clientèle", droits: ["clients", "production"] },
];

export const libelleFonction = (cle: string | null | undefined) => FONCTIONS.find((f) => f.cle === cle)?.libelle ?? null;

/** Rôle technique déduit des droits cochés : administration > direction > cuisine. */
export function roleDesDroits(droits: string[]): "ADMIN" | "DIRECTEUR" | "CUISINE" {
  return droits.includes("admin") ? "ADMIN" : droits.includes("direction") ? "DIRECTEUR" : "CUISINE";
}
export const aDroitCuisine = (droits: string[]) => droits.some((d) => (DROITS_CUISINE as readonly string[]).includes(d));
