// Données de test d'une société : clients, menus et commandes fictifs (sans accès à la base : testé par tests/donnees-test.test.ts).
// Tout est inventé (noms, contacts, effectifs) ; aucune adresse e-mail, donc aucun envoi possible.
import { ajouterJours, jourSemaine, versDate, versISO } from "./dates";

export const SUFFIXE = " (test)";
export type RepasTest = "MIDI" | "SOIR";
export type CleMenu = "scolaire" | "creche" | "ehpad" | "entreprise";

export const CONVIVES = ["Petite enfance", "Maternelle", "Élémentaire", "Collégien", "Adulte", "Personne âgée"] as const;
export type Convive = (typeof CONVIVES)[number];

export const MENUS: Record<CleMenu, { nom: string; description: string }> = {
  scolaire: { nom: `Menu scolaire${SUFFIXE}`, description: "Écoles, collèges et centre de loisirs : un plat et un plat végétarien au choix" },
  creche: { nom: `Menu petite enfance${SUFFIXE}`, description: "Crèches : un seul plat, textures adaptées" },
  ehpad: { nom: `Menu EHPAD${SUFFIXE}`, description: "Personnes âgées : midi et soir, 7 jours sur 7" },
  entreprise: { nom: `Menu entreprise${SUFFIXE}`, description: "Restaurants d'entreprise : deux plats au choix" },
};

export const TOURNEES = [
  { nom: `Tournée Nord${SUFFIXE}`, couleur: "#2563eb", chauffeur: `Karim Benali${SUFFIXE}`, vehicule: `Camion frigo 1${SUFFIXE}`, immatriculation: "TEST-001" },
  { nom: `Tournée Sud${SUFFIXE}`, couleur: "#e07a3f", chauffeur: `Sophie Martin${SUFFIXE}`, vehicule: `Camion frigo 2${SUFFIXE}`, immatriculation: "TEST-002" },
  { nom: `Tournée Ouest${SUFFIXE}`, couleur: "#0f766e", chauffeur: `Lucas Perrin${SUFFIXE}`, vehicule: `Camion frigo 3${SUFFIXE}`, immatriculation: "TEST-003" },
];
/** Cuisine centrale fictive : son code de gestion porte les clients, les salariés, les achats et les factures de test. */
export const SITE_TEST = { code: "TEST-CC", nom: `Cuisine centrale${SUFFIXE}`, adresse: "ZA des Bruyères, 69480 Anse", latitude: 45.937, longitude: 4.72 };

export type ClientTest = {
  nom: string; type: string; menu: CleMenu; tournee: 0 | 1 | 2; adresse: string; lat: number; lon: number; contact: string;
  joursAvance: number; heureLimite: string; jours: number[]; repas: RepasTest[]; effectifs: [Convive, number][];
  /** Périodes sans repas : vacances scolaires, ou fermetures d'été et de Noël des crèches. */
  fermeture: "vacances" | "creche" | null; feries: boolean;
};
const C = (nom: string, type: string, menu: CleMenu, tournee: 0 | 1 | 2, adresse: string, lat: number, lon: number, contact: string, effectifs: [Convive, number][], o: Partial<ClientTest> = {}): ClientTest =>
  ({ nom: nom + SUFFIXE, type, menu, tournee, adresse, lat, lon, contact, effectifs, joursAvance: 2, heureLimite: "10:00", jours: [1, 2, 3, 4, 5], repas: ["MIDI"], fermeture: null, feries: false, ...o });
const ECOLE: Partial<ClientTest> = { jours: [1, 2, 4, 5], fermeture: "vacances" };
const CRECHE: Partial<ClientTest> = { fermeture: "creche" };
const EHPAD: Partial<ClientTest> = { jours: [1, 2, 3, 4, 5, 6, 7], repas: ["MIDI", "SOIR"], feries: true, joursAvance: 3, heureLimite: "14:00" };
const ENTREPRISE: Partial<ClientTest> = { joursAvance: 1, heureLimite: "16:00" };

export const CLIENTS: ClientTest[] = [
  C("École Jules Ferry", "École", "scolaire", 0, "12 rue des Écoles, 69400 Limas", 45.975, 4.705, "Mme Girard, directrice", [["Maternelle", 80], ["Élémentaire", 145], ["Adulte", 12]], ECOLE),
  C("École Les Marronniers", "École", "scolaire", 0, "Place de la Mairie, 69830 Saint-Georges-de-Reneins", 46.06, 4.724, "M. Chevalier, directeur", [["Maternelle", 55], ["Élémentaire", 95], ["Adulte", 8]], ECOLE),
  C("Restaurant scolaire de Belleville", "École", "scolaire", 0, "Rue du Collège, 69220 Belleville-en-Beaujolais", 46.109, 4.749, "Mme Faure, responsable de restauration", [["Maternelle", 110], ["Élémentaire", 210], ["Adulte", 18]], ECOLE),
  C("École de Genay", "École", "scolaire", 1, "Rue Centrale, 69730 Genay", 45.9, 4.84, "Mme Lopez, directrice", [["Maternelle", 65], ["Élémentaire", 120], ["Adulte", 10]], ECOLE),
  C("École de Chazay", "École", "scolaire", 2, "Place de l'Église, 69380 Chazay-d'Azergues", 45.875, 4.712, "M. Roux, directeur", [["Maternelle", 48], ["Élémentaire", 88], ["Adulte", 7]], ECOLE),
  C("Collège Victor Hugo", "Collège", "scolaire", 1, "30 avenue Victor Hugo, 01600 Trévoux", 45.94, 4.775, "Mme Marchand, gestionnaire", [["Collégien", 340], ["Adulte", 26]], ECOLE),
  C("Collège Jean Moulin", "Collège", "scolaire", 2, "Avenue du Stade, 69170 Tarare", 45.896, 4.433, "M. Garnier, gestionnaire", [["Collégien", 270], ["Adulte", 21]], ECOLE),
  C("Centre de loisirs de L'Arbresle", "Centre de loisirs", "scolaire", 2, "Rue Gabriel Péri, 69210 L'Arbresle", 45.835, 4.616, "Mme Colin, coordinatrice", [["Maternelle", 24], ["Élémentaire", 42], ["Adulte", 8]], { jours: [3] }),
  C("Crèche Les Lutins", "Crèche", "creche", 0, "2 impasse des Lilas, 69400 Gleizé", 45.988, 4.696, "Mme Blanc, directrice", [["Petite enfance", 32]], CRECHE),
  C("Crèche Les Petits Pas", "Crèche", "creche", 1, "Rue Pasteur, 01480 Jassans-Riottier", 45.981, 4.761, "Mme Henry, directrice", [["Petite enfance", 24]], CRECHE),
  C("Micro-crèche Pomme d'Api", "Crèche", "creche", 2, "Rue du Lavoir, 69620 Val d'Oingt", 45.947, 4.584, "Mme Renard, référente", [["Petite enfance", 11]], CRECHE),
  C("EHPAD Les Tilleuls", "EHPAD", "ehpad", 0, "4 allée des Tilleuls, 69400 Villefranche-sur-Saône", 45.989, 4.718, "M. Fontaine, responsable hôtelier", [["Personne âgée", 78], ["Adulte", 9]], EHPAD),
  C("EHPAD Le Val d'Azergues", "EHPAD", "ehpad", 2, "Route de Lyon, 69380 Lozanne", 45.856, 4.682, "Mme Dupuis, directrice", [["Personne âgée", 62], ["Adulte", 7]], EHPAD),
  C("Résidence autonomie Les Vignes", "EHPAD", "ehpad", 0, "Rue des Vignes, 69430 Beaujeu", 46.155, 4.586, "Mme Morel, responsable", [["Personne âgée", 36]], EHPAD),
  C("Clinique du Beaujolais", "Hôpital / clinique", "ehpad", 1, "Rue du Château, 69400 Arnas", 46.023, 4.708, "M. Perret, responsable restauration", [["Adulte", 54], ["Personne âgée", 22]], EHPAD),
  C("Entreprise Martin", "Entreprise", "entreprise", 1, "8 rue de l'Industrie, 69250 Neuville-sur-Saône", 45.876, 4.841, "Mme Leroy, services généraux", [["Adulte", 85]], ENTREPRISE),
  C("Restaurant d'entreprise Fontaines", "Entreprise", "entreprise", 1, "Rue de la Gare, 69270 Fontaines-sur-Saône", 45.835, 4.846, "M. Adam, gérant", [["Adulte", 120]], ENTREPRISE),
  C("Ateliers Dumas", "Entreprise", "entreprise", 2, "Zone artisanale, 69380 Civrieux-d'Azergues", 45.853, 4.715, "Mme Picard, assistante", [["Adulte", 38]], ENTREPRISE),
];

// ---------- Plats (fiches de la bibliothèque de l'application) ----------
type Dejeuner = { plat: string; feculent: string; legume: string; vege: string; porc?: boolean };
const J = (plat: string, feculent: string, legume: string, vege: string, porc = false): Dejeuner => ({ plat, feculent, legume, vege, porc });
// Féculent vide : plat complet (hachis, couscous, lasagnes).
// Le nombre de lignes (23) et celui des autres listes n'ont pas de diviseur commun avec 5 ni 7 : les menus tournent sans se répéter chaque semaine
const DEJEUNERS: Dejeuner[] = [
  J("Sauté de bœuf aux olives", "Semoule nature", "Carottes persillées", "Omelette au fromage"),
  J("Filet de colin au citron", "Riz pilaf", "Épinards à la crème", "Curry de pois chiches"),
  J("Émincé de poulet à la crème", "Coquillettes au beurre", "Haricots verts persillés", "Lasagnes aux légumes"),
  J("Sauté de porc à la moutarde", "Pommes de terre vapeur", "Petits pois au naturel", "Chili sin carne", true),
  J("Boulettes de bœuf sauce tomate", "Spaghetti au beurre", "Courgettes à la provençale", "Boulettes végétales sauce tomate"),
  J("Sauté de dinde aux champignons", "Blé aux petits légumes", "Brocolis au naturel", "Omelette nature"),
  J("Dos de cabillaud à la provençale", "Pommes de terre vapeur", "Poireaux à la crème", "Quiche aux légumes"),
  J("Poulet rôti", "Frites au four", "Haricots beurre persillés", "Galette végétale sauce tomate"),
  J("Hachis parmentier", "", "Carottes au naturel", "Parmentier de lentilles"),
  J("Sauté de veau à la crème", "Riz blanc", "Champignons persillés", "Dahl de lentilles corail"),
  J("Pavé de saumon à la crème", "Boulgour nature", "Gratin de brocolis", "Œufs durs sauce Mornay"),
  J("Rôti de porc au jus", "Lentilles vertes mijotées", "Carottes persillées", "Omelette aux fines herbes", true),
  J("Couscous au poulet", "", "Poêlée de légumes nature", "Couscous aux légumes"),
  J("Escalope de dinde à la normande", "Torsades au pesto", "Haricots verts au naturel", "Quiche au fromage"),
  J("Filet de merlu sauce dieppoise", "Riz safrané", "Courgettes au naturel", "Tofu sauté aux légumes"),
  J("Lasagnes à la bolognaise", "", "Courgettes persillées", "Lasagnes aux légumes"),
  J("Émincé de poulet basquaise", "Riz pilaf", "Poêlée de légumes persillée", "Omelette aux champignons"),
  J("Sauté d'agneau façon tajine", "Semoule aux raisins", "Navets au naturel", "Couscous aux légumes"),
  J("Filet de hoki au curry", "Quinoa nature", "Carottes à la crème", "Curry de pois chiches"),
  J("Steak haché sauce au poivre", "Pommes de terre sautées", "Haricots verts persillés", "Boulettes végétales au curry"),
  J("Sauté de porc aux olives", "Polenta crémeuse", "Gratin de courgettes", "Paëlla végétarienne", true),
  J("Cuisse de poulet au jus", "Purée de pommes de terre", "Petits pois carottes au naturel", "Omelette aux pommes de terre"),
  J("Filet de lieu à la crème", "Blé à la provençale", "Gratin de chou-fleur", "Tarte au chèvre et épinards"),
];
const SANS_PORC = "Escalope de dinde au jus"; // remplace le porc pour l'option « Sans porc »

const DINERS: { plat: string; garniture: string }[] = [
  { plat: "Omelette aux fines herbes", garniture: "Purée de carottes" },
  { plat: "Gratin de pâtes à la dinde", garniture: "Haricots verts au naturel" },
  { plat: "Quiche aux légumes", garniture: "Courgettes persillées" },
  { plat: "Parmentier de poisson", garniture: "Épinards au naturel" },
  { plat: "Œufs durs sauce Mornay", garniture: "Purée d'épinards" },
  { plat: "Gratin de pâtes aux légumes", garniture: "Carottes au naturel" },
  { plat: "Escalope de dinde à la crème", garniture: "Purée de courgettes" },
  { plat: "Gratin de poisson aux poireaux", garniture: "Pommes de terre vapeur" },
  { plat: "Omelette au fromage", garniture: "Poêlée de légumes nature" },
  { plat: "Hachis de poisson aux épinards", garniture: "Purée de potiron" },
  { plat: "Quiche au fromage", garniture: "Brocolis au naturel" },
];
const ENTREES_HIVER = ["Carottes râpées vinaigrette", "Velouté de potiron", "Céleri rémoulade", "Betteraves vinaigrette", "Potage de légumes", "Salade de lentilles à la feta", "Endives vinaigrette", "Velouté de poireaux", "Coleslaw", "Macédoine mayonnaise", "Taboulé aux crudités", "Œuf dur mayonnaise", "Salade verte vinaigrette"];
const ENTREES_ETE = ["Tomates vinaigrette", "Melon", "Concombre sauce au yaourt et ciboulette", "Taboulé aux crudités", "Carottes râpées vinaigrette aux agrumes", "Pastèque", "Salade grecque", "Tomates mozzarella", "Salade de riz au thon", "Radis sauce fromage blanc aux herbes", "Courgettes râpées vinaigrette", "Salade de pâtes à la mozzarella et basilic", "Œuf dur mayonnaise"];
const SOUPES = ["Potage de légumes", "Velouté de carottes", "Velouté de courgettes", "Minestrone", "Velouté de poireaux", "Velouté de potiron", "Velouté de légumes", "Velouté de petits pois", "Velouté de brocolis", "Velouté de céleri", "Velouté de champignons"];
const FROMAGES = ["Yaourt nature", "Camembert", "Emmental", "Fromage blanc nature", "Saint-Paulin", "Petit-suisse nature", "Comté", "Yaourt aux fruits", "Brie", "Edam", "Yaourt brassé", "Tomme de montagne", "Faisselle et sucre"];
const DESSERTS_HIVER = ["Pomme (fruit frais)", "Compote pomme-poire", "Crème dessert chocolat", "Clémentines (fruit frais)", "Gâteau au yaourt", "Banane (fruit frais)", "Riz au lait vanille", "Orange (fruit frais)", "Tarte aux pommes", "Poire (fruit frais)", "Flan vanille", "Kiwi (fruit frais)", "Salade d'agrumes", "Compote pomme-cannelle", "Brownie", "Ananas au sirop", "Semoule au lait vanille"];
const DESSERTS_ETE = ["Pêche (fruit frais)", "Salade de fruits frais", "Crème dessert vanille", "Fraises (fruit frais)", "Clafoutis aux cerises", "Abricots (fruit frais)", "Compote pomme-fraise", "Nectarine (fruit frais)", "Tarte aux abricots", "Prunes (fruit frais)", "Fromage blanc aux fruits rouges", "Melon (dessert)", "Mousse chocolat", "Banane (fruit frais)", "Gâteau au yaourt", "Raisin (fruit frais)", "Flan vanille"];
const DESSERTS_SOIR = ["Compote pomme", "Crème dessert vanille", "Compote poire", "Flan caramel", "Compote pomme-banane", "Semoule au lait vanille", "Pêches au sirop", "Compote pomme-abricot", "Riz au lait vanille", "Poires au sirop", "Crème dessert café"];

export type PlatTest = { nom: string; composante: string; option?: string };
const ORIGINE = versDate("2024-01-01"); // un lundi : le même jour a toujours le même menu, même si l'on recharge les données
const tour = <T,>(liste: T[], n: number) => liste[((n % liste.length) + liste.length) % liste.length];

/** Plats du menu d'un jour. */
export function platsDuJour(menu: CleMenu, date: Date, repas: RepasTest): PlatTest[] {
  const n = Math.round((date.getTime() - ORIGINE.getTime()) / 86400000);
  const m = date.getUTCMonth() + 1, ete = m >= 5 && m <= 9;
  const plat = (composante: string, nom: string, option?: string): PlatTest => ({ nom, composante, ...(option ? { option } : {}) });
  const fromage = plat("Fromage / laitage", tour(FROMAGES, n + (repas === "SOIR" ? 6 : 0)));
  if (repas === "SOIR") {
    const d = tour(DINERS, n);
    return [plat("Entrée", tour(SOUPES, n)), plat("Plat", d.plat), plat("Garniture", d.garniture), fromage, plat("Dessert", tour(DESSERTS_SOIR, n))];
  }
  const d = tour(DEJEUNERS, n + { scolaire: 0, creche: 0, ehpad: 9, entreprise: 15 }[menu]);
  const entree = plat("Entrée", tour(ete ? ENTREES_ETE : ENTREES_HIVER, n)), dessert = plat("Dessert", tour(ete ? DESSERTS_ETE : DESSERTS_HIVER, n));
  const garnitures = [d.feculent, d.legume].filter(Boolean).map((g) => plat("Garniture", g));
  // Crèche : un seul plat, sans porc ; pas d'entrée
  if (menu === "creche") return [plat("Plat", d.porc ? SANS_PORC : d.plat), ...garnitures, fromage, dessert];
  return [entree, plat("Plat", d.plat), ...(d.porc ? [plat("Plat", SANS_PORC, "Sans porc")] : []), plat("Plat", d.vege), ...garnitures, fromage, dessert];
}

/** Toutes les fiches utilisées, avec leur composante. */
export function fichesUtilisees(): Map<string, string> {
  const r = new Map<string, string>();
  const ajouter = (c: string, noms: string[]) => noms.forEach((n) => r.set(n, c));
  ajouter("Plat", [SANS_PORC, ...DEJEUNERS.flatMap((d) => [d.plat, d.vege]), ...DINERS.map((d) => d.plat)]);
  ajouter("Garniture", [...DEJEUNERS.flatMap((d) => [d.feculent, d.legume].filter(Boolean)), ...DINERS.map((d) => d.garniture)]);
  ajouter("Entrée", [...ENTREES_HIVER, ...ENTREES_ETE, ...SOUPES]);
  ajouter("Fromage / laitage", FROMAGES);
  ajouter("Dessert", [...DESSERTS_HIVER, ...DESSERTS_ETE, ...DESSERTS_SOIR]);
  return r;
}

// ---------- Calendrier ----------
/** Vacances scolaires de la zone A (premier et dernier jour sans école), hors petits ponts. */
const VACANCES: [string, string][] = [
  ["2025-10-18", "2025-11-02"], ["2025-12-20", "2026-01-04"], ["2026-02-07", "2026-02-22"], ["2026-04-04", "2026-04-19"], ["2026-07-04", "2026-08-31"],
  ["2026-10-17", "2026-11-01"], ["2026-12-19", "2027-01-03"], ["2027-02-13", "2027-02-28"], ["2027-04-10", "2027-04-25"], ["2027-07-03", "2027-08-31"],
];
export function joursFeries(annee: number): Set<string> {
  // Dimanche de Pâques (algorithme de Meeus)
  const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100, d = Math.floor(b / 4), e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), x = h + l - 7 * m + 114;
  const paques = new Date(Date.UTC(annee, Math.floor(x / 31) - 1, (x % 31) + 1));
  return new Set([...["01-01", "05-01", "05-08", "07-14", "08-15", "11-01", "11-11", "12-25"].map((j) => `${annee}-${j}`), ...[1, 39, 50].map((n) => versISO(ajouterJours(paques, n)))]);
}
export function estOuvert(c: ClientTest, date: Date): boolean {
  if (!c.jours.includes(jourSemaine(date))) return false;
  const iso = versISO(date), mj = iso.slice(5);
  if (!c.feries && joursFeries(date.getUTCFullYear()).has(iso)) return false;
  if (c.fermeture === "vacances") return !VACANCES.some(([du, au]) => iso >= du && iso <= au);
  if (c.fermeture === "creche") return !(mj >= "08-03" && mj <= "08-23") && !(mj >= "12-24" || mj <= "01-01");
  return true;
}

// ---------- Commandes ----------
/** Nombre pseudo-aléatoire entre 0 et 1, toujours le même pour la même clé. */
export function hasard(cle: string): number {
  let h = 2166136261;
  for (let i = 0; i < cle.length; i++) h = Math.imul(h ^ cle.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export type LigneTest = { plat: string; convive: Convive; texture: string; quantite: number; option: string | null };

/** Commande d'un client pour un repas : effectif du jour, réparti sur les plats du menu. */
export function lignesCommande(c: ClientTest, date: Date, repas: RepasTest, texturesDe: (plat: string) => string[]): LigneTest[] {
  const iso = versISO(date), j = jourSemaine(date), mois = date.getUTCMonth() + 1;
  const plats = platsDuJour(c.menu, date, repas);
  const lignes: LigneTest[] = [];
  for (const [convive, effectif] of c.effectifs) {
    // Un peu moins de monde le vendredi, l'été en entreprise ; ± 6 % d'un jour à l'autre
    let n = effectif * (0.94 + hasard(`${c.nom}|${iso}|${repas}|${convive}`) * 0.12);
    if (j === 5 && c.type !== "EHPAD") n *= 0.94;
    if (c.type === "Entreprise" && (mois === 7 || mois === 8)) n *= mois === 8 ? 0.45 : 0.75;
    if (convive === "Adulte" && c.type === "EHPAD" && (repas === "SOIR" || j >= 6)) n *= 0.4;
    const total = Math.max(1, Math.round(n));
    // Textures modifiées : personnes âgées (hachée, mixée) et tout-petits
    const parts: [string, number][] = convive === "Personne âgée" ? [["Hachée", 0.15], ["Mixée", 0.1]] : convive === "Petite enfance" ? [["Hachée", 0.35], ["Mixée", 0.25]] : [];
    const ajouter = (p: PlatTest, quantite: number) => {
      let reste = quantite;
      const possibles = texturesDe(p.nom);
      for (const [texture, part] of parts) {
        const q = possibles.includes(texture) ? Math.round(quantite * part) : 0;
        if (q > 0) { lignes.push({ plat: p.nom, convive, texture, quantite: q, option: p.option ?? null }); reste -= q; }
      }
      if (reste > 0) lignes.push({ plat: p.nom, convive, texture: "Normale", quantite: reste, option: p.option ?? null });
    };
    const choix = plats.filter((p) => p.composante === "Plat");
    const option = choix.find((p) => p.option), [principal, vege] = choix.filter((p) => !p.option);
    const nVege = vege ? Math.round(total * (c.type === "Entreprise" ? 0.22 : c.menu === "ehpad" ? 0.06 : 0.12)) : 0;
    const nOption = option ? Math.round((total - nVege) * 0.12) : 0;
    ajouter(principal, total - nVege - nOption);
    if (option && nOption) ajouter(option, nOption);
    if (vege && nVege) ajouter(vege, nVege);
    for (const p of plats) {
      if (p.composante === "Plat") continue;
      // En entreprise, tout le monde ne prend pas l'entrée ni le fromage
      const part = c.type !== "Entreprise" ? 1 : p.composante === "Entrée" ? 0.7 : p.composante === "Fromage / laitage" ? 0.5 : p.composante === "Dessert" ? 0.85 : 1;
      ajouter(p, Math.max(1, Math.round(total * part)));
    }
  }
  return lignes;
}

// ---------- Prix d'essai (€ HT par kg ou litre ; par pièce pour les œufs) ----------
const PRIX_PRODUIT: Record<string, number> = {
  "Veau épaule": 12.5, "Agneau épaule": 13, "Filet de poulet": 8.2, "Cuisse de poulet": 3.9, "Pavé de saumon": 15, "Dos de cabillaud": 13, "Pommes de terre": 0.9, "Carottes": 1.1, "Oignons": 1.1,
  "Huile d'olive": 7.5, "Parmesan râpé": 14, "Œufs frais": 0.22, "Œuf entier liquide": 3.4, "Lait demi-écrémé": 0.95, "Beurre doux": 7.8, "Yaourt nature (pot 125 g)": 1.7, "Yaourt aux fruits (pot 125 g)": 2.1,
  "Chocolat noir pâtissier": 9, "Miel": 8, "Amandes effilées": 11, "Farine de blé": 0.8, "Sucre en poudre": 1.1, "Sel fin": 0.5, "Riz long": 1.6, "Fraises": 5.5, "Champignons de Paris": 3.6, "Pesto au basilic": 8,
};
const PRIX_FAMILLE: Record<string, number> = {
  "Fruits et légumes": 2, "Légumes surgelés": 2.1, "Viandes et volailles": 9.5, "Viande de porc": 6.8, "Poissons surgelés": 9, "Produits de la mer": 12, "Aides culinaires": 9, "Ovoproduits": 3.4,
  "Produits laitiers": 4, "Fromages": 10, "Surgelés": 1.9, "Boulangerie": 3.2, "Pâtisserie": 7,
};
/** Prix HT d'un conditionnement, pour essayer les coûts et les achats. */
export function prixTest(p: { nom: string; famille: string | null; uniteBase: string; qteParCond: number }): number {
  const auKilo = PRIX_PRODUIT[p.nom] ?? (p.famille === "Épicerie" ? (p.qteParCond <= 500 ? 14 : 2.6) : PRIX_FAMILLE[p.famille ?? ""] ?? 4);
  return Math.round(auKilo * (p.uniteBase === "pièce" ? p.qteParCond : p.qteParCond / 1000) * 100) / 100;
}
