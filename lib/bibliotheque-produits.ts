// Catalogue de départ : grands grossistes de la restauration collective et produits génériques (sans prix).
// Les références et les prix réels viennent de la mercuriale de chaque fournisseur (import dans Catalogue produits).

export type CleFournisseur = "TERREAZUR" | "PASSIONFROID" | "EPISAVEURS" | "DS" | "SYSCO" | "PROAPRO";

export const FOURNISSEURS_NATIONAUX: { cle: CleFournisseur; nom: string; notes: string; delaiJours: number }[] = [
  { cle: "PASSIONFROID", nom: "Pomona PassionFroid", delaiJours: 2, notes: "Groupe Pomona · produits frais, surgelés et carnés : viandes, volailles, produits laitiers, fromages, ovoproduits." },
  { cle: "TERREAZUR", nom: "Pomona TerreAzur", delaiJours: 1, notes: "Groupe Pomona · fruits et légumes frais, 4e gamme, produits de la mer frais." },
  { cle: "EPISAVEURS", nom: "Pomona EpiSaveurs", delaiJours: 3, notes: "Groupe Pomona · épicerie : féculents, conserves, sauces, aides culinaires, épices, desserts et boissons." },
  { cle: "DS", nom: "DS Restauration", delaiJours: 3, notes: "Surgelés et produits élaborés pour la restauration collective : poissons, légumes, plats, pâtisseries." },
  { cle: "SYSCO", nom: "Sysco France", delaiJours: 2, notes: "Grossiste généraliste (ex-Brake France) : frais, surgelé, épicerie, produits d'entretien." },
  { cle: "PROAPRO", nom: "Pro à Pro", delaiJours: 2, notes: "Grossiste généraliste (groupe Metro) : épicerie, frais, surgelés, boulangerie et viennoiserie." },
];

export type ProduitBiblio = {
  nom: string; famille: string; unite: "g" | "ml" | "pièce"; cond: string; qte: number;
  allergenes: string[]; fournisseur: CleFournisseur;
  type?: "viande" | "porc" | "poisson"; // pour les régimes (végétarien, sans porc)
};

const P = (nom: string, famille: string, fournisseur: CleFournisseur, cond: string, qte: number, allergenes: string[] = [], type?: ProduitBiblio["type"], unite: ProduitBiblio["unite"] = "g"): ProduitBiblio =>
  ({ nom, famille, unite, cond, qte, allergenes, fournisseur, type });

const legume = (nom: string, cond = "colis 5 kg", qte = 5000, allergenes: string[] = []) => P(nom, "Fruits et légumes", "TERREAZUR", cond, qte, allergenes);
const fruit = (nom: string) => P(nom, "Fruits et légumes", "TERREAZUR", "colis 5 kg", 5000);
const surgele = (nom: string, allergenes: string[] = []) => P(nom, "Légumes surgelés", "DS", "sachet 2,5 kg", 2500, allergenes);
const viande = (nom: string, type: "viande" | "porc" = "viande") => P(nom, type === "porc" ? "Viande de porc" : "Viandes et volailles", "PASSIONFROID", "carton 5 kg", 5000, [], type);
const poisson = (nom: string, allergenes = ["Poissons"]) => P(nom, "Poissons surgelés", "DS", "carton 5 kg", 5000, allergenes, "poisson");
const epicerie = (nom: string, cond = "sac 5 kg", qte = 5000, allergenes: string[] = []) => P(nom, "Épicerie", "EPISAVEURS", cond, qte, allergenes);
const laitier = (nom: string, cond = "carton 1 kg", qte = 1000, allergenes = ["Lait"], unite: ProduitBiblio["unite"] = "g") => P(nom, "Produits laitiers", "PASSIONFROID", cond, qte, allergenes, undefined, unite);
const fromage = (nom: string) => P(nom, "Fromages", "PASSIONFROID", "carton de portions 1 kg", 1000, ["Lait"]);

export const PRODUITS_BIBLIO: ProduitBiblio[] = [
  // Légumes frais
  ...["Carottes", "Courgettes", "Poireaux", "Navets", "Céleri-rave", "Potiron", "Butternut", "Fenouil", "Champignons de Paris", "Endives", "Poivrons", "Aubergines",
    "Chou vert", "Chou blanc", "Chou rouge", "Panais", "Patate douce", "Blettes", "Tomates", "Concombre", "Betteraves cuites", "Radis", "Salade verte", "Oignons", "Échalotes", "Ail",
    "Pommes de terre", "Avocats", "Citrons", "Citrons verts", "Persil", "Ciboulette", "Basilic", "Coriandre", "Estragon", "Menthe"].map((n) => legume(n)),
  legume("Céleri branche"), legume("Mâche"),
  // Légumes surgelés
  ...["Haricots verts", "Brocolis", "Chou-fleur", "Petits pois", "Épinards hachés", "Haricots beurre", "Chou romanesco", "Salsifis", "Poêlée de légumes", "Ratatouille surgelée",
    "Mélange petits pois carottes", "Légumes pour couscous", "Maïs doux", "Fèves", "Fruits rouges surgelés"].map((n) => surgele(n)),
  // Fruits
  ...["Pommes", "Poires", "Bananes", "Oranges", "Clémentines", "Kiwis", "Raisin", "Pêches", "Nectarines", "Abricots", "Prunes", "Melon", "Pastèque", "Fraises", "Ananas",
    "Mangues", "Cerises", "Pamplemousses", "Rhubarbe", "Framboises", "Myrtilles"].map(fruit),
  // Viandes, volailles, porc
  viande("Bœuf à braiser"), viande("Bœuf haché 15 %"), viande("Boulettes de bœuf"), viande("Veau épaule"), viande("Agneau épaule"),
  viande("Filet de poulet"), viande("Cuisse de poulet"), viande("Sauté de dinde"), viande("Escalope de dinde"), viande("Merguez de volaille"),
  viande("Échine de porc", "porc"), viande("Longe de porc", "porc"), viande("Jambon blanc", "porc"), viande("Lardons", "porc"), viande("Saucisse de Toulouse", "porc"),
  viande("Pâté de campagne", "porc"), viande("Rillettes", "porc"), viande("Saucisson sec", "porc"), viande("Jambon de dinde"),
  // Poissons
  poisson("Filet de colin"), poisson("Filet de merlu"), poisson("Dos de cabillaud"), poisson("Pavé de saumon"), poisson("Filet de hoki"), poisson("Filet de lieu"),
  P("Thon au naturel", "Épicerie", "EPISAVEURS", "boîte 1,7 kg", 1700, ["Poissons"], "poisson"),
  P("Surimi", "Produits de la mer", "PASSIONFROID", "carton 1 kg", 1000, ["Poissons", "Œufs", "Gluten"], "poisson"),
  P("Crevettes décortiquées", "Produits de la mer", "DS", "sachet 1 kg", 1000, ["Crustacés"], "poisson"),
  P("Saumon fumé", "Produits de la mer", "PASSIONFROID", "plaque 1 kg", 1000, ["Poissons"], "poisson"),
  P("Fumet de poisson", "Aides culinaires", "EPISAVEURS", "boîte 1 kg", 1000, ["Poissons", "Céleri"], "poisson"),
  // Œufs et produits laitiers
  P("Œuf entier liquide", "Ovoproduits", "PASSIONFROID", "brique 1 l", 1000, ["Œufs"], undefined, "ml"),
  P("Œufs frais", "Ovoproduits", "PASSIONFROID", "plateau de 30", 30, ["Œufs"], undefined, "pièce"),
  laitier("Lait demi-écrémé", "brique 1 l", 1000, ["Lait"], "ml"), laitier("Crème fraîche"), laitier("Crème liquide", "brique 1 l", 1000, ["Lait"], "ml"),
  laitier("Beurre doux"), laitier("Emmental râpé"), laitier("Mozzarella"), laitier("Feta"), laitier("Parmesan râpé"), laitier("Fromage blanc 20 %", "seau 5 kg", 5000),
  laitier("Yaourt nature (pot 125 g)", "carton de 48", 6000), laitier("Yaourt sucré (pot 125 g)", "carton de 48", 6000), laitier("Yaourt aromatisé (pot 125 g)", "carton de 48", 6000),
  laitier("Yaourt aux fruits (pot 125 g)", "carton de 48", 6000), laitier("Yaourt brassé (pot 125 g)", "carton de 48", 6000), laitier("Petit-suisse (60 g)", "carton de 48", 2880),
  laitier("Faisselle (100 g)", "carton de 24", 2400), laitier("Lait de coco", "brique 1 l", 1000, [], "ml"),
  laitier("Crème dessert vanille (125 g)", "carton de 48", 6000), laitier("Crème dessert chocolat (125 g)", "carton de 48", 6000),
  // Fromages
  ...["Camembert", "Brie", "Coulommiers", "Emmental", "Comté", "Cantal", "Saint-Paulin", "Edam", "Mimolette", "Tomme de montagne", "Bûche de chèvre", "Fromage fondu",
    "Saint-Nectaire", "Carré de l'Est", "Roquefort", "Bleu d'Auvergne", "Reblochon", "Munster", "Fourme d'Ambert", "Gouda", "Morbier", "Fromage frais aux fines herbes"].map(fromage),
  // Féculents et légumineuses
  epicerie("Riz long"), epicerie("Riz rond"), epicerie("Coquillettes", "sac 5 kg", 5000, ["Gluten"]), epicerie("Penne", "sac 5 kg", 5000, ["Gluten"]),
  epicerie("Spaghetti", "sac 5 kg", 5000, ["Gluten"]), epicerie("Torsades", "sac 5 kg", 5000, ["Gluten"]), epicerie("Farfalle", "sac 5 kg", 5000, ["Gluten"]),
  epicerie("Macaronis", "sac 5 kg", 5000, ["Gluten"]), epicerie("Lasagnes (feuilles)", "carton 3 kg", 3000, ["Gluten", "Œufs"]), epicerie("Semoule de blé", "sac 5 kg", 5000, ["Gluten"]),
  epicerie("Boulgour", "sac 5 kg", 5000, ["Gluten"]), epicerie("Quinoa"), epicerie("Blé précuit", "sac 5 kg", 5000, ["Gluten"]), epicerie("Polenta"),
  epicerie("Lentilles vertes"), epicerie("Lentilles corail"), epicerie("Pois chiches"), epicerie("Haricots blancs"), epicerie("Flageolets"), epicerie("Haricots rouges"),
  P("Purée de pommes de terre (flocons)", "Épicerie", "EPISAVEURS", "sac 5 kg", 5000, ["Lait"]),
  P("Frites au four surgelées", "Surgelés", "DS", "sachet 2,5 kg", 2500), P("Pommes de terre rissolées surgelées", "Surgelés", "DS", "sachet 2,5 kg", 2500),
  // Épicerie salée
  epicerie("Tomates concassées", "boîte 5/1", 4000), epicerie("Concentré de tomate", "boîte 4/4", 800), epicerie("Huile de colza", "bidon 5 l", 5000), epicerie("Huile d'olive", "bidon 5 l", 5000),
  epicerie("Vinaigre de vin", "bidon 1 l", 1000, ["Sulfites"]), epicerie("Moutarde", "seau 5 kg", 5000, ["Moutarde"]), epicerie("Mayonnaise", "seau 5 kg", 5000, ["Œufs", "Moutarde"]),
  epicerie("Farine de blé", "sac 5 kg", 5000, ["Gluten"]), epicerie("Chapelure", "sac 5 kg", 5000, ["Gluten"]), epicerie("Fond brun", "boîte 1 kg", 1000, ["Gluten", "Céleri"]),
  epicerie("Bouillon de volaille", "boîte 1 kg", 1000, ["Céleri"]), epicerie("Bouillon de légumes", "boîte 1 kg", 1000, ["Céleri"]), epicerie("Sel fin", "sac 5 kg", 5000),
  epicerie("Poivre moulu", "boîte 500 g", 500), epicerie("Curry", "boîte 500 g", 500), epicerie("Paprika", "boîte 500 g", 500), epicerie("Cumin", "boîte 500 g", 500),
  epicerie("Ras el hanout", "boîte 500 g", 500), epicerie("Herbes de Provence", "boîte 500 g", 500), epicerie("Romarin", "boîte 250 g", 250), epicerie("Muscade", "boîte 250 g", 250),
  epicerie("Safran (curcuma)", "boîte 500 g", 500), epicerie("Cannelle", "boîte 500 g", 500), epicerie("Olives vertes dénoyautées", "boîte 4/4", 1500),
  epicerie("Olives noires dénoyautées", "boîte 4/4", 1500), epicerie("Cornichons", "bocal 2 kg", 2000), epicerie("Câpres", "bocal 1 kg", 1000), epicerie("Sauce soja", "bidon 1 l", 1000, ["Soja", "Gluten"]),
  epicerie("Pesto au basilic", "pot 1 kg", 1000, ["Lait", "Fruits à coque"]), epicerie("Pâte brisée", "carton de 10", 2500, ["Gluten", "Lait"]),
  epicerie("Pâte feuilletée", "carton de 10", 2500, ["Gluten", "Lait"]), epicerie("Pâte à pizza", "carton de 10", 2500, ["Gluten"]), epicerie("Pain de mie", "sachet 1 kg", 1000, ["Gluten"]),
  epicerie("Tortillas de blé", "sachet 1 kg", 1000, ["Gluten"]), epicerie("Galettes végétales (soja)", "carton 3 kg", 3000, ["Soja", "Gluten"]),
  epicerie("Boulettes végétales", "carton 3 kg", 3000, ["Soja", "Gluten"]), epicerie("Tofu", "carton 2 kg", 2000, ["Soja"]),
  epicerie("Raisins secs", "sac 1 kg", 1000, ["Sulfites"]), epicerie("Amandes effilées", "sac 1 kg", 1000, ["Fruits à coque"]), epicerie("Noix de coco râpée", "sac 1 kg", 1000),
  epicerie("Ananas au sirop", "boîte 5/1", 3000), epicerie("Pêches au sirop", "boîte 5/1", 3000), epicerie("Poires au sirop", "boîte 5/1", 3000), epicerie("Cocktail de fruits au sirop", "boîte 5/1", 3000),
  epicerie("Compote de pommes", "boîte 5/1", 4000), epicerie("Purée de fruits (abricot, fraise, poire…)", "boîte 5/1", 4000), epicerie("Miel", "seau 1 kg", 1000),
  // Épicerie sucrée et boulangerie
  epicerie("Sucre en poudre"), epicerie("Sucre glace", "sac 1 kg", 1000), epicerie("Cacao en poudre", "boîte 1 kg", 1000), epicerie("Chocolat noir pâtissier", "sac 1 kg", 1000, ["Lait", "Soja"]),
  epicerie("Caramel liquide", "bidon 1 kg", 1000, ["Lait"]), epicerie("Arôme vanille", "flacon 1 l", 1000), epicerie("Levure chimique", "boîte 1 kg", 1000),
  epicerie("Gélifiant dessert (agar-agar)", "boîte 500 g", 500), epicerie("Confiture", "seau 1 kg", 1000), epicerie("Pâte à tartiner chocolat noisette", "seau 1 kg", 1000, ["Lait", "Fruits à coque", "Soja"]),
  epicerie("Biscuits petits beurre", "carton 2 kg", 2000, ["Gluten", "Lait"]), epicerie("Biscuits sablés", "carton 2 kg", 2000, ["Gluten", "Lait", "Œufs"]),
  epicerie("Barre de céréales", "carton 2 kg", 2000, ["Gluten", "Lait", "Fruits à coque"]), epicerie("Jus de pomme", "brique 1 l", 1000), epicerie("Jus d'orange", "brique 1 l", 1000),
  P("Baguette", "Boulangerie", "PROAPRO", "carton de 30", 7500, ["Gluten"]), P("Pain complet", "Boulangerie", "PROAPRO", "carton de 20", 8000, ["Gluten"]),
  P("Pain aux céréales", "Boulangerie", "PROAPRO", "carton de 20", 8000, ["Gluten", "Sésame"]), P("Pain sans gluten", "Boulangerie", "PROAPRO", "carton de 20", 4000),
  P("Pain au lait", "Boulangerie", "PROAPRO", "carton de 60", 2100, ["Gluten", "Lait", "Œufs"]), P("Brioche tranchée", "Boulangerie", "PROAPRO", "carton 2 kg", 2000, ["Gluten", "Lait", "Œufs"]),
  P("Madeleines", "Pâtisserie", "PROAPRO", "carton 2 kg", 2000, ["Gluten", "Lait", "Œufs"]), P("Cookies", "Pâtisserie", "PROAPRO", "carton 2 kg", 2000, ["Gluten", "Lait", "Œufs", "Soja"]),
  P("Fond de tarte sucré", "Pâtisserie", "DS", "carton de 10", 3000, ["Gluten", "Lait", "Œufs"]),
  P("Pâtisserie surgelée (tarte, gâteau)", "Pâtisserie", "SYSCO", "carton 2 kg", 2000, ["Gluten", "Lait", "Œufs"]),
];
