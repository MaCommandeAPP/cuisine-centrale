// Les 14 allergènes à déclaration obligatoire (règlement INCO 1169/2011)
export const ALLERGENES = [
  "Gluten", "Crustacés", "Œufs", "Poissons", "Arachides", "Soja", "Lait",
  "Fruits à coque", "Céleri", "Moutarde", "Sésame", "Sulfites", "Lupin", "Mollusques",
];
export const COMPOSANTES = ["Entrée", "Plat", "Garniture", "Fromage / laitage", "Dessert", "Goûter", "Pain"];
export const REGIMES = ["Sans porc", "Végétarien", "Sans gluten", "Sans lactose", "Hypocalorique"];
/** Options de régime d'un menu : un plat de remplacement pour les convives concernés. */
export const OPTIONS_MENU = ["Sans porc", "Sans viande", "Sans gluten", "Sans lactose"];
/** Le plat convient-il à cette option ? (Sans viande : fiche végétarienne) */
export const convientOption = (regimes: string[], option: string) => regimes.includes(option === "Sans viande" ? "Végétarien" : option) || (option === "Sans porc" && regimes.includes("Végétarien"));
export const TEXTURES = ["Normale", "Hachée", "Mixée"];
export const TYPES_ETABLISSEMENT = ["École", "Collège", "Crèche", "EHPAD", "Hôpital / clinique", "Entreprise", "Centre de loisirs", "Particulier", "Autre"];
export const LABELS = ["Bio", "Label rouge", "AOP / AOC", "IGP", "HVE", "Local"];
export const UNITES = ["g", "ml", "pièce"];
export const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export const REPAS = ["MIDI", "SOIR"] as const;
export const LIBELLE_REPAS: Record<string, string> = { MIDI: "Midi", SOIR: "Soir" };
export const LIBELLE_STATUT: Record<string, string> = {
  BROUILLON: "Brouillon", ENVOYEE: "Envoyée", VERROUILLEE: "Verrouillée", EN_PRODUCTION: "En production",
  PREPAREE: "Préparée", EN_LIVRAISON: "En livraison", LIVREE: "Livrée", FACTUREE: "Facturée",
};
/** Prestations autres que le menu : colonnes déjà affichées dans les commandes reçues, saisie à venir. */
export const PRESTATIONS_A_VENIR = ["Épicerie", "Stock de secours", "Pique-nique"];
