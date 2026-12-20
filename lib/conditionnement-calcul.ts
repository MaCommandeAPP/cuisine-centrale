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

/** Règles proposées au départ (modifiables) : poids total à conditionner par client et par plat. */
export const REGLES_DEFAUT: { composante: string | null; min: number; max: number | null; format: string | null; profondeur: number | null }[] = [
  { composante: null, min: 0, max: 80, format: "1/9", profondeur: 65 },
  { composante: null, min: 80, max: 300, format: "1/6", profondeur: 65 },
  { composante: null, min: 300, max: 700, format: "1/4", profondeur: 65 },
  { composante: null, min: 700, max: 1200, format: "1/3", profondeur: 65 },
  { composante: null, min: 1200, max: 2000, format: "1/2", profondeur: 65 },
  { composante: null, min: 2000, max: 4000, format: "1/1", profondeur: 65 },
  { composante: null, min: 4000, max: 7000, format: "1/1", profondeur: 100 },
  { composante: "Fromage / laitage", min: 0, max: null, format: null, profondeur: null },
  { composante: "Pain", min: 0, max: null, format: null, profondeur: null },
];

/** Contenance utile approximative d'un bac (litres), parois et bord déduits. */
export function contenance(longueur: number, largeur: number, profondeur: number) {
  return Math.max(0, ((longueur - 30) * (largeur - 30) * (profondeur - 5)) / 1e6);
}

export type Regle = { id: number; composante: string | null; min: number; max: number | null; format: string | null; profondeur: number | null };
export type Choix = {
  regle: Regle | null; // null : aucune règle ne couvre ce poids
  format: string | null; profondeur: number | null;
  bacs: number; // nombre de bacs (0 si conditionnement individuel ou sans règle)
  parBac: number; // poids par bac (g)
  hors: "SANS_REGLE" | "INDIVIDUEL" | null;
};

/** Règles qui s'appliquent à une composante : les siennes si elle en a, sinon les règles générales. */
export function reglesPour(regles: Regle[], composante: string) {
  const propres = regles.filter((r) => r.composante === composante);
  return (propres.length ? propres : regles.filter((r) => !r.composante)).sort((a, b) => a.min - b.min);
}

/**
 * Choisit le conditionnement d'un poids (g) : la tranche min ≤ poids < max.
 * Au-delà de la dernière tranche, le poids est réparti en plusieurs bacs du plus grand format, sans dépasser son maximum.
 */
export function choisirGn(regles: Regle[], composante: string, poids: number): Choix {
  const liste = reglesPour(regles, composante);
  const p = Math.max(0, poids);
  const r = liste.find((x) => p >= x.min && (x.max === null || p < x.max));
  if (r) {
    if (!r.format) return { regle: r, format: null, profondeur: null, bacs: 0, parBac: p, hors: "INDIVIDUEL" };
    return { regle: r, format: r.format, profondeur: r.profondeur, bacs: 1, parBac: p, hors: null };
  }
  const plusGrande = liste.filter((x) => x.max !== null && x.format).sort((a, b) => b.max! - a.max!)[0];
  if (plusGrande && p >= plusGrande.max!) {
    const bacs = Math.ceil(p / plusGrande.max!);
    return { regle: plusGrande, format: plusGrande.format, profondeur: plusGrande.profondeur, bacs, parBac: p / bacs, hors: null };
  }
  return { regle: null, format: null, profondeur: null, bacs: 0, parBac: p, hors: "SANS_REGLE" };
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
