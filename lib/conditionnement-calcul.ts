// Conditionnement en bacs gastronormes (GN) : calculs purs, sans base de données.

/** Formats gastronormes normalisés (EN 631), dimensions extérieures en mm. */
export const FORMATS_GN: { code: string; longueur: number; largeur: number; profondeurs: number[]; actif: boolean }[] = [
  { code: "2/1", longueur: 650, largeur: 530, profondeurs: [20, 40, 65, 100, 150, 200], actif: false },
  { code: "1/1", longueur: 530, largeur: 325, profondeurs: [20, 40, 65, 100, 150, 200], actif: true },
  { code: "2/3", longueur: 354, largeur: 325, profondeurs: [20, 40, 65, 100, 150, 200], actif: false },
  { code: "1/2", longueur: 325, largeur: 265, profondeurs: [20, 40, 65, 100, 150, 200], actif: true },
  { code: "2/4", longueur: 530, largeur: 162, profondeurs: [20, 40, 65, 100, 150], actif: false },
  { code: "1/3", longueur: 325, largeur: 176, profondeurs: [20, 40, 65, 100, 150, 200], actif: true },
  { code: "2/8", longueur: 325, largeur: 132, profondeurs: [20, 40, 65, 100, 150], actif: false },
  { code: "1/4", longueur: 265, largeur: 162, profondeurs: [20, 40, 65, 100, 150, 200], actif: true },
  { code: "1/6", longueur: 176, largeur: 162, profondeurs: [65, 100, 150, 200], actif: true },
  { code: "1/9", longueur: 176, largeur: 108, profondeurs: [65, 100], actif: true },
];

/**
 * Règles proposées au départ (modifiables) : grammage d'une portion d'après la fiche recette, selon le convive.
 * portionsParBac vide : calculé d'après la contenance du bac (bac rempli à 90 %, 1 ml compté 1 g).
 */
export const REGLES_DEFAUT: { composante: string | null; min: number; max: number | null; format: string | null; profondeur: number | null; portionsParBac: number | null }[] = [
  { composante: null, min: 0, max: 80, format: "1/9", profondeur: 65, portionsParBac: null },
  { composante: null, min: 80, max: 120, format: "1/6", profondeur: 65, portionsParBac: null },
  { composante: null, min: 120, max: 160, format: "1/4", profondeur: 65, portionsParBac: null },
  { composante: null, min: 160, max: 220, format: "1/3", profondeur: 65, portionsParBac: null },
  { composante: null, min: 220, max: 300, format: "1/2", profondeur: 65, portionsParBac: null },
  { composante: null, min: 300, max: null, format: "1/1", profondeur: 65, portionsParBac: null },
  { composante: "Fromage / laitage", min: 0, max: null, format: null, profondeur: null, portionsParBac: null },
  { composante: "Pain", min: 0, max: null, format: null, profondeur: null, portionsParBac: null },
];

/** Contenance utile approximative d'un bac (litres), parois et bord déduits. */
export function contenance(longueur: number, largeur: number, profondeur: number) {
  return Math.max(0, ((longueur - 30) * (largeur - 30) * (profondeur - 5)) / 1e6);
}

/** Portions qui tiennent dans un bac : bac rempli à 90 %, 1 ml compté 1 g (au moins 1). */
export function portionsAuto(contenanceL: number | null, grammage: number) {
  if (!contenanceL || grammage <= 0) return null;
  return Math.max(1, Math.floor((contenanceL * 1000 * 0.9) / grammage));
}

export type Regle = {
  id: number; composante: string | null; min: number; max: number | null;
  format: string | null; profondeur: number | null;
  portionsParBac: number | null; // vide : calculé d'après la contenance
  contenanceL: number | null; // contenance du bac de la règle
};
export type Choix = {
  regle: Regle | null; // null : aucune règle ne couvre ce grammage
  format: string | null; profondeur: number | null;
  bacs: number; // nombre de bacs (0 si conditionnement individuel ou sans règle)
  parBac: number; // portions par bac retenues
  hors: "SANS_REGLE" | "INDIVIDUEL" | "SANS_POIDS" | null;
};

/** Règles qui s'appliquent à une composante : les siennes si elle en a, sinon les règles générales. */
export function reglesPour(regles: Regle[], composante: string) {
  const propres = regles.filter((r) => r.composante === composante);
  return (propres.length ? propres : regles.filter((r) => !r.composante)).sort((a, b) => a.min - b.min);
}

/**
 * Choisit le conditionnement d'après le grammage d'une portion (g, fiche recette du convive) : la tranche min ≤ grammage < max.
 * Le nombre de bacs suit le nombre de portions et les portions par bac de la règle.
 */
export function choisirGn(regles: Regle[], composante: string, grammage: number, portions: number): Choix {
  const g = Math.max(0, grammage);
  const r = reglesPour(regles, composante).find((x) => g >= x.min && (x.max === null || g < x.max));
  if (!r) return { regle: null, format: null, profondeur: null, bacs: 0, parBac: 0, hors: "SANS_REGLE" };
  if (!r.format) return { regle: r, format: null, profondeur: null, bacs: 0, parBac: 0, hors: "INDIVIDUEL" };
  if (g <= 0) return { regle: r, format: null, profondeur: null, bacs: 0, parBac: 0, hors: "SANS_POIDS" };
  const parBac = r.portionsParBac ?? portionsAuto(r.contenanceL, g) ?? Math.max(1, portions);
  return { regle: r, format: r.format, profondeur: r.profondeur, bacs: portions > 0 ? Math.ceil(portions / parBac) : 0, parBac, hors: null };
}

/** Contrôle des tranches d'une composante : trous et chevauchements. */
export function controlerTranches(liste: Regle[]) {
  const alertes: string[] = [];
  const t = [...liste].sort((a, b) => a.min - b.min);
  if (t.length && t[0].min > 0) alertes.push(`rien de prévu de 0 à ${t[0].min} g`);
  for (let i = 1; i < t.length; i++) {
    const avant = t[i - 1];
    if (avant.max === null) { alertes.push(`la tranche à partir de ${avant.min} g n'a pas de limite et recouvre les suivantes`); break; }
    if (t[i].min > avant.max) alertes.push(`rien de prévu de ${avant.max} à ${t[i].min} g`);
    if (t[i].min < avant.max) alertes.push(`les tranches ${avant.min}–${avant.max} g et ${t[i].min}–${t[i].max ?? "∞"} g se chevauchent`);
  }
  return alertes;
}

export const libelleGn = (format: string | null, profondeur: number | null) => (format ? `GN ${format}${profondeur ? ` · ${profondeur} mm` : ""}` : "Hors GN (individuel)");
export const grammes = (g: number) => (g >= 1000 ? `${(g / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} kg` : `${Math.round(g).toLocaleString("fr-FR")} g`);

export type ContenantCalcul = { id: number; libelle: string; collectif: boolean; poidsMin: number | null; poidsMax: number | null };

/**
 * Répartit un poids dans les contenants d'un modèle : les plus grands bacs remplis au maximum,
 * puis le plus petit bac qui contient le reste. Contenant individuel : un par portion.
 */
export function repartir(poids: number, portions: number, grammage: number, contenants: ContenantCalcul[]): { c: ContenantCalcul; poids: number; nb: number }[] {
  if (poids <= 0) return [];
  const coll = contenants.filter((c) => c.collectif);
  if (!coll.length) {
    const ind = contenants[0];
    return ind ? [{ c: ind, poids: Math.round(grammage), nb: portions }] : [];
  }
  const tries = [...coll].sort((a, b) => (b.poidsMax ?? Infinity) - (a.poidsMax ?? Infinity));
  const res: { c: ContenantCalcul; poids: number; nb: number }[] = [];
  let reste = poids;
  let garde = 0;
  while (reste > 0.5 && garde++ < 10000) {
    const grand = tries[0];
    if (grand.poidsMax === null || reste <= grand.poidsMax) {
      const petit = [...tries].reverse().find((c) => c.poidsMax === null || c.poidsMax >= reste) ?? grand;
      res.push({ c: petit, poids: reste, nb: 1 });
      break;
    }
    res.push({ c: grand, poids: grand.poidsMax, nb: 1 });
    reste -= grand.poidsMax;
  }
  // Regroupe les bacs identiques (même contenant, même poids)
  const m = new Map<string, { c: ContenantCalcul; poids: number; nb: number }>();
  for (const r of res) {
    const k = `${r.c.id}|${Math.round(r.poids)}`;
    const x = m.get(k);
    if (x) x.nb += 1; else m.set(k, { ...r });
  }
  return [...m.values()];
}

