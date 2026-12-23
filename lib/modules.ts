// Modules ouverts par un code de gestion (cochés par l'administrateur à la création du code)
export const MODULE_CUISINE = { cle: "cuisine", libelle: "Cuisine centrale", detail: "commandes reçues, plan de production, menus, livraisons, tournées, chauffeurs et véhicules" };

export const MODULE_MENUS = { cle: "menus", libelle: "Menus", detail: "menus du site par type de convive, repris des menus de référence (administrateur, directeur de secteur, diététicienne)" } as const;

export const MODULES_GESTION = [
  { cle: "effectifs", libelle: "Effectifs", detail: "saisie des effectifs par type de convive" },
  { cle: "achats", libelle: "Achats et stocks", detail: "factures fournisseurs, envois au siège, inventaire" },
  { cle: "frais", libelle: "Frais généraux", detail: "compte du mois, factures hors denrées, provisions" },
  { cle: "personnel", libelle: "Personnel et paie", detail: "salariés, masse salariale, charges" },
  { cle: "ventes", libelle: "Ventes", detail: "recettes encaissées" },
  { cle: "factures", libelle: "Facturation", detail: "facture mensuelle des effectifs, factures exceptionnelles, MAD" },
  { cle: "devis", libelle: "Devis", detail: "devis de prestations repas, suivi des réponses, facture préparée depuis le devis accepté" },
  { cle: "pilotage", libelle: "Budget et rapport", detail: "budget, rapport mensuel, EGalim" },
  { cle: "allotissement", libelle: "Allotissement", detail: "avec la cuisine centrale : local et étagères, place de chaque client, vue 3D, contrôle des NC au chargement" },
  MODULE_MENUS,
  { cle: "referentiels", libelle: "Fiches et référentiels", detail: "fiches recettes, catalogue produits, fournisseurs, types de convives" },
  { cle: "fournisseurs", libelle: "Commandes fournisseurs", detail: "bons de commande, envoi par e-mail ou EDI, réception reliée aux achats et au HACCP" },
  { cle: "haccp", libelle: "HACCP", detail: "pour tout site : réception, températures, cuissons, plats témoins, nettoyage, traçabilité" },
] as const;

export type CleModule = (typeof MODULES_GESTION)[number]["cle"];
export const TOUS_MODULES: string[] = MODULES_GESTION.map((m) => m.cle);
export const aModule = (site: { modules: string[] }, cle: CleModule) => site.modules.includes(cle);
