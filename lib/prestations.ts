// Prestations proposées dans les devis (buffet, cocktail, plateau…) et composition de leur menu.
// Fichier sans accès à la base : utilisé par le formulaire, testé par tests/devis.test.ts.

/** Une rubrique du menu (« Entrées froides ») : ses plats se partagent `portions` portions par personne. */
export type PlatPrestation = { recetteId: number | null; nom: string };
export type RubriqueMenu = { titre: string; composante: string; portions: number; plats: PlatPrestation[] };
export type Prestation = { cle: string; nom: string; groupe: string; unite: string; tauxTva: number; rubriques: Omit<RubriqueMenu, "plats">[] };

const r = (titre: string, composante: string, portions = 1) => ({ titre, composante, portions });
const repas = (cle: string, groupe: string, nom: string, ...rubriques: Prestation["rubriques"]): Prestation => ({ cle, nom, groupe, unite: "personne", tauxTva: 10, rubriques });
const service = (cle: string, nom: string, unite: string, tauxTva: number): Prestation => ({ cle, nom, groupe: "Services et boissons", unite, tauxTva, rubriques: [] });
const PAIN = r("Pain", "Pain"), FROMAGE = r("Fromages", "Fromage / laitage"), DESSERTS = r("Desserts", "Dessert");

export const PRESTATIONS: Prestation[] = [
  repas("buffet_froid", "Buffets", "Buffet froid", r("Entrées et salades", "Entrée", 1.5), r("Viandes et poissons froids", "Plat"), r("Accompagnements", "Garniture", 0.5), FROMAGE, DESSERTS, PAIN),
  repas("buffet_chaud", "Buffets", "Buffet chaud", r("Entrées", "Entrée"), r("Plats chauds", "Plat"), r("Garnitures", "Garniture"), FROMAGE, DESSERTS, PAIN),
  repas("buffet_campagnard", "Buffets", "Buffet campagnard", r("Charcuteries et terrines", "Entrée"), r("Salades", "Entrée"), r("Viandes froides", "Plat"), FROMAGE, DESSERTS, PAIN),
  repas("brunch", "Buffets", "Brunch", r("Viennoiseries et pains", "Pain"), r("Salé", "Entrée"), r("Plats", "Plat", 0.5), r("Laitages", "Fromage / laitage"), r("Sucré", "Dessert")),
  repas("aperitif", "Cocktails", "Apéritif, vin d'honneur", r("Pièces salées", "Entrée", 0.5), r("Pièces sucrées", "Dessert", 0.5)),
  repas("cocktail_dejeunatoire", "Cocktails", "Cocktail déjeunatoire", r("Pièces froides", "Entrée"), r("Pièces chaudes", "Plat", 0.5), r("Pièces sucrées", "Dessert")),
  repas("cocktail_dinatoire", "Cocktails", "Cocktail dînatoire", r("Pièces froides", "Entrée", 1.5), r("Pièces chaudes", "Plat"), FROMAGE, r("Pièces sucrées", "Dessert")),
  repas("cafe_accueil", "Accueil et pauses", "Café d'accueil", r("Viennoiseries", "Goûter")),
  repas("petit_dejeuner", "Accueil et pauses", "Petit-déjeuner", r("Viennoiseries et pains", "Pain"), r("Laitages", "Fromage / laitage"), r("Fruits", "Dessert")),
  repas("pause_gourmande", "Accueil et pauses", "Pause gourmande", r("Gourmandises", "Goûter"), r("Fruits", "Dessert", 0.5)),
  repas("gouter", "Accueil et pauses", "Goûter", r("Goûter", "Goûter")),
  repas("plateau_froid", "Repas", "Plateau-repas froid", r("Entrée", "Entrée"), r("Plat froid", "Plat"), r("Accompagnement", "Garniture"), FROMAGE, r("Dessert", "Dessert"), PAIN),
  repas("plateau_chaud", "Repas", "Plateau-repas chaud", r("Entrée", "Entrée"), r("Plat chaud", "Plat"), r("Garniture", "Garniture"), FROMAGE, r("Dessert", "Dessert"), PAIN),
  repas("pique_nique", "Repas", "Panier pique-nique", r("Crudités ou salade", "Entrée"), r("Sandwich ou plat froid", "Plat"), r("Laitage", "Fromage / laitage"), r("Dessert", "Dessert")),
  repas("repas_servi", "Repas", "Repas servi à table", r("Entrée", "Entrée"), r("Plat", "Plat"), r("Garniture", "Garniture"), FROMAGE, r("Dessert", "Dessert"), PAIN),
  repas("repas_fete", "Repas", "Repas de fête", r("Mise en bouche", "Entrée", 0.5), r("Entrée", "Entrée"), r("Plat", "Plat"), r("Garniture", "Garniture"), FROMAGE, r("Dessert", "Dessert"), PAIN),
  repas("repas_theme", "Repas", "Repas à thème", r("Entrée", "Entrée"), r("Plat", "Plat"), r("Garniture", "Garniture"), r("Dessert", "Dessert")),
  repas("barbecue", "Repas", "Barbecue, plancha", r("Salades", "Entrée"), r("Grillades", "Plat", 1.5), r("Accompagnements", "Garniture"), DESSERTS, PAIN),
  service("boissons", "Boissons sans alcool", "personne", 10),
  service("boissons_alcool", "Boissons alcoolisées", "personne", 20),
  service("livraison", "Livraison et installation", "forfait", 20),
  service("personnel", "Personnel de service", "heure", 20),
  service("vaisselle", "Location de vaisselle et nappage", "personne", 20),
  service("materiel", "Location de matériel", "forfait", 20),
];

export const menuVide = (p: Prestation | undefined): RubriqueMenu[] => (p?.rubriques ?? []).map((x) => ({ ...x, plats: [] }));

/** Menu enregistré (JSON) ou envoyé par le formulaire : ce qui n'a pas la bonne forme est écarté. */
export function lireMenu(brut: unknown): RubriqueMenu[] {
  if (!Array.isArray(brut)) return [];
  return brut.slice(0, 20).flatMap((x) => {
    const titre = String(x?.titre ?? "").trim().slice(0, 80), portions = Number(x?.portions);
    if (!titre) return [];
    const plats = (Array.isArray(x.plats) ? x.plats : []).slice(0, 40).flatMap((y: { recetteId?: unknown; nom?: unknown } | null) => {
      const nom = String(y?.nom ?? "").trim().slice(0, 200), id = Number(y?.recetteId);
      return nom ? [{ recetteId: Number.isInteger(id) && id > 0 ? id : null, nom }] : [];
    });
    return [{ titre, composante: String(x.composante ?? "").slice(0, 40), portions: portions > 0 && portions <= 20 ? portions : 1, plats }];
  });
}
/** Rubriques à imprimer : celles qui ont des plats. */
export const rubriquesRemplies = (menu: unknown) => lireMenu(menu).filter((x) => x.plats.length);

/**
 * Coût matière du menu par personne : dans une rubrique, les plats se partagent les portions prévues
 * (3 salades pour 1,5 portion : une demi-portion de chaque). sansCout : plats libres ou fiches incomplètes, non comptés.
 */
export function coutMenu(menu: RubriqueMenu[], coutPortion: (recetteId: number) => number | null | undefined) {
  let cout = 0, sansCout = 0;
  for (const x of menu) for (const plat of x.plats) {
    const c = plat.recetteId ? coutPortion(plat.recetteId) : null;
    if (c === null || c === undefined) sansCout++;
    else cout += (c * x.portions) / x.plats.length;
  }
  return { cout, sansCout };
}
