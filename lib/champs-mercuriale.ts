// Colonnes reconnues à l'import d'une mercuriale (partagé avec le formulaire, sans dépendance serveur)
export const CHAMPS_IMPORT = [
  { cle: "nom", libelle: "Désignation du produit", mots: ["designation", "libelle", "produit", "article", "nom", "description", "intitule"] },
  { cle: "reference", libelle: "Référence / code article", mots: ["reference", "ref", "code article", "code produit", "code", "article fournisseur"] },
  { cle: "ean", libelle: "EAN / GTIN", mots: ["ean", "gtin", "code barre", "code-barre", "codebarre", "ean13"] },
  { cle: "prix", libelle: "Prix HT du conditionnement", mots: ["prix ht", "prix colis", "prix carton", "prix conditionnement", "prix", "tarif", "pu ht", "prix unitaire ht", "montant ht", "pv ht"] },
  { cle: "prixUnitaire", libelle: "Prix HT au kg / L / pièce", mots: ["prix au kg", "prix/kg", "prix kg", "prix au litre", "prix/l", "€/kg", "eur/kg", "prix a l unite", "prix kilo"] },
  { cle: "conditionnement", libelle: "Conditionnement (ex. carton 5 kg)", mots: ["conditionnement", "colisage", "cond", "format", "emballage", "contenant", "uvc"] },
  { cle: "qte", libelle: "Quantité par conditionnement", mots: ["quantite", "qte", "poids", "contenance", "poids net", "volume", "nb"] },
  { cle: "unite", libelle: "Unité (g, kg, L, pièce)", mots: ["unite", "u", "unite de mesure", "um"] },
  { cle: "fournisseur", libelle: "Fournisseur", mots: ["fournisseur", "fourn", "marque fournisseur", "vendeur"] },
  { cle: "famille", libelle: "Famille", mots: ["famille", "categorie", "rayon", "gamme"] },
  { cle: "tva", libelle: "Taux de TVA", mots: ["tva", "taux tva", "taux de tva"] },
  { cle: "origine", libelle: "Origine", mots: ["origine", "pays", "provenance"] },
] as const;
export type ChampImport = (typeof CHAMPS_IMPORT)[number]["cle"];
export type Correspondance = Partial<Record<ChampImport, number>>; // champ -> index de colonne

