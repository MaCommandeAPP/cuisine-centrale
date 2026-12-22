// Textes du site du logiciel (page unique du domaine principal, voir components/SiteVitrine.tsx).

export const DESCRIPTION_SITE = "Repasto, logiciel de gestion pour la restauration collective : commandes des clients, menus, fiches recettes, production, livraisons, HACCP, achats et facturation.";

export type Solution = {
  cle: "commandes" | "achats" | "production" | "livraisons" | "haccp" | "gestion";
  nom: string;
  titre: string;
  texte: string;
  points: string[];
  /** Modules vendus concernés (clés de MODULES_VENDABLES) : leurs noms sont affichés sous les points */
  modules: string[];
};

export const SOLUTIONS: Solution[] = [
  {
    cle: "commandes", nom: "Commandes & Menus", titre: "Recevez vos commandes sans ressaisie",
    texte: "Vos clients voient le menu et passent leur commande en ligne avant l'heure limite que vous avez fixée.",
    points: ["Quantités par plat, type de convive et texture", "Heure limite propre à chaque client", "Un menu par clientèle : scolaire, EHPAD, entreprise…", "Menus de la semaine à imprimer, avec les allergènes"],
    modules: ["menus"],
  },
  {
    cle: "production", nom: "Recettes & Production", titre: "Sortez votre plan de production",
    texte: "Les commandes du jour sont converties en portions, en matières premières et en bacs à préparer.",
    points: ["1 000 fiches recettes modèles à adapter", "Grammages par type de convive, coût matière par portion", "Conditionnement en bacs GN ou au poids", "Étiquettes avec lot, DLC, allergènes et n° d'agrément"],
    modules: ["cuisine", "referentiels"],
  },
  {
    cle: "livraisons", nom: "Allotissement & Livraisons", titre: "Chargez dans l'ordre, livrez à l'heure",
    texte: "Chaque client a son numéro d'allot. Le chauffeur retrouve ses caisses, sa tournée et ses adresses sur son téléphone.",
    points: ["Plan des étagères en 3D et contrôle au chargement", "Tournées selon les horaires de réception et les camions", "Températures et réserves relevées à la livraison", "Feuilles de route et bons de livraison"],
    modules: ["allotissement"],
  },
  {
    cle: "achats", nom: "Achats & Stocks", titre: "Commandez ce qu'il faut, au bon prix",
    texte: "Les besoins partent des menus commandés, moins le stock. Il reste à relire les bons de commande et à les envoyer.",
    points: ["Bons de commande par e-mail ou EDI", "Mercuriale importée depuis Excel ou CSV", "Réception avec contrôle des quantités et des prix", "Inventaire et suivi EGalim"],
    modules: ["fournisseurs", "achats"],
  },
  {
    cle: "haccp", nom: "HACCP & Traçabilité", titre: "Tenez votre PMS à jour",
    texte: "Les relevés se font au poste, pendant le service. Le jour d'un contrôle, vous imprimez le registre de la période.",
    points: ["Températures, cuissons, refroidissements", "Plats témoins et plan de nettoyage", "Non-conformités et actions correctives", "Du lot reçu au client livré, et inversement"],
    modules: ["haccp"],
  },
  {
    cle: "gestion", nom: "Gestion & Facturation", titre: "Sachez ce que coûte un repas",
    texte: "Chaque responsable saisit son site. Le siège contrôle les envois et suit les résultats de tous les sites.",
    points: ["Effectifs, frais généraux et personnel", "Coût de revient, budget et rapport mensuel", "Facture mensuelle calculée sur les effectifs", "Vue par site, par secteur ou consolidée"],
    modules: ["effectifs", "frais", "personnel", "ventes", "factures", "pilotage"],
  },
];

export const AVANTAGES: { titre: string; texte: string }[] = [
  { titre: "Finies les commandes au téléphone", texte: "Vos clients saisissent eux-mêmes leurs quantités. Vous voyez tout de suite qui n'a pas encore commandé." },
  { titre: "Des coûts matière à jour", texte: "Un prix change dans la mercuriale ? Le coût de vos recettes change aussi." },
  { titre: "Un registre HACCP prêt à sortir", texte: "Plus de classeur à compléter la veille d'une visite : les relevés sont déjà datés et rangés." },
  { titre: "Chacun son accès", texte: "Le chef voit sa production, le chauffeur sa tournée, le responsable son site. Rien de plus." },
];

export const METIERS: { nom: string; texte: string }[] = [
  { nom: "Restaurants scolaires et crèches", texte: "Grammages par âge, effectifs du jour, part de bio et de produits durables pour EGalim." },
  { nom: "EHPAD et santé", texte: "Textures normales, hachées ou mixées, régimes, service midi et soir, sept jours sur sept." },
  { nom: "Restaurants d'entreprise", texte: "Ventes, stocks, personnel et coût du repas suivis au mois et comparés au budget." },
];

export const QUESTIONS: { question: string; reponse: string }[] = [
  { question: "Faut-il avoir une cuisine centrale pour utiliser Repasto ?", reponse: "Non. Un restaurant qui cuisine sur place peut prendre uniquement la gestion, les achats ou l'HACCP. Les modules de cuisine centrale s'ajoutent si vous livrez des clients." },
  { question: "Doit-on prendre tous les modules ?", reponse: "Non, vous choisissez. Les modules que vous n'avez pas pris n'apparaissent pas dans les menus de vos équipes, et vous pouvez en ajouter plus tard." },
  { question: "Mes clients devront-ils créer un compte ?", reponse: "Non. Vous autorisez leur adresse e-mail et ils reçoivent un lien pour ouvrir leur page de commande. Ils n'ont pas de mot de passe à retenir." },
  { question: "Peut-on reprendre nos produits et nos tarifs ?", reponse: "Oui, par import du fichier Excel ou CSV de votre fournisseur. Vous contrôlez chaque ligne avant de valider." },
  { question: "Y a-t-il quelque chose à installer ?", reponse: "Non, Repasto s'ouvre dans le navigateur, sur ordinateur, tablette ou téléphone. Le chauffeur peut l'ajouter à l'écran d'accueil de son téléphone." },
  { question: "Nos données sont-elles mélangées avec celles d'autres sociétés ?", reponse: "Non. Chaque société a sa propre base de données et sa propre adresse de connexion." },
];
