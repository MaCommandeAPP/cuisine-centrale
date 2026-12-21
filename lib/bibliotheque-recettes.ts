// Bibliothèque de fiches recettes modèles (1 000 fiches) pour la restauration collective en liaison froide.
// Grammages bruts d'une portion adulte, en g (ml pour les liquides). Ce sont des modèles à relire par le chef
// et la diététicienne : ils donnent une base, pas des fiches validées (GEMRCN, allergènes réels des produits achetés).
import { PRODUITS_BIBLIO } from "./bibliotheque-produits";

export type FicheModele = {
  nom: string; composante: string; ingredients: [string, number][];
  etapes: string[]; cuisson: string; dlcJours: number; textures: string[];
};

const PRODUITS = new Map(PRODUITS_BIBLIO.map((p) => [p.nom, p]));
const F = (nom: string, composante: string, ingredients: [string, number][], etapes: string[], cuisson: string, dlcJours = 3, textures = ["Normale"]): FicheModele =>
  ({ nom, composante, ingredients: ingredients.filter(([, g]) => g > 0), etapes, cuisson, dlcJours, textures });

const LIAISON = "Refroidir en cellule de +63 °C à +10 °C en moins de 2 heures, filmer, étiqueter et stocker entre 0 et +3 °C.";
const RECHAUFFE = "Remise en température sur site à +63 °C à cœur en moins d'une heure.";
const CRU = "Conserver entre 0 et +3 °C jusqu'au service.";

// ---------- Plats : protéine × préparation ----------
type Genre = "viande" | "porc" | "volaille" | "poisson";
const PROTEINES: { label: string; produit: string; g: number; genre: Genre; cuisson: string }[] = [
  { label: "Sauté de bœuf", produit: "Bœuf à braiser", g: 110, genre: "viande", cuisson: "Saisir puis mijoter 1 h 30 à couvert, four mixte 150 °C." },
  { label: "Boulettes de bœuf", produit: "Boulettes de bœuf", g: 120, genre: "viande", cuisson: "Rôtir 12 min au four à 200 °C, puis mijoter 20 min dans la sauce." },
  { label: "Sauté de veau", produit: "Veau épaule", g: 110, genre: "viande", cuisson: "Saisir puis mijoter 1 h 15 à couvert." },
  { label: "Sauté d'agneau", produit: "Agneau épaule", g: 110, genre: "viande", cuisson: "Saisir puis mijoter 1 h 30 à couvert." },
  { label: "Sauté de porc", produit: "Échine de porc", g: 110, genre: "porc", cuisson: "Saisir puis mijoter 1 h à couvert." },
  { label: "Émincé de poulet", produit: "Filet de poulet", g: 110, genre: "volaille", cuisson: "Saisir 5 min puis mijoter 20 min ; 75 °C à cœur." },
  { label: "Cuisse de poulet", produit: "Cuisse de poulet", g: 180, genre: "volaille", cuisson: "Rôtir 45 min au four à 180 °C ; 75 °C à cœur." },
  { label: "Sauté de dinde", produit: "Sauté de dinde", g: 110, genre: "volaille", cuisson: "Saisir puis mijoter 40 min." },
  { label: "Escalope de dinde", produit: "Escalope de dinde", g: 110, genre: "volaille", cuisson: "Cuire 12 min au four mixte à 180 °C ; 75 °C à cœur." },
  { label: "Filet de colin", produit: "Filet de colin", g: 120, genre: "poisson", cuisson: "Cuire 12 min au four vapeur à 100 °C ; 63 °C à cœur." },
  { label: "Filet de merlu", produit: "Filet de merlu", g: 120, genre: "poisson", cuisson: "Cuire 12 min au four vapeur à 100 °C." },
  { label: "Dos de cabillaud", produit: "Dos de cabillaud", g: 120, genre: "poisson", cuisson: "Cuire 14 min au four mixte à 160 °C." },
  { label: "Pavé de saumon", produit: "Pavé de saumon", g: 110, genre: "poisson", cuisson: "Cuire 12 min au four mixte à 160 °C." },
  { label: "Filet de hoki", produit: "Filet de hoki", g: 120, genre: "poisson", cuisson: "Cuire 12 min au four vapeur." },
  { label: "Filet de lieu", produit: "Filet de lieu", g: 120, genre: "poisson", cuisson: "Cuire 12 min au four vapeur." },
];
const TOUS: Genre[] = ["viande", "porc", "volaille", "poisson"];
const TERRE: Genre[] = ["viande", "porc", "volaille"];
const PREPARATIONS: { suffixe: string; pour: Genre[]; extras: [string, number][]; etape: string }[] = [
  { suffixe: "à la provençale", pour: TOUS, extras: [["Tomates concassées", 60], ["Oignons", 15], ["Ail", 2], ["Herbes de Provence", 0.5], ["Huile d'olive", 5]], etape: "Faire revenir oignons et ail, ajouter tomates et herbes, réduire 15 min." },
  { suffixe: "au curry", pour: TOUS, extras: [["Lait de coco", 40], ["Oignons", 15], ["Curry", 1], ["Huile de colza", 5]], etape: "Suer les oignons avec le curry, mouiller au lait de coco." },
  { suffixe: "à la crème", pour: TOUS, extras: [["Crème fraîche", 30], ["Oignons", 10], ["Farine de blé", 4]], etape: "Singer à la farine, crémer et réduire jusqu'à nappe." },
  { suffixe: "aux champignons", pour: TOUS, extras: [["Champignons de Paris", 40], ["Crème fraîche", 20], ["Oignons", 10]], etape: "Sauter les champignons émincés, ajouter la crème." },
  { suffixe: "à la moutarde", pour: TERRE, extras: [["Moutarde", 8], ["Crème fraîche", 25], ["Échalotes", 8]], etape: "Suer les échalotes, crémer, lier à la moutarde hors du feu." },
  { suffixe: "basquaise", pour: TOUS, extras: [["Poivrons", 40], ["Tomates concassées", 40], ["Oignons", 15], ["Paprika", 0.5], ["Huile d'olive", 5]], etape: "Compoter poivrons et oignons, ajouter tomates et paprika." },
  { suffixe: "au jus", pour: TERRE, extras: [["Fond brun", 5], ["Oignons", 10], ["Carottes", 15]], etape: "Déglacer, mouiller au fond brun, réduire et passer le jus." },
  { suffixe: "sauce tomate", pour: TOUS, extras: [["Tomates concassées", 60], ["Oignons", 10], ["Ail", 2], ["Concentré de tomate", 3]], etape: "Préparer la sauce tomate, cuire 20 min." },
  { suffixe: "au citron", pour: ["volaille", "poisson"], extras: [["Citrons", 10], ["Crème fraîche", 20], ["Bouillon de volaille", 3]], etape: "Monter la sauce au jus et zeste de citron, crémer." },
  { suffixe: "à l'estragon", pour: ["volaille", "viande"], extras: [["Estragon", 1], ["Crème fraîche", 25], ["Échalotes", 8]], etape: "Infuser l'estragon dans la crème, ajouter en fin de cuisson." },
  { suffixe: "façon tajine", pour: ["viande", "volaille"], extras: [["Carottes", 30], ["Oignons", 20], ["Raisins secs", 8], ["Ras el hanout", 1]], etape: "Mijoter avec carottes, oignons, épices et raisins." },
  { suffixe: "aux olives", pour: ["viande", "volaille", "porc"], extras: [["Olives vertes dénoyautées", 10], ["Tomates concassées", 40], ["Oignons", 10]], etape: "Ajouter les olives blanchies 10 min avant la fin." },
  { suffixe: "au paprika", pour: TERRE, extras: [["Paprika", 1], ["Crème fraîche", 20], ["Oignons", 15]], etape: "Suer oignons et paprika, crémer." },
  { suffixe: "à la normande", pour: ["volaille", "porc", "poisson"], extras: [["Crème fraîche", 30], ["Champignons de Paris", 20], ["Pommes", 20]], etape: "Ajouter pommes et champignons sautés, crémer." },
  { suffixe: "au beurre blanc", pour: ["poisson"], extras: [["Beurre doux", 12], ["Échalotes", 8], ["Fumet de poisson", 3], ["Crème liquide", 15]], etape: "Réduire échalotes et fumet, monter au beurre." },
  { suffixe: "sauce dieppoise", pour: ["poisson"], extras: [["Crème fraîche", 25], ["Crevettes décortiquées", 15], ["Champignons de Paris", 15], ["Fumet de poisson", 3]], etape: "Velouté de fumet crémé, garnir de crevettes et champignons." },
  { suffixe: "pané", pour: ["poisson"], extras: [["Farine de blé", 8], ["Œuf entier liquide", 10], ["Chapelure", 12], ["Huile de colza", 5]], etape: "Paner à l'anglaise (farine, œuf, chapelure), huiler." },
  { suffixe: "en blanquette", pour: ["viande", "volaille", "poisson"], extras: [["Carottes", 25], ["Champignons de Paris", 20], ["Crème fraîche", 20], ["Farine de blé", 6], ["Bouillon de volaille", 3]], etape: "Cuire au bouillon, lier en velouté, crémer." },
  { suffixe: "aux petits légumes", pour: TOUS, extras: [["Carottes", 20], ["Courgettes", 20], ["Petits pois", 15]], etape: "Ajouter les légumes taillés en brunoise en fin de cuisson." },
  { suffixe: "aigre-douce", pour: ["volaille", "porc"], extras: [["Ananas", 30], ["Poivrons", 25], ["Sauce soja", 5], ["Sucre en poudre", 3]], etape: "Sauter poivrons et ananas, lier à la sauce aigre-douce." },
  { suffixe: "au miel et romarin", pour: ["volaille", "porc", "viande"], extras: [["Miel", 6], ["Romarin", 0.3]], etape: "Laquer au miel et romarin en fin de cuisson." },
  { suffixe: "sauce forestière", pour: TERRE, extras: [["Champignons de Paris", 30], ["Fond brun", 5], ["Crème fraîche", 15]], etape: "Sauce brune aux champignons, crémer légèrement." },
  { suffixe: "à l'orientale", pour: TOUS, extras: [["Ras el hanout", 1], ["Tomates concassées", 40], ["Oignons", 15], ["Pois chiches", 15]], etape: "Mijoter avec épices, tomates et pois chiches réhydratés." },
  { suffixe: "au lait de coco et citron vert", pour: ["volaille", "poisson"], extras: [["Lait de coco", 40], ["Citrons verts", 5], ["Coriandre", 1]], etape: "Mijoter au lait de coco, finir au citron vert et coriandre." },
];

// ---------- Plats complets et végétariens ----------
const PLATS_COMPLETS: FicheModele[] = [
  F("Lasagnes à la bolognaise", "Plat", [["Lasagnes (feuilles)", 60], ["Bœuf haché 15 %", 80], ["Tomates concassées", 80], ["Oignons", 15], ["Lait demi-écrémé", 60], ["Farine de blé", 6], ["Beurre doux", 6], ["Emmental râpé", 15]], ["Préparer bolognaise et béchamel.", "Monter en couches dans les bacs, gratiner."], "Four 180 °C 35 min."),
  F("Lasagnes aux légumes", "Plat", [["Lasagnes (feuilles)", 60], ["Courgettes", 50], ["Aubergines", 40], ["Tomates concassées", 80], ["Lait demi-écrémé", 60], ["Farine de blé", 6], ["Emmental râpé", 15]], ["Compoter les légumes, préparer la béchamel.", "Monter en couches, gratiner."], "Four 180 °C 35 min."),
  F("Lasagnes au saumon et épinards", "Plat", [["Lasagnes (feuilles)", 60], ["Pavé de saumon", 60], ["Épinards hachés", 60], ["Lait demi-écrémé", 60], ["Farine de blé", 6], ["Emmental râpé", 15]], ["Effeuiller le saumon, monter en couches avec épinards et béchamel."], "Four 180 °C 35 min."),
  F("Hachis parmentier", "Plat", [["Bœuf haché 15 %", 90], ["Pommes de terre", 180], ["Lait demi-écrémé", 40], ["Oignons", 15], ["Emmental râpé", 10], ["Beurre doux", 5]], ["Cuire la viande aux oignons.", "Couvrir de purée, gratiner."], "Four 180 °C 30 min."),
  F("Parmentier de poisson", "Plat", [["Filet de colin", 90], ["Pommes de terre", 180], ["Lait demi-écrémé", 40], ["Emmental râpé", 10]], ["Effeuiller le poisson poché, couvrir de purée, gratiner."], "Four 180 °C 30 min."),
  F("Parmentier de lentilles", "Plat", [["Lentilles vertes", 50], ["Carottes", 30], ["Pommes de terre", 180], ["Lait demi-écrémé", 40], ["Emmental râpé", 10]], ["Cuire les lentilles aux carottes, couvrir de purée."], "Four 180 °C 30 min."),
  F("Brandade de morue (cabillaud)", "Plat", [["Dos de cabillaud", 90], ["Pommes de terre", 160], ["Lait demi-écrémé", 40], ["Huile d'olive", 8], ["Ail", 2]], ["Pocher le poisson, écraser avec les pommes de terre et l'huile."], "Four 180 °C 25 min."),
  F("Gratin de pâtes au jambon", "Plat", [["Macaronis", 70], ["Jambon blanc", 50], ["Lait demi-écrémé", 70], ["Farine de blé", 6], ["Emmental râpé", 20]], ["Cuire les pâtes, mélanger au jambon et à la béchamel, gratiner."], "Four 180 °C 25 min."),
  F("Gratin de pâtes à la dinde", "Plat", [["Macaronis", 70], ["Jambon de dinde", 50], ["Lait demi-écrémé", 70], ["Farine de blé", 6], ["Emmental râpé", 20]], ["Cuire les pâtes, mélanger à la béchamel, gratiner."], "Four 180 °C 25 min."),
  F("Gratin de pâtes aux légumes", "Plat", [["Macaronis", 70], ["Brocolis", 50], ["Carottes", 30], ["Lait demi-écrémé", 70], ["Emmental râpé", 20]], ["Cuire pâtes et légumes, napper de béchamel, gratiner."], "Four 180 °C 25 min."),
  F("Gratin de poisson aux poireaux", "Plat", [["Filet de colin", 100], ["Poireaux", 80], ["Crème fraîche", 25], ["Emmental râpé", 10]], ["Fondre les poireaux, déposer le poisson, napper, gratiner."], "Four 180 °C 25 min."),
  F("Gratin de chou-fleur au jambon", "Plat", [["Chou-fleur", 150], ["Jambon blanc", 50], ["Lait demi-écrémé", 60], ["Farine de blé", 6], ["Emmental râpé", 15]], ["Blanchir le chou-fleur, napper de béchamel, gratiner."], "Four 180 °C 25 min."),
  F("Tartiflette", "Plat", [["Pommes de terre", 200], ["Lardons", 40], ["Oignons", 20], ["Reblochon", 40], ["Crème fraîche", 20]], ["Sauter pommes de terre, lardons et oignons, couvrir de reblochon."], "Four 180 °C 30 min."),
  F("Tartiflette à la dinde", "Plat", [["Pommes de terre", 200], ["Jambon de dinde", 40], ["Oignons", 20], ["Reblochon", 40], ["Crème fraîche", 20]], ["Comme la tartiflette, avec de la dinde."], "Four 180 °C 30 min."),
  F("Chili con carne", "Plat", [["Bœuf haché 15 %", 80], ["Haricots rouges", 40], ["Tomates concassées", 60], ["Oignons", 15], ["Poivrons", 20], ["Cumin", 0.5], ["Paprika", 0.5]], ["Revenir la viande, ajouter légumes, haricots et épices, mijoter 45 min."], "Mijoter 45 min."),
  F("Chili sin carne", "Plat", [["Haricots rouges", 60], ["Lentilles corail", 20], ["Tomates concassées", 70], ["Poivrons", 30], ["Maïs doux", 20], ["Cumin", 0.5]], ["Mijoter légumineuses, tomates et épices 40 min."], "Mijoter 40 min."),
  F("Curry de pois chiches", "Plat", [["Pois chiches", 60], ["Lait de coco", 50], ["Épinards hachés", 40], ["Oignons", 15], ["Curry", 1.5]], ["Mijoter les pois chiches cuits avec le curry et le lait de coco."], "Mijoter 25 min."),
  F("Dahl de lentilles corail", "Plat", [["Lentilles corail", 70], ["Lait de coco", 40], ["Tomates concassées", 40], ["Oignons", 15], ["Curry", 1]], ["Cuire les lentilles avec épices, tomates et lait de coco."], "Mijoter 25 min."),
  F("Couscous au poulet", "Plat", [["Cuisse de poulet", 160], ["Légumes pour couscous", 120], ["Pois chiches", 20], ["Ras el hanout", 1], ["Concentré de tomate", 3]], ["Cuire la viande dans le bouillon épicé avec les légumes."], "Mijoter 1 h."),
  F("Couscous merguez (volaille)", "Plat", [["Merguez de volaille", 100], ["Légumes pour couscous", 120], ["Pois chiches", 20], ["Ras el hanout", 1]], ["Griller les merguez, cuire les légumes au bouillon épicé."], "Four 200 °C 15 min."),
  F("Couscous à l'agneau", "Plat", [["Agneau épaule", 110], ["Légumes pour couscous", 120], ["Pois chiches", 20], ["Ras el hanout", 1]], ["Mijoter l'agneau avec les légumes et épices."], "Mijoter 1 h 30."),
  F("Couscous aux légumes", "Plat", [["Légumes pour couscous", 160], ["Pois chiches", 50], ["Ras el hanout", 1], ["Concentré de tomate", 3]], ["Cuire légumes et pois chiches au bouillon épicé."], "Mijoter 40 min."),
  F("Paëlla au poulet et fruits de mer", "Plat", [["Riz long", 70], ["Filet de poulet", 60], ["Crevettes décortiquées", 30], ["Poivrons", 20], ["Petits pois", 20], ["Safran (curcuma)", 0.5]], ["Nacrer le riz, mouiller au bouillon safrané, ajouter les garnitures."], "Four 180 °C 30 min."),
  F("Paëlla végétarienne", "Plat", [["Riz long", 70], ["Poivrons", 30], ["Petits pois", 30], ["Haricots verts", 30], ["Safran (curcuma)", 0.5]], ["Nacrer le riz, cuire avec les légumes au bouillon safrané."], "Four 180 °C 30 min."),
  F("Spaghetti bolognaise", "Plat", [["Spaghetti", 80], ["Bœuf haché 15 %", 70], ["Tomates concassées", 70], ["Oignons", 15], ["Carottes", 15], ["Emmental râpé", 10]], ["Mijoter la bolognaise 1 h, cuire les pâtes al dente."], "Mijoter 1 h."),
  F("Pâtes carbonara (dinde)", "Plat", [["Spaghetti", 80], ["Jambon de dinde", 40], ["Crème fraîche", 40], ["Œuf entier liquide", 15], ["Parmesan râpé", 8]], ["Lier pâtes et dinde avec la crème et l'œuf hors du feu."], "Cuisson des pâtes 10 min."),
  F("Pâtes au saumon", "Plat", [["Penne", 80], ["Pavé de saumon", 60], ["Crème fraîche", 35], ["Citrons", 3]], ["Effeuiller le saumon dans la crème citronnée, mélanger aux pâtes."], "Cuisson 15 min."),
  F("Pâtes au thon et tomate", "Plat", [["Penne", 80], ["Thon au naturel", 50], ["Tomates concassées", 70], ["Oignons", 10]], ["Sauce tomate au thon, mélanger aux pâtes."], "Cuisson 15 min."),
  F("Pâtes au pesto et légumes", "Plat", [["Farfalle", 80], ["Pesto au basilic", 15], ["Courgettes", 50], ["Tomates", 40], ["Parmesan râpé", 8]], ["Sauter les légumes, lier au pesto."], "Cuisson 15 min."),
  F("Risotto aux champignons", "Plat", [["Riz rond", 70], ["Champignons de Paris", 60], ["Parmesan râpé", 10], ["Crème fraîche", 15], ["Oignons", 10]], ["Nacrer, mouiller au bouillon par petites quantités, crémer."], "Cuisson 20 min."),
  F("Risotto au poulet", "Plat", [["Riz rond", 70], ["Filet de poulet", 70], ["Parmesan râpé", 10], ["Oignons", 10]], ["Risotto crémeux, ajouter le poulet sauté."], "Cuisson 20 min."),
  F("Risotto aux légumes du soleil", "Plat", [["Riz rond", 70], ["Courgettes", 40], ["Poivrons", 30], ["Tomates", 30], ["Parmesan râpé", 10]], ["Risotto avec légumes sautés."], "Cuisson 20 min."),
  F("Risotto au saumon", "Plat", [["Riz rond", 70], ["Pavé de saumon", 60], ["Crème fraîche", 15], ["Ciboulette", 1]], ["Risotto crémé, saumon effeuillé, ciboulette."], "Cuisson 20 min."),
  F("Omelette nature", "Plat", [["Œuf entier liquide", 120], ["Lait demi-écrémé", 10], ["Beurre doux", 4]], ["Battre, cuire en plaque au four."], "Four 180 °C 20 min ; 63 °C à cœur."),
  F("Omelette au fromage", "Plat", [["Œuf entier liquide", 110], ["Emmental râpé", 20], ["Lait demi-écrémé", 10]], ["Battre avec le fromage, cuire en plaque."], "Four 180 °C 20 min."),
  F("Omelette aux fines herbes", "Plat", [["Œuf entier liquide", 120], ["Persil", 2], ["Ciboulette", 1]], ["Battre avec les herbes, cuire en plaque."], "Four 180 °C 20 min."),
  F("Omelette aux pommes de terre", "Plat", [["Œuf entier liquide", 100], ["Pommes de terre", 80], ["Oignons", 10]], ["Sauter les pommes de terre, couvrir d'œufs battus."], "Four 180 °C 25 min."),
  F("Omelette aux champignons", "Plat", [["Œuf entier liquide", 110], ["Champignons de Paris", 40]], ["Sauter les champignons, couvrir d'œufs battus."], "Four 180 °C 20 min."),
  F("Œufs durs sauce Mornay", "Plat", [["Œufs frais", 2], ["Lait demi-écrémé", 70], ["Farine de blé", 6], ["Emmental râpé", 15]], ["Écaler les œufs durs, napper de Mornay, gratiner."], "Four 180 °C 15 min."),
  F("Quiche lorraine", "Plat", [["Pâte brisée", 60], ["Lardons", 30], ["Œuf entier liquide", 50], ["Crème liquide", 50], ["Emmental râpé", 15]], ["Foncer, garnir, couler l'appareil."], "Four 180 °C 35 min."),
  F("Quiche au thon", "Plat", [["Pâte brisée", 60], ["Thon au naturel", 40], ["Œuf entier liquide", 50], ["Crème liquide", 50], ["Tomates", 30]], ["Foncer, garnir, couler l'appareil."], "Four 180 °C 35 min."),
  F("Quiche aux poireaux", "Plat", [["Pâte brisée", 60], ["Poireaux", 70], ["Œuf entier liquide", 50], ["Crème liquide", 50], ["Emmental râpé", 15]], ["Fondre les poireaux, garnir, couler l'appareil."], "Four 180 °C 35 min."),
  F("Quiche aux légumes", "Plat", [["Pâte brisée", 60], ["Courgettes", 40], ["Poivrons", 30], ["Œuf entier liquide", 50], ["Crème liquide", 50]], ["Garnir de légumes sautés, couler l'appareil."], "Four 180 °C 35 min."),
  F("Quiche au saumon et brocolis", "Plat", [["Pâte brisée", 60], ["Pavé de saumon", 40], ["Brocolis", 40], ["Œuf entier liquide", 50], ["Crème liquide", 50]], ["Garnir, couler l'appareil."], "Four 180 °C 35 min."),
  F("Quiche au fromage", "Plat", [["Pâte brisée", 60], ["Emmental râpé", 30], ["Œuf entier liquide", 55], ["Crème liquide", 55]], ["Foncer, couler l'appareil au fromage."], "Four 180 °C 35 min."),
  F("Tarte à la tomate et mozzarella", "Plat", [["Pâte brisée", 60], ["Tomates", 80], ["Mozzarella", 30], ["Moutarde", 5], ["Basilic", 1]], ["Moutarder le fond, garnir de tomates et mozzarella."], "Four 200 °C 30 min."),
  F("Tarte au chèvre et épinards", "Plat", [["Pâte brisée", 60], ["Épinards hachés", 60], ["Bûche de chèvre", 30], ["Œuf entier liquide", 40], ["Crème liquide", 40]], ["Garnir, couler l'appareil."], "Four 180 °C 35 min."),
  F("Pizza margherita", "Plat", [["Pâte à pizza", 90], ["Tomates concassées", 50], ["Mozzarella", 40], ["Herbes de Provence", 0.3]], ["Étaler, garnir, cuire."], "Four 230 °C 12 min."),
  F("Pizza au jambon", "Plat", [["Pâte à pizza", 90], ["Tomates concassées", 50], ["Mozzarella", 35], ["Jambon blanc", 30], ["Champignons de Paris", 20]], ["Étaler, garnir, cuire."], "Four 230 °C 12 min."),
  F("Pizza au thon", "Plat", [["Pâte à pizza", 90], ["Tomates concassées", 50], ["Mozzarella", 35], ["Thon au naturel", 30], ["Olives noires dénoyautées", 5]], ["Étaler, garnir, cuire."], "Four 230 °C 12 min."),
  F("Pizza aux légumes grillés", "Plat", [["Pâte à pizza", 90], ["Tomates concassées", 50], ["Mozzarella", 35], ["Courgettes", 30], ["Poivrons", 25]], ["Étaler, garnir, cuire."], "Four 230 °C 12 min."),
  F("Pizza quatre fromages", "Plat", [["Pâte à pizza", 90], ["Tomates concassées", 40], ["Mozzarella", 25], ["Emmental râpé", 10], ["Bleu d'Auvergne", 8], ["Bûche de chèvre", 8]], ["Étaler, garnir, cuire."], "Four 230 °C 12 min."),
  F("Croque-monsieur", "Plat", [["Pain de mie", 60], ["Jambon blanc", 30], ["Emmental râpé", 20], ["Lait demi-écrémé", 30], ["Farine de blé", 3]], ["Monter les croques avec béchamel, jambon et fromage."], "Four 200 °C 12 min."),
  F("Croque-monsieur à la dinde", "Plat", [["Pain de mie", 60], ["Jambon de dinde", 30], ["Emmental râpé", 20], ["Lait demi-écrémé", 30]], ["Monter les croques, gratiner."], "Four 200 °C 12 min."),
  F("Croque végétarien", "Plat", [["Pain de mie", 60], ["Tomates", 30], ["Emmental râpé", 25], ["Lait demi-écrémé", 30]], ["Monter les croques à la tomate, gratiner."], "Four 200 °C 12 min."),
  F("Galette végétale sauce tomate", "Plat", [["Galettes végétales (soja)", 100], ["Tomates concassées", 50], ["Oignons", 10]], ["Rôtir les galettes, napper de sauce tomate."], "Four 200 °C 12 min."),
  F("Boulettes végétales au curry", "Plat", [["Boulettes végétales", 110], ["Lait de coco", 40], ["Curry", 1]], ["Rôtir les boulettes, napper de sauce curry coco."], "Four 200 °C 12 min."),
  F("Boulettes végétales sauce tomate", "Plat", [["Boulettes végétales", 110], ["Tomates concassées", 60], ["Herbes de Provence", 0.3]], ["Rôtir les boulettes, mijoter dans la sauce."], "Four 200 °C 12 min."),
  F("Tofu sauté aux légumes", "Plat", [["Tofu", 100], ["Poêlée de légumes", 80], ["Sauce soja", 6]], ["Sauter le tofu en dés, ajouter légumes et soja."], "Sauteuse 10 min."),
  F("Tofu au curry et lait de coco", "Plat", [["Tofu", 100], ["Lait de coco", 40], ["Curry", 1], ["Oignons", 10]], ["Mijoter le tofu dans la sauce curry coco."], "Mijoter 15 min."),
  F("Wrap au poulet", "Plat", [["Tortillas de blé", 60], ["Filet de poulet", 70], ["Salade verte", 15], ["Tomates", 25], ["Fromage blanc 20 %", 15]], ["Garnir et rouler les tortillas, couper en deux."], "Poulet rôti 15 min, servi froid.", 2),
  F("Wrap végétarien", "Plat", [["Tortillas de blé", 60], ["Haricots rouges", 40], ["Maïs doux", 20], ["Salade verte", 15], ["Emmental râpé", 15]], ["Garnir et rouler les tortillas."], "Servi froid.", 2),
  F("Rôti de porc au jus", "Plat", [["Longe de porc", 100], ["Fond brun", 5], ["Oignons", 10]], ["Rôtir, trancher à froid, napper de jus."], "Four 160 °C 1 h ; 70 °C à cœur."),
  F("Rôti de porc à la moutarde", "Plat", [["Longe de porc", 100], ["Moutarde", 8], ["Crème fraîche", 20]], ["Rôtir, trancher, napper de sauce moutarde."], "Four 160 °C 1 h."),
  F("Saucisse de Toulouse aux lentilles", "Plat", [["Saucisse de Toulouse", 100], ["Lentilles vertes", 60], ["Carottes", 30], ["Oignons", 10]], ["Rôtir les saucisses, cuire les lentilles aux carottes."], "Four 200 °C 20 min."),
  F("Petit salé aux lentilles", "Plat", [["Échine de porc", 100], ["Lentilles vertes", 60], ["Carottes", 30], ["Oignons", 10]], ["Pocher le porc, cuire avec les lentilles."], "Mijoter 1 h 30."),
  F("Steak haché sauce au poivre", "Plat", [["Bœuf haché 15 %", 100], ["Crème fraîche", 20], ["Poivre moulu", 0.3], ["Fond brun", 3]], ["Saisir les steaks, napper de sauce au poivre."], "Four 200 °C 10 min ; 70 °C à cœur."),
  F("Bœuf bourguignon (sans alcool)", "Plat", [["Bœuf à braiser", 120], ["Carottes", 30], ["Champignons de Paris", 25], ["Lardons", 15], ["Fond brun", 6]], ["Saisir, mijoter longuement avec garnitures."], "Mijoter 2 h."),
  F("Pot-au-feu", "Plat", [["Bœuf à braiser", 120], ["Carottes", 50], ["Poireaux", 40], ["Navets", 40], ["Pommes de terre", 80]], ["Pocher la viande, ajouter les légumes."], "Mijoter 3 h."),
  F("Navarin d'agneau", "Plat", [["Agneau épaule", 110], ["Carottes", 30], ["Navets", 30], ["Petits pois", 20], ["Fond brun", 5]], ["Saisir, mijoter avec les légumes."], "Mijoter 1 h 30."),
  F("Poulet rôti", "Plat", [["Cuisse de poulet", 200], ["Herbes de Provence", 0.3], ["Huile de colza", 3]], ["Assaisonner, rôtir."], "Four 180 °C 45 min ; 75 °C à cœur."),
  F("Poulet basquaise et riz", "Plat", [["Cuisse de poulet", 170], ["Poivrons", 40], ["Tomates concassées", 40], ["Riz long", 60]], ["Mijoter le poulet à la basquaise, servir avec le riz."], "Mijoter 45 min."),
  F("Escalope de dinde panée", "Plat", [["Escalope de dinde", 110], ["Farine de blé", 8], ["Œuf entier liquide", 10], ["Chapelure", 12], ["Huile de colza", 5]], ["Paner à l'anglaise, huiler."], "Four 200 °C 15 min ; 75 °C à cœur."),
  F("Filet de poulet pané", "Plat", [["Filet de poulet", 110], ["Farine de blé", 8], ["Œuf entier liquide", 10], ["Chapelure", 12], ["Huile de colza", 5]], ["Paner à l'anglaise, huiler."], "Four 200 °C 15 min ; 75 °C à cœur."),
  F("Nuggets de poulet maison", "Plat", [["Filet de poulet", 100], ["Chapelure", 15], ["Œuf entier liquide", 10], ["Farine de blé", 8]], ["Tailler, paner, cuire."], "Four 200 °C 15 min."),
  F("Cordon bleu de dinde", "Plat", [["Escalope de dinde", 90], ["Jambon de dinde", 15], ["Emmental", 15], ["Chapelure", 12], ["Œuf entier liquide", 10]], ["Farcir, paner, cuire."], "Four 200 °C 18 min."),
  F("Hachis de poisson aux épinards", "Plat", [["Filet de hoki", 90], ["Épinards hachés", 80], ["Pommes de terre", 120], ["Lait demi-écrémé", 30]], ["Poisson effeuillé, épinards, purée, gratiner."], "Four 180 °C 30 min."),
  F("Fish and chips au four", "Plat", [["Filet de colin", 110], ["Chapelure", 12], ["Frites au four surgelées", 150]], ["Paner le poisson, cuire avec les frites au four."], "Four 220 °C 20 min."),
  F("Moussaka", "Plat", [["Aubergines", 120], ["Bœuf haché 15 %", 70], ["Tomates concassées", 50], ["Lait demi-écrémé", 50], ["Emmental râpé", 10]], ["Monter aubergines, viande, béchamel, gratiner."], "Four 180 °C 40 min."),
  F("Moussaka végétarienne", "Plat", [["Aubergines", 120], ["Lentilles vertes", 40], ["Tomates concassées", 60], ["Lait demi-écrémé", 50], ["Emmental râpé", 10]], ["Monter aubergines, lentilles, béchamel."], "Four 180 °C 40 min."),
  F("Légumes farcis", "Plat", [["Courgettes", 120], ["Tomates", 80], ["Bœuf haché 15 %", 70], ["Riz long", 15], ["Oignons", 10]], ["Évider, farcir, cuire."], "Four 180 °C 40 min."),
  F("Tomates farcies végétariennes", "Plat", [["Tomates", 180], ["Boulgour", 30], ["Pois chiches", 20], ["Feta", 15]], ["Évider, farcir au boulgour, cuire."], "Four 180 °C 30 min."),
  F("Hamburger maison", "Plat", [["Pain au lait", 70], ["Bœuf haché 15 %", 90], ["Emmental", 15], ["Salade verte", 10], ["Tomates", 20]], ["Cuire le steak, monter le burger au service."], "Four 200 °C 10 min."),
  F("Fajitas de poulet", "Plat", [["Tortillas de blé", 60], ["Filet de poulet", 80], ["Poivrons", 40], ["Oignons", 15], ["Paprika", 0.5]], ["Sauter poulet et légumes épicés, garnir les tortillas."], "Sauteuse 12 min."),
  F("Riz cantonais au poulet", "Plat", [["Riz long", 80], ["Filet de poulet", 50], ["Petits pois", 20], ["Œuf entier liquide", 20], ["Sauce soja", 4]], ["Sauter le riz cuit avec poulet, petits pois et omelette."], "Sauteuse 10 min."),
  F("Nouilles sautées aux légumes", "Plat", [["Spaghetti", 80], ["Poêlée de légumes", 80], ["Sauce soja", 6], ["Huile de colza", 5]], ["Sauter pâtes et légumes, déglacer au soja."], "Sauteuse 10 min."),
];

// ---------- Légumes d'accompagnement : légume × mode ----------
const LEGUMES: { pl: string; de: string; produit: string; fem: boolean; g: number }[] = [
  { pl: "Carottes", de: "de carottes", produit: "Carottes", fem: true, g: 150 },
  { pl: "Haricots verts", de: "de haricots verts", produit: "Haricots verts", fem: false, g: 140 },
  { pl: "Brocolis", de: "de brocolis", produit: "Brocolis", fem: false, g: 140 },
  { pl: "Chou-fleur", de: "de chou-fleur", produit: "Chou-fleur", fem: false, g: 150 },
  { pl: "Courgettes", de: "de courgettes", produit: "Courgettes", fem: true, g: 160 },
  { pl: "Petits pois", de: "de petits pois", produit: "Petits pois", fem: false, g: 120 },
  { pl: "Épinards", de: "d'épinards", produit: "Épinards hachés", fem: false, g: 150 },
  { pl: "Haricots beurre", de: "de haricots beurre", produit: "Haricots beurre", fem: false, g: 140 },
  { pl: "Navets", de: "de navets", produit: "Navets", fem: false, g: 150 },
  { pl: "Poireaux", de: "de poireaux", produit: "Poireaux", fem: false, g: 150 },
  { pl: "Céleri", de: "de céleri", produit: "Céleri-rave", fem: false, g: 150 },
  { pl: "Potiron", de: "de potiron", produit: "Potiron", fem: false, g: 160 },
  { pl: "Butternut", de: "de butternut", produit: "Butternut", fem: false, g: 160 },
  { pl: "Fenouil", de: "de fenouil", produit: "Fenouil", fem: false, g: 150 },
  { pl: "Champignons", de: "de champignons", produit: "Champignons de Paris", fem: false, g: 130 },
  { pl: "Endives", de: "d'endives", produit: "Endives", fem: true, g: 150 },
  { pl: "Aubergines", de: "d'aubergines", produit: "Aubergines", fem: true, g: 160 },
  { pl: "Chou vert", de: "de chou vert", produit: "Chou vert", fem: false, g: 150 },
  { pl: "Chou romanesco", de: "de chou romanesco", produit: "Chou romanesco", fem: false, g: 150 },
  { pl: "Panais", de: "de panais", produit: "Panais", fem: false, g: 150 },
  { pl: "Patates douces", de: "de patates douces", produit: "Patate douce", fem: true, g: 150 },
  { pl: "Blettes", de: "de blettes", produit: "Blettes", fem: true, g: 150 },
  { pl: "Salsifis", de: "de salsifis", produit: "Salsifis", fem: false, g: 140 },
  { pl: "Petits pois carottes", de: "de petits pois carottes", produit: "Mélange petits pois carottes", fem: false, g: 140 },
  { pl: "Poêlée de légumes", de: "de légumes", produit: "Poêlée de légumes", fem: true, g: 150 },
];
// Accord du participe : « Carottes persillées », « Chou-fleur persillé », « Poêlée de légumes persillée »
const SINGULIERS = new Set(["Chou-fleur", "Céleri", "Potiron", "Butternut", "Fenouil", "Chou vert", "Chou romanesco", "Poêlée de légumes"]);
const acc = (l: { pl: string; fem: boolean }) => `${l.fem ? "e" : ""}${SINGULIERS.has(l.pl) ? "" : "s"}`;
const MODES_LEGUMES: { nom: (l: (typeof LEGUMES)[number]) => string; extras: [string, number][]; etape: string; cuisson: string }[] = [
  { nom: (l) => (l.pl === "Poêlée de légumes" ? "Poêlée de légumes nature" : `${l.pl} au naturel`), extras: [["Beurre doux", 4]], etape: "Cuire à la vapeur, beurrer légèrement.", cuisson: "Four vapeur 100 °C 15 à 25 min." },
  { nom: (l) => `${l.pl} persillé${acc(l)}`, extras: [["Persil", 1.5], ["Beurre doux", 5], ["Ail", 1]], etape: "Cuire à la vapeur, sauter au beurre avec persil et ail.", cuisson: "Vapeur puis sauteuse 5 min." },
  { nom: (l) => `${l.pl} à la crème`, extras: [["Crème fraîche", 20]], etape: "Cuire, lier à la crème.", cuisson: "Vapeur puis 5 min avec la crème." },
  { nom: (l) => `Gratin ${l.de}`, extras: [["Lait demi-écrémé", 40], ["Farine de blé", 4], ["Beurre doux", 4], ["Emmental râpé", 10]], etape: "Napper de béchamel, parsemer de fromage, gratiner.", cuisson: "Four 180 °C 25 min." },
  { nom: (l) => `Purée ${l.de}`, extras: [["Pommes de terre", 50], ["Lait demi-écrémé", 20], ["Beurre doux", 5]], etape: "Cuire avec les pommes de terre, mixer avec lait et beurre.", cuisson: "Cuisson 25 min puis mixage." },
  { nom: (l) => `${l.pl} sauté${acc(l)} à l'ail`, extras: [["Huile d'olive", 5], ["Ail", 1.5]], etape: "Sauter à l'huile d'olive avec l'ail.", cuisson: "Sauteuse ou four 200 °C 15 min." },
  { nom: (l) => `${l.pl} à la provençale`, extras: [["Tomates concassées", 30], ["Herbes de Provence", 0.3], ["Huile d'olive", 4]], etape: "Compoter avec tomates et herbes.", cuisson: "Mijoter 15 min." },
  { nom: (l) => `Velouté ${l.de}`, extras: [["Pommes de terre", 30], ["Bouillon de légumes", 3], ["Crème liquide", 10]], etape: "Cuire au bouillon avec la pomme de terre, mixer, crémer.", cuisson: "Cuisson 30 min puis mixage." },
];

// ---------- Féculents ----------
const FECULENTS: FicheModele[] = [
  ...([["Riz blanc", "Riz long", []], ["Riz pilaf", "Riz long", [["Oignons", 8], ["Beurre doux", 4], ["Bouillon de volaille", 2]]], ["Riz aux petits légumes", "Riz long", [["Poêlée de légumes", 30]]],
    ["Riz au curry", "Riz long", [["Curry", 0.5], ["Oignons", 8]]], ["Riz safrané", "Riz long", [["Safran (curcuma)", 0.3]]], ["Riz à la tomate", "Riz long", [["Tomates concassées", 30]]],
    ["Coquillettes au beurre", "Coquillettes", [["Beurre doux", 5]]], ["Penne à la tomate", "Penne", [["Tomates concassées", 40]]], ["Spaghetti au beurre", "Spaghetti", [["Beurre doux", 5]]],
    ["Torsades au pesto", "Torsades", [["Pesto au basilic", 8]]], ["Farfalle à l'huile d'olive", "Farfalle", [["Huile d'olive", 4]]], ["Macaronis au fromage", "Macaronis", [["Emmental râpé", 15]]],
    ["Coquillettes au jambon", "Coquillettes", [["Jambon blanc", 25], ["Emmental râpé", 10]]], ["Penne aux légumes", "Penne", [["Courgettes", 30], ["Tomates", 20]]],
    ["Semoule nature", "Semoule de blé", [["Beurre doux", 3]]], ["Semoule aux raisins", "Semoule de blé", [["Raisins secs", 8]]], ["Semoule aux légumes", "Semoule de blé", [["Légumes pour couscous", 40]]],
    ["Boulgour nature", "Boulgour", [["Beurre doux", 3]]], ["Boulgour aux légumes", "Boulgour", [["Poêlée de légumes", 40]]], ["Boulgour à la tomate", "Boulgour", [["Tomates concassées", 30]]],
    ["Quinoa nature", "Quinoa", []], ["Quinoa aux légumes", "Quinoa", [["Poêlée de légumes", 40]]], ["Blé aux petits légumes", "Blé précuit", [["Poêlée de légumes", 30]]],
    ["Blé à la provençale", "Blé précuit", [["Tomates concassées", 30], ["Herbes de Provence", 0.3]]], ["Polenta crémeuse", "Polenta", [["Lait demi-écrémé", 40], ["Parmesan râpé", 5]]],
  ] as [string, string, [string, number][]][]).map(([nom, base, extras]) => F(nom, "Garniture", [[base, base === "Polenta" ? 45 : 60], ...extras], ["Cuire à l'eau salée ou au bouillon, égoutter, assaisonner."], "Cuisson selon le produit, refroidir rapidement.")),
  ...([["Pommes de terre vapeur", [["Pommes de terre", 200]]], ["Pommes de terre sautées", [["Pommes de terre", 200], ["Huile de colza", 6]]], ["Pommes de terre rissolées", [["Pommes de terre rissolées surgelées", 160]]],
    ["Purée de pommes de terre", [["Pommes de terre", 200], ["Lait demi-écrémé", 40], ["Beurre doux", 6]]], ["Purée (flocons)", [["Purée de pommes de terre (flocons)", 35], ["Lait demi-écrémé", 60], ["Beurre doux", 5]]],
    ["Gratin dauphinois", [["Pommes de terre", 200], ["Crème liquide", 40], ["Lait demi-écrémé", 30], ["Ail", 1]]], ["Frites au four", [["Frites au four surgelées", 160]]],
    ["Pommes de terre en robe des champs", [["Pommes de terre", 200]]], ["Potatoes au paprika", [["Pommes de terre", 200], ["Paprika", 0.5], ["Huile de colza", 6]]],
    ["Écrasé de pommes de terre à l'huile d'olive", [["Pommes de terre", 200], ["Huile d'olive", 6]]], ["Pommes de terre boulangère", [["Pommes de terre", 200], ["Oignons", 20], ["Bouillon de volaille", 3]]],
    ["Lentilles vertes mijotées", [["Lentilles vertes", 60], ["Carottes", 20], ["Oignons", 10]]], ["Haricots blancs à la tomate", [["Haricots blancs", 60], ["Tomates concassées", 40]]],
    ["Flageolets au jus", [["Flageolets", 60], ["Oignons", 10]]], ["Pois chiches aux épices", [["Pois chiches", 60], ["Cumin", 0.3]]],
  ] as [string, [string, number][]][]).map(([nom, ings]) => F(nom, "Garniture", ings, ["Préparer, cuire, assaisonner."], "Cuisson selon la préparation, refroidir rapidement.")),
];

// ---------- Entrées ----------
const CRUDITES: { nom: string; produit: string; g: number }[] = [
  { nom: "Carottes râpées", produit: "Carottes", g: 80 }, { nom: "Céleri râpé", produit: "Céleri-rave", g: 80 }, { nom: "Concombre", produit: "Concombre", g: 90 },
  { nom: "Tomates", produit: "Tomates", g: 90 }, { nom: "Betteraves", produit: "Betteraves cuites", g: 80 }, { nom: "Chou blanc", produit: "Chou blanc", g: 70 },
  { nom: "Chou rouge", produit: "Chou rouge", g: 70 }, { nom: "Radis", produit: "Radis", g: 60 }, { nom: "Salade verte", produit: "Salade verte", g: 40 },
  { nom: "Endives", produit: "Endives", g: 70 }, { nom: "Maïs", produit: "Maïs doux", g: 70 }, { nom: "Fenouil râpé", produit: "Fenouil", g: 70 },
  { nom: "Courgettes râpées", produit: "Courgettes", g: 70 }, { nom: "Duo carottes et céleri", produit: "Carottes", g: 80 }, { nom: "Mâche", produit: "Mâche", g: 35 },
];
const SAUCES: { suffixe: string; extras: [string, number][] }[] = [
  { suffixe: "vinaigrette", extras: [["Huile de colza", 7], ["Vinaigre de vin", 2], ["Moutarde", 1]] },
  { suffixe: "sauce au yaourt et ciboulette", extras: [["Yaourt nature (pot 125 g)", 15], ["Ciboulette", 0.5]] },
  { suffixe: "vinaigrette aux agrumes", extras: [["Huile de colza", 6], ["Oranges", 8], ["Citrons", 3]] },
  { suffixe: "vinaigrette à l'échalote", extras: [["Huile de colza", 7], ["Vinaigre de vin", 2], ["Échalotes", 3]] },
  { suffixe: "sauce fromage blanc aux herbes", extras: [["Fromage blanc 20 %", 15], ["Persil", 0.5], ["Ciboulette", 0.5]] },
];
const BASES_SALADES: { nom: string; produit: string; g: number }[] = [
  { nom: "Salade de pâtes", produit: "Torsades", g: 35 }, { nom: "Salade de riz", produit: "Riz long", g: 35 }, { nom: "Salade de pommes de terre", produit: "Pommes de terre", g: 90 },
  { nom: "Salade de lentilles", produit: "Lentilles vertes", g: 30 }, { nom: "Salade de blé", produit: "Blé précuit", g: 35 }, { nom: "Taboulé", produit: "Semoule de blé", g: 35 },
  { nom: "Salade de boulgour", produit: "Boulgour", g: 35 }, { nom: "Salade de quinoa", produit: "Quinoa", g: 35 }, { nom: "Salade de haricots verts", produit: "Haricots verts", g: 80 },
  { nom: "Salade de pois chiches", produit: "Pois chiches", g: 30 },
];
const GARNITURES_SALADES: { suffixe: string; extras: [string, number][] }[] = [
  { suffixe: "au thon", extras: [["Thon au naturel", 20], ["Tomates", 15]] },
  { suffixe: "au surimi", extras: [["Surimi", 20], ["Maïs doux", 10]] },
  { suffixe: "à la feta", extras: [["Feta", 15], ["Concombre", 15]] },
  { suffixe: "au maïs et poivrons", extras: [["Maïs doux", 15], ["Poivrons", 15]] },
  { suffixe: "au poulet", extras: [["Filet de poulet", 20], ["Tomates", 15]] },
  { suffixe: "aux œufs", extras: [["Œufs frais", 0.5], ["Tomates", 15]] },
  { suffixe: "à l'emmental", extras: [["Emmental", 15], ["Tomates", 15]] },
  { suffixe: "au jambon", extras: [["Jambon blanc", 20], ["Cornichons", 5]] },
  { suffixe: "aux crudités", extras: [["Carottes", 15], ["Concombre", 15], ["Tomates", 15]] },
  { suffixe: "à la mozzarella et basilic", extras: [["Mozzarella", 15], ["Tomates", 15], ["Basilic", 0.5]] },
];
const ENTREES_DIVERSES: FicheModele[] = [
  F("Œuf dur mayonnaise", "Entrée", [["Œufs frais", 1], ["Mayonnaise", 12], ["Salade verte", 10]], ["Cuire les œufs 10 min, refroidir, écaler, napper."], CRU, 2),
  F("Œufs mimosa", "Entrée", [["Œufs frais", 1], ["Mayonnaise", 12], ["Persil", 0.5]], ["Farcir les blancs du jaune à la mayonnaise."], CRU, 2),
  F("Pâté de campagne et cornichons", "Entrée", [["Pâté de campagne", 40], ["Cornichons", 8]], ["Trancher, dresser."], CRU),
  F("Rillettes et cornichons", "Entrée", [["Rillettes", 35], ["Cornichons", 8]], ["Dresser en portions."], CRU),
  F("Saucisson sec", "Entrée", [["Saucisson sec", 25], ["Cornichons", 5]], ["Trancher, dresser."], CRU),
  F("Jambon blanc et beurre", "Entrée", [["Jambon blanc", 35], ["Beurre doux", 5]], ["Rouler, dresser."], CRU),
  F("Roulade de jambon de dinde", "Entrée", [["Jambon de dinde", 35], ["Fromage frais aux fines herbes", 10]], ["Tartiner, rouler, trancher."], CRU),
  F("Saumon fumé et citron", "Entrée", [["Saumon fumé", 30], ["Citrons", 5]], ["Dresser en rosace."], CRU, 2),
  F("Cocktail de crevettes", "Entrée", [["Crevettes décortiquées", 35], ["Salade verte", 10], ["Mayonnaise", 10], ["Concentré de tomate", 2]], ["Napper de sauce cocktail."], CRU, 2),
  F("Avocat vinaigrette", "Entrée", [["Avocats", 70], ["Huile de colza", 5], ["Vinaigre de vin", 2]], ["Couper au dernier moment, citronner."], CRU, 1),
  F("Melon", "Entrée", [["Melon", 150]], ["Trancher, épépiner."], CRU, 2),
  F("Pastèque", "Entrée", [["Pastèque", 180]], ["Trancher."], CRU, 2),
  F("Pamplemousse", "Entrée", [["Pamplemousses", 150], ["Sucre en poudre", 3]], ["Peler à vif, segmenter."], CRU, 2),
  F("Friand au fromage", "Entrée", [["Pâte feuilletée", 50], ["Emmental râpé", 15], ["Lait demi-écrémé", 20]], ["Garnir, plier, dorer."], "Four 200 °C 20 min."),
  F("Feuilleté à la saucisse", "Entrée", [["Pâte feuilletée", 50], ["Saucisse de Toulouse", 30]], ["Rouler la saucisse dans la pâte, dorer."], "Four 200 °C 20 min."),
  F("Mini pizza", "Entrée", [["Pâte à pizza", 45], ["Tomates concassées", 20], ["Emmental râpé", 12]], ["Garnir, cuire."], "Four 230 °C 10 min."),
  F("Tarte fine aux poireaux", "Entrée", [["Pâte brisée", 35], ["Poireaux", 40], ["Œuf entier liquide", 20], ["Crème liquide", 20]], ["Garnir, couler l'appareil."], "Four 180 °C 30 min."),
  F("Houmous et crudités", "Entrée", [["Pois chiches", 30], ["Huile d'olive", 5], ["Citrons", 3], ["Carottes", 40]], ["Mixer les pois chiches, servir avec bâtonnets de carotte."], CRU),
  F("Concombre à la crème", "Entrée", [["Concombre", 90], ["Crème fraîche", 12], ["Ciboulette", 0.5]], ["Trancher, lier à la crème."], CRU, 2),
  F("Céleri rémoulade", "Entrée", [["Céleri-rave", 80], ["Mayonnaise", 12], ["Moutarde", 2]], ["Râper, lier à la rémoulade."], CRU),
  F("Macédoine mayonnaise", "Entrée", [["Mélange petits pois carottes", 70], ["Navets", 15], ["Mayonnaise", 12]], ["Cuire, refroidir, lier."], CRU),
  F("Tomates mozzarella", "Entrée", [["Tomates", 80], ["Mozzarella", 25], ["Basilic", 0.5], ["Huile d'olive", 4]], ["Trancher en alternance."], CRU, 2),
  F("Salade grecque", "Entrée", [["Tomates", 40], ["Concombre", 40], ["Feta", 20], ["Olives noires dénoyautées", 5], ["Huile d'olive", 5]], ["Tailler, mélanger, assaisonner."], CRU, 2),
  F("Salade niçoise", "Entrée", [["Haricots verts", 40], ["Tomates", 40], ["Thon au naturel", 20], ["Œufs frais", 0.5], ["Olives noires dénoyautées", 5], ["Huile d'olive", 5]], ["Dresser les éléments, assaisonner."], CRU, 2),
  F("Salade composée du chef", "Entrée", [["Salade verte", 25], ["Tomates", 30], ["Emmental", 15], ["Jambon blanc", 15], ["Œufs frais", 0.5]], ["Dresser, assaisonner."], CRU, 2),
  F("Salade de fruits de mer", "Entrée", [["Crevettes décortiquées", 25], ["Surimi", 20], ["Riz long", 20], ["Mayonnaise", 10]], ["Mélanger, assaisonner."], CRU, 2),
  F("Coleslaw", "Entrée", [["Chou blanc", 50], ["Carottes", 30], ["Mayonnaise", 10], ["Fromage blanc 20 %", 8]], ["Râper, lier à la sauce."], CRU),
  F("Salade de betteraves et mâche", "Entrée", [["Betteraves cuites", 60], ["Mâche", 15], ["Huile de colza", 6], ["Vinaigre de vin", 2]], ["Mélanger, assaisonner."], CRU, 2),
  F("Potage de légumes", "Entrée", [["Poireaux", 40], ["Carottes", 40], ["Pommes de terre", 40], ["Bouillon de légumes", 3]], ["Cuire au bouillon, mixer."], "Cuisson 30 min, mixer, refroidir."),
  F("Soupe à l'oignon", "Entrée", [["Oignons", 70], ["Bouillon de légumes", 4], ["Emmental râpé", 10], ["Pain de mie", 10]], ["Compoter les oignons, mouiller, gratiner au service."], "Cuisson 40 min."),
  F("Minestrone", "Entrée", [["Poêlée de légumes", 80], ["Coquillettes", 10], ["Haricots blancs", 10], ["Tomates concassées", 30]], ["Cuire légumes et pâtes au bouillon."], "Cuisson 30 min."),
  F("Gaspacho", "Entrée", [["Tomates", 100], ["Concombre", 30], ["Poivrons", 20], ["Huile d'olive", 4]], ["Mixer à froid, assaisonner."], CRU, 2),
];

// ---------- Fromages et laitages ----------
const FROMAGES = ["Camembert", "Brie", "Coulommiers", "Emmental", "Comté", "Cantal", "Saint-Paulin", "Edam", "Mimolette", "Tomme de montagne", "Bûche de chèvre", "Fromage fondu",
  "Saint-Nectaire", "Carré de l'Est", "Roquefort", "Bleu d'Auvergne", "Reblochon", "Munster", "Fourme d'Ambert", "Gouda", "Morbier", "Fromage frais aux fines herbes"];
const LAITAGES: FicheModele[] = [
  ...FROMAGES.map((f) => F(f, "Fromage / laitage", [[f, 30]], ["Portionner, conserver au froid."], CRU, 5)),
  ...FROMAGES.slice(0, 10).map((f) => F(`${f} à la coupe (40 g)`, "Fromage / laitage", [[f, 40]], ["Portionner à la coupe."], CRU, 5)),
  ...([["Yaourt nature", "Yaourt nature (pot 125 g)", []], ["Yaourt nature sucré", "Yaourt sucré (pot 125 g)", []], ["Yaourt aromatisé", "Yaourt aromatisé (pot 125 g)", []],
    ["Yaourt aux fruits", "Yaourt aux fruits (pot 125 g)", []], ["Yaourt brassé", "Yaourt brassé (pot 125 g)", []], ["Yaourt nature et confiture", "Yaourt nature (pot 125 g)", [["Confiture", 15]]],
    ["Yaourt nature et miel", "Yaourt nature (pot 125 g)", [["Miel", 10]]], ["Yaourt nature et coulis de fruits rouges", "Yaourt nature (pot 125 g)", [["Fruits rouges surgelés", 20], ["Sucre en poudre", 3]]],
    ["Petit-suisse nature", "Petit-suisse (60 g)", []], ["Petit-suisse sucré", "Petit-suisse (60 g)", [["Sucre en poudre", 5]]], ["Faisselle et sucre", "Faisselle (100 g)", [["Sucre en poudre", 5]]],
    ["Fromage blanc nature", "Fromage blanc 20 %", []], ["Fromage blanc sucré", "Fromage blanc 20 %", [["Sucre en poudre", 8]]], ["Fromage blanc aux fruits", "Fromage blanc 20 %", [["Purée de fruits (abricot, fraise, poire…)", 25]]],
    ["Fromage blanc au miel", "Fromage blanc 20 %", [["Miel", 10]]], ["Fromage blanc aux herbes", "Fromage blanc 20 %", [["Ciboulette", 0.5], ["Persil", 0.5]]],
  ] as [string, string, [string, number][]][]).map(([nom, p, extras]) => F(nom, "Fromage / laitage", [[p, p.includes("pot") ? 125 : p.includes("60 g") ? 60 : 100], ...extras], ["Servir frais."], CRU, 7)),
];

// ---------- Desserts ----------
const FRUITS: [string, string, number][] = [["Pomme", "Pommes", 140], ["Poire", "Poires", 140], ["Banane", "Bananes", 130], ["Orange", "Oranges", 160], ["Clémentines", "Clémentines", 140],
  ["Kiwi", "Kiwis", 100], ["Raisin", "Raisin", 130], ["Pêche", "Pêches", 140], ["Nectarine", "Nectarines", 140], ["Abricots", "Abricots", 120], ["Prunes", "Prunes", 120],
  ["Melon (dessert)", "Melon", 160], ["Pastèque (dessert)", "Pastèque", 180], ["Fraises", "Fraises", 120], ["Ananas", "Ananas", 130], ["Mangue", "Mangues", 120], ["Cerises", "Cerises", 120]];
const PARFUMS_COMPOTE: [string, [string, number][]][] = [["pomme", [["Pommes", 120]]], ["pomme-poire", [["Pommes", 60], ["Poires", 60]]], ["pomme-banane", [["Pommes", 80], ["Bananes", 40]]],
  ["pomme-fraise", [["Pommes", 90], ["Fraises", 30]]], ["pomme-abricot", [["Pommes", 80], ["Abricots", 40]]], ["pomme-pêche", [["Pommes", 80], ["Pêches", 40]]], ["poire", [["Poires", 120]]],
  ["pomme-cannelle", [["Pommes", 120], ["Cannelle", 0.3]]], ["pomme-rhubarbe", [["Pommes", 80], ["Rhubarbe", 40]]], ["pomme-framboise", [["Pommes", 90], ["Framboises", 30]]],
  ["pomme-mangue", [["Pommes", 80], ["Mangues", 40]]], ["pomme-myrtille", [["Pommes", 90], ["Myrtilles", 30]]]];
const FRUITS_TARTE: [string, string][] = [["aux pommes", "Pommes"], ["aux poires", "Poires"], ["aux abricots", "Abricots"], ["aux prunes", "Prunes"], ["aux fraises", "Fraises"],
  ["aux pêches", "Pêches"], ["aux cerises", "Cerises"], ["à la rhubarbe", "Rhubarbe"], ["aux fruits rouges", "Fruits rouges surgelés"], ["à la banane", "Bananes"], ["à l'ananas", "Ananas"], ["aux myrtilles", "Myrtilles"]];
const PARFUMS_CREME: [string, [string, number][]][] = [["vanille", [["Arôme vanille", 1]]], ["chocolat", [["Cacao en poudre", 6], ["Chocolat noir pâtissier", 8]]], ["caramel", [["Caramel liquide", 12]]],
  ["café", [["Arôme vanille", 0.5]]], ["coco", [["Noix de coco râpée", 8], ["Lait de coco", 20]]], ["citron", [["Citrons", 8]]], ["pistache", [["Arôme vanille", 0.5], ["Amandes effilées", 5]]], ["praliné", [["Amandes effilées", 6], ["Caramel liquide", 6]]]];
const PATE = (fruit: string): [string, number][] => [["Fond de tarte sucré", 40], [fruit, 70], ["Œuf entier liquide", 15], ["Crème liquide", 15], ["Sucre en poudre", 8]];
const GATEAU: [string, number][] = [["Farine de blé", 25], ["Sucre en poudre", 20], ["Œuf entier liquide", 20], ["Beurre doux", 12], ["Levure chimique", 1]];
const DESSERTS: FicheModele[] = [
  ...FRUITS.map(([nom, p, g]) => F(nom.includes("(dessert)") ? nom : `${nom} (fruit frais)`, "Dessert", [[p, g]], ["Laver, servir entier ou tranché."], CRU, 5)),
  ...PARFUMS_COMPOTE.map(([p, ings]) => F(`Compote ${p}`, "Dessert", [...ings, ["Sucre en poudre", 5]], ["Éplucher, cuire, mixer, refroidir rapidement."], "Cuisson 20 min.", 5)),
  ...PARFUMS_COMPOTE.slice(0, 6).map(([p, ings]) => F(`Compote ${p} sans sucre ajouté`, "Dessert", ings, ["Cuire les fruits sans sucre, mixer."], "Cuisson 20 min.", 5)),
  ...FRUITS_TARTE.map(([s, p]) => F(`Tarte ${s}`, "Dessert", PATE(p), ["Garnir le fond, couler l'appareil, cuire."], "Four 180 °C 30 min.")),
  ...FRUITS_TARTE.slice(0, 8).map(([s, p]) => F(`Crumble ${s}`, "Dessert", [[p, 100], ["Farine de blé", 15], ["Beurre doux", 10], ["Sucre en poudre", 12]], ["Disposer les fruits, couvrir de pâte sablée émiettée."], "Four 180 °C 30 min.")),
  ...FRUITS_TARTE.slice(0, 8).map(([s, p]) => F(`Clafoutis ${s}`, "Dessert", [[p, 70], ["Œuf entier liquide", 30], ["Lait demi-écrémé", 50], ["Farine de blé", 10], ["Sucre en poudre", 12]], ["Couler l'appareil sur les fruits."], "Four 180 °C 35 min.")),
  ...FRUITS_TARTE.slice(0, 6).map(([s, p]) => F(`Gâteau moelleux ${s}`, "Dessert", [...GATEAU, [p, 30]], ["Préparer la pâte, ajouter les fruits, cuire en plaque."], "Four 170 °C 35 min.")),
  ...PARFUMS_CREME.map(([p, ings]) => F(`Crème dessert ${p}`, "Dessert", [["Lait demi-écrémé", 110], ["Sucre en poudre", 12], ["Gélifiant dessert (agar-agar)", 1], ...ings], ["Porter le lait à ébullition avec le gélifiant, parfumer, couler."], "Refroidir en cellule.", 4)),
  ...PARFUMS_CREME.map(([p, ings]) => F(`Flan ${p}`, "Dessert", [["Lait demi-écrémé", 100], ["Œuf entier liquide", 30], ["Sucre en poudre", 12], ...ings], ["Couler l'appareil, cuire au bain-marie."], "Four vapeur 90 °C 35 min.", 4)),
  ...PARFUMS_CREME.slice(0, 6).map(([p, ings]) => F(`Mousse ${p}`, "Dessert", [["Crème liquide", 40], ["Œuf entier liquide", 15], ["Sucre en poudre", 10], ...ings], ["Monter la crème, incorporer délicatement."], CRU, 2)),
  ...PARFUMS_CREME.slice(0, 5).map(([p, ings]) => F(`Riz au lait ${p}`, "Dessert", [["Riz rond", 20], ["Lait demi-écrémé", 110], ["Sucre en poudre", 12], ...ings], ["Cuire le riz dans le lait sucré à feu doux."], "Cuisson 40 min.", 4)),
  ...PARFUMS_CREME.slice(0, 4).map(([p, ings]) => F(`Semoule au lait ${p}`, "Dessert", [["Semoule de blé", 15], ["Lait demi-écrémé", 110], ["Sucre en poudre", 12], ...ings], ["Cuire la semoule dans le lait sucré."], "Cuisson 15 min.", 4)),
  ...PARFUMS_CREME.slice(0, 5).map(([p, ings]) => F(`Gâteau au ${p === "coco" ? "coco" : p}`.replace("au vanille", "à la vanille").replace("au citron", "au citron").replace("au caramel", "au caramel"), "Dessert", [...GATEAU, ...ings], ["Préparer la pâte, cuire en plaque, détailler."], "Four 170 °C 30 min.")),
  F("Gâteau au yaourt", "Dessert", [["Yaourt nature (pot 125 g)", 20], ...GATEAU], ["Mélanger, cuire en plaque."], "Four 170 °C 35 min."),
  F("Marbré", "Dessert", [...GATEAU, ["Cacao en poudre", 4]], ["Pâte vanille et cacao en alternance."], "Four 170 °C 40 min."),
  F("Quatre-quarts", "Dessert", [["Farine de blé", 25], ["Sucre en poudre", 25], ["Œuf entier liquide", 25], ["Beurre doux", 25]], ["Mélanger à parts égales, cuire."], "Four 170 °C 40 min."),
  F("Brownie", "Dessert", [["Chocolat noir pâtissier", 20], ["Beurre doux", 15], ["Sucre en poudre", 18], ["Œuf entier liquide", 20], ["Farine de blé", 10]], ["Fondre chocolat et beurre, mélanger, cuire."], "Four 170 °C 25 min."),
  F("Fondant au chocolat", "Dessert", [["Chocolat noir pâtissier", 25], ["Beurre doux", 18], ["Sucre en poudre", 15], ["Œuf entier liquide", 25], ["Farine de blé", 6]], ["Fondre, mélanger, cuire."], "Four 180 °C 20 min."),
  F("Cake aux fruits confits (raisins)", "Dessert", [...GATEAU, ["Raisins secs", 10]], ["Pâte à cake, ajouter les fruits."], "Four 170 °C 45 min."),
  F("Muffin au chocolat", "Dessert", [...GATEAU, ["Chocolat noir pâtissier", 10]], ["Mouler en caissettes."], "Four 180 °C 20 min."),
  F("Muffin aux myrtilles", "Dessert", [...GATEAU, ["Myrtilles", 15]], ["Mouler en caissettes."], "Four 180 °C 20 min."),
  F("Cookie", "Dessert", [["Cookies", 40]], ["Servir à température ambiante."], CRU, 10),
  F("Madeleines", "Dessert", [["Madeleines", 40]], ["Servir à température ambiante."], CRU, 10),
  F("Tarte au citron", "Dessert", [["Fond de tarte sucré", 40], ["Citrons", 15], ["Œuf entier liquide", 25], ["Sucre en poudre", 15], ["Beurre doux", 8]], ["Garnir de crème citron, cuire."], "Four 160 °C 20 min."),
  F("Tarte au chocolat", "Dessert", [["Fond de tarte sucré", 40], ["Chocolat noir pâtissier", 20], ["Crème liquide", 25]], ["Couler la ganache, laisser prendre."], CRU),
  F("Flan pâtissier", "Dessert", [["Pâte brisée", 35], ["Lait demi-écrémé", 90], ["Œuf entier liquide", 25], ["Sucre en poudre", 15], ["Farine de blé", 8]], ["Couler l'appareil, cuire."], "Four 180 °C 40 min."),
  F("Tarte normande", "Dessert", [["Fond de tarte sucré", 40], ["Pommes", 70], ["Crème liquide", 25], ["Œuf entier liquide", 15], ["Sucre en poudre", 10]], ["Garnir, couler l'appareil crème."], "Four 180 °C 35 min."),
  F("Pâtisserie du jour", "Dessert", [["Pâtisserie surgelée (tarte, gâteau)", 80]], ["Décongeler au froid, portionner."], CRU),
  ...([["Salade de fruits frais", [["Pommes", 40], ["Oranges", 40], ["Bananes", 30], ["Kiwis", 20]]], ["Salade de fruits exotiques", [["Ananas", 40], ["Mangues", 40], ["Bananes", 30], ["Kiwis", 20]]],
    ["Salade d'agrumes", [["Oranges", 70], ["Pamplemousses", 50], ["Sucre en poudre", 5]]], ["Salade de fruits rouges", [["Fraises", 60], ["Framboises", 30], ["Myrtilles", 30]]],
    ["Pêches au sirop", [["Pêches au sirop", 120]]], ["Poires au sirop", [["Poires au sirop", 120]]], ["Ananas au sirop", [["Ananas au sirop", 120]]], ["Cocktail de fruits au sirop", [["Cocktail de fruits au sirop", 120]]],
    ["Poire Belle-Hélène", [["Poires au sirop", 100], ["Chocolat noir pâtissier", 12], ["Crème liquide", 10]]], ["Pomme au four", [["Pommes", 160], ["Sucre en poudre", 5], ["Beurre doux", 4]]],
    ["Banane au chocolat", [["Bananes", 120], ["Chocolat noir pâtissier", 10]]], ["Île flottante", [["Lait demi-écrémé", 100], ["Œuf entier liquide", 35], ["Sucre en poudre", 15], ["Caramel liquide", 5]]],
    ["Panna cotta aux fruits rouges", [["Crème liquide", 60], ["Lait demi-écrémé", 40], ["Sucre en poudre", 10], ["Gélifiant dessert (agar-agar)", 1], ["Fruits rouges surgelés", 25]]],
    ["Tiramisu (sans alcool)", [["Fromage blanc 20 %", 50], ["Crème liquide", 25], ["Biscuits sablés", 20], ["Cacao en poudre", 2], ["Sucre en poudre", 10]]],
    ["Fromage blanc aux fruits rouges", [["Fromage blanc 20 %", 100], ["Fruits rouges surgelés", 30], ["Sucre en poudre", 6]]],
    ["Crème dessert vanille (pot)", [["Crème dessert vanille (125 g)", 125]]], ["Crème dessert chocolat (pot)", [["Crème dessert chocolat (125 g)", 125]]],
  ] as [string, [string, number][]][]).map(([nom, ings]) => F(nom, "Dessert", ings, ["Préparer, portionner, conserver au froid."], CRU, 3)),
];

// ---------- Goûter et pain ----------
const GOUTERS: FicheModele[] = [
  ...([["beurre", [["Beurre doux", 10]]], ["confiture", [["Confiture", 20]]], ["chocolat", [["Chocolat noir pâtissier", 10]]], ["pâte à tartiner", [["Pâte à tartiner chocolat noisette", 15]]],
    ["miel", [["Miel", 15]]], ["fromage", [["Fromage fondu", 20]]], ["beurre et confiture", [["Beurre doux", 6], ["Confiture", 15]]]] as [string, [string, number][]][])
    .flatMap(([s, ings]) => [
      F(`Pain et ${s}`, "Goûter", [["Baguette", 50], ...ings], ["Trancher, garnir au service."], CRU, 1),
      F(`Pain au lait et ${s}`, "Goûter", [["Pain au lait", 35], ...ings], ["Garnir au service."], CRU, 2),
      F(`Brioche et ${s}`, "Goûter", [["Brioche tranchée", 40], ...ings], ["Garnir au service."], CRU, 2),
    ]),
  ...([["Biscuits petits beurre et lait", [["Biscuits petits beurre", 25], ["Lait demi-écrémé", 200]]], ["Sablés et jus de pomme", [["Biscuits sablés", 25], ["Jus de pomme", 200]]],
    ["Barre de céréales et jus d'orange", [["Barre de céréales", 25], ["Jus d'orange", 200]]], ["Madeleines et lait", [["Madeleines", 30], ["Lait demi-écrémé", 200]]],
    ["Gâteau du goûter et fruit", [["Pâtisserie surgelée (tarte, gâteau)", 40], ["Pommes", 120]]], ["Lait chocolaté et biscuits", [["Lait demi-écrémé", 200], ["Cacao en poudre", 8], ["Biscuits sablés", 20]]],
    ["Yaourt et biscuits", [["Yaourt sucré (pot 125 g)", 125], ["Biscuits petits beurre", 20]]], ["Fruit et pain", [["Pommes", 120], ["Baguette", 40]]],
    ["Compote et biscuits", [["Compote de pommes", 100], ["Biscuits sablés", 20]]]] as [string, [string, number][]][]).map(([nom, ings]) => F(nom, "Goûter", ings, ["Portionner au service."], CRU, 2)),
];
const PAINS: FicheModele[] = [
  F("Pain (baguette)", "Pain", [["Baguette", 40]], ["Trancher au service."], CRU, 1), F("Pain complet", "Pain", [["Pain complet", 40]], ["Trancher au service."], CRU, 1),
  F("Pain aux céréales", "Pain", [["Pain aux céréales", 40]], ["Trancher au service."], CRU, 1), F("Pain sans gluten", "Pain", [["Pain sans gluten", 40]], ["Servir emballé."], CRU, 3),
  F("Pain de mie", "Pain", [["Pain de mie", 30]], ["Servir en tranches."], CRU, 3),
];

/** Les 1 000 fiches modèles (ordre stable : les mêmes à chaque appel). */
export function bibliothequeFiches(): FicheModele[] {
  const plats: FicheModele[] = [];
  for (const prep of PREPARATIONS) {
    for (const p of PROTEINES) {
      if (!prep.pour.includes(p.genre)) continue;
      const nom = prep.suffixe === "pané" ? `${p.label} pané${p.label.startsWith("Escalope") ? "e" : ""}` : `${p.label} ${prep.suffixe}`;
      plats.push(F(nom, "Plat", [[p.produit, p.g], ...prep.extras], [prep.etape, LIAISON, RECHAUFFE], p.cuisson));
    }
  }
  const legumes = MODES_LEGUMES.flatMap((m) => LEGUMES.map((l) => {
    const nom = m.nom(l);
    const entree = nom.startsWith("Velouté");
    return F(nom, entree ? "Entrée" : "Garniture", [[l.produit, entree ? Math.round(l.g * 0.8) : l.g], ...m.extras], [m.etape, LIAISON], m.cuisson, 3, entree ? ["Normale"] : ["Normale", "Hachée", "Mixée"]);
  }));
  const crudites = CRUDITES.flatMap((c) => SAUCES.map((s) => F(`${c.nom} ${s.suffixe}`, "Entrée", [[c.produit, c.g], ...(c.nom.startsWith("Duo") ? [["Céleri-rave", 30] as [string, number]] : []), ...s.extras], ["Laver, éplucher, tailler.", "Assaisonner au dernier moment ou à part."], CRU, 2)));
  const salades = BASES_SALADES.flatMap((b) => GARNITURES_SALADES.map((g) => F(`${b.nom} ${g.suffixe}`, "Entrée", [[b.produit, b.g], ...g.extras, ["Huile de colza", 6], ["Vinaigre de vin", 2]], ["Cuire la base, refroidir rapidement.", "Mélanger aux garnitures, assaisonner."], CRU, 2)));
  // Les salades composées en dernier : ce sont elles qui sont écartées au-delà de 1 000
  const toutes = [...plats, ...PLATS_COMPLETS, ...legumes, ...FECULENTS, ...crudites, ...ENTREES_DIVERSES, ...LAITAGES, ...DESSERTS, ...GOUTERS, ...PAINS, ...salades];
  // Noms uniques, produits connus
  const vus = new Set<string>();
  const propres = toutes.filter((f) => {
    const k = f.nom.toLowerCase();
    if (vus.has(k) || f.ingredients.some(([p]) => !PRODUITS.has(p))) return false;
    vus.add(k);
    return true;
  });
  return propres.slice(0, 1000);
}

/** Régimes d'une fiche d'après ses produits (végétarien, sans porc, sans gluten, sans lactose). */
export function regimesDe(f: FicheModele) {
  const ps = f.ingredients.map(([n]) => PRODUITS.get(n)!);
  const r: string[] = [];
  if (!ps.some((p) => p.type)) r.push("Végétarien");
  if (!ps.some((p) => p.type === "porc")) r.push("Sans porc");
  if (!ps.some((p) => p.allergenes.includes("Gluten"))) r.push("Sans gluten");
  if (!ps.some((p) => p.allergenes.includes("Lait"))) r.push("Sans lactose");
  return r;
}

/** Coefficient de portion d'un type de convive, d'après son nom (adulte = 1). */
export function coefficientConvive(nom: string) {
  const n = nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/bebe|creche|petite enfance/.test(n)) return 0.5;
  if (/mater/.test(n)) return 0.6;
  if (/elem|primaire/.test(n)) return 0.8;
  if (/college|ado/.test(n)) return 1;
  if (/ehpad|senior|age/.test(n)) return 0.9;
  return 1;
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const VIDES = new Set(["de", "du", "des", "la", "le", "les", "a", "au", "aux", "et", "en", "d", "l", "sauce"]);
const mots = (s: string) => norm(s).split(" ").filter((m) => m.length > 1 && !VIDES.has(m)).map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m));

/** Fiches de la bibliothèque les plus proches d'un intitulé (assistant sans clé). */
export function chercherDansBibliotheque(intitule: string, max = 8): FicheModele[] {
  const q = mots(intitule);
  if (!q.length) return [];
  return bibliothequeFiches()
    .map((f) => {
      const m = mots(f.nom);
      const communs = q.filter((x) => m.some((y) => y === x || (x.length >= 4 && (y.startsWith(x) || x.startsWith(y))))).length;
      return { f, score: communs / q.length + (norm(f.nom) === norm(intitule) ? 1 : 0) - m.length * 0.01 };
    })
    .filter((x) => x.score > 0.3)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((x) => x.f);
}
