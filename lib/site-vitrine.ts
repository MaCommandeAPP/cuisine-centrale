// Textes du site du logiciel (page unique du domaine principal, voir components/SiteVitrine.tsx).

/** Nom du logiciel affiché sur le site : à changer ici seulement. */
export const NOM_LOGICIEL = "Cuisine centrale";

export const DESCRIPTION_SITE = "Le logiciel des cuisines centrales et de la restauration collective : commandes des établissements, production, allotissement, livraisons, HACCP et gestion des sites.";

/** Présentation publique de chaque module vendu (clés de MODULES_VENDABLES). */
export const PRESENTATION_MODULES: Record<string, string> = {
  cuisine: "Commandes reçues, menus, plan de production, conditionnement et livraisons.",
  allotissement: "La place de chaque client sur les étagères, en 3D, et le contrôle au chargement.",
  haccp: "Réceptions, températures, cuissons, plats témoins, nettoyage et traçabilité des lots.",
  menus: "Les menus de chaque site par type de convive, repris de vos menus de référence.",
  referentiels: "Fiches recettes, grammages, catalogue produits, fournisseurs et types de convives.",
  fournisseurs: "Bons de commande par e-mail ou EDI, réception et suivi des prix.",
  effectifs: "Les effectifs servis, saisis par type de convive et par service.",
  achats: "Factures fournisseurs, part EGalim, envois au siège et inventaire.",
  factures: "Facture mensuelle des repas, factures exceptionnelles et avoirs.",
  personnel: "Salariés, masse salariale et charges de chaque site.",
  ventes: "Les recettes encaissées, avec leur TVA.",
  frais: "Loyers, énergie, entretien et autres charges du site.",
  pilotage: "Budget, coût de revient du repas, rapport mensuel et bilan EGalim.",
};
