// Import du journal de paie : colonnes, lignes par salarié et rapprochement, sans base de données (utilisé aussi par l'écran d'import).
import { motsDuNom } from "./lecture-calcul";

export const CHAMPS_PAIE = [
  { cle: "nom", libelle: "Nom du salarié", mots: ["nom et prenom", "nom prenom", "salarie", "nom du salarie", "nom", "employe", "collaborateur"] },
  { cle: "prenom", libelle: "Prénom (si à part)", mots: ["prenom"] },
  { cle: "brut", libelle: "Salaire brut", mots: ["total brut", "salaire brut", "brut total", "montant brut", "brut"] },
  { cle: "charges", libelle: "Charges patronales", mots: ["total charges patronales", "charges patronales", "cotisations patronales", "total cotisations patronales", "part patronale", "charges employeur", "cotisations employeur", "patronal"] },
  { cle: "cout", libelle: "Coût total (si pas de charges)", mots: ["cout total employeur", "cout employeur", "cout total", "cout global", "total employeur"] },
  { cle: "heures", libelle: "Heures (facultatif)", mots: ["heures payees", "heures travaillees", "total heures", "nb heures", "nombre d heures", "heures"] },
] as const;
export type ChampPaie = (typeof CHAMPS_PAIE)[number]["cle"];
export type ColonnesPaie = Partial<Record<ChampPaie, number>>;
export type LignePaieLue = { nom: string; brut: number; charges: number; heures: number | null };

const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const arrondi = (n: number) => Math.round(n * 100) / 100;
/** « 1 234,56 € », « 1.234,56 », « 1234.56 », « 120,00- » ; NaN si ce n'est pas un nombre, null si la case est vide. */
function montant(t: string | undefined): number | null {
  let s = (t ?? "").replace(/[\s\u00a0\u202f€'’]/g, "").replace(/\u2212/g, "-");
  if (!s || s === "-") return null;
  if (s.endsWith("-")) s = `-${s.slice(0, -1)}`;
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  return Number(s);
}

/** Reconnaît les colonnes d'une ligne d'en-tête ; un cumul annuel n'est jamais pris pour le montant du mois. */
export function colonnesPaie(entetes: string[]): ColonnesPaie {
  const noms = entetes.map(norm), res: ColonnesPaie = {}, prises = new Set<number>();
  for (const exact of [true, false]) for (const { cle, mots } of CHAMPS_PAIE) {
    if (res[cle] !== undefined) continue;
    for (const mot of mots) {
      const i = noms.findIndex((n, j) => n && !prises.has(j) && !/\b(cumul|cumule|annuel|abattu|plafond|taux|matricule|sup|supp|supplementaires|absence)\b/.test(n) && (exact ? n === mot : ` ${n} `.includes(` ${mot} `)));
      if (i >= 0) { res[cle] = i; prises.add(i); break; }
    }
  }
  return res;
}

/** Ligne d'en-tête : celle des 20 premières où l'on reconnaît le plus de colonnes. */
export function entetePaie(tableau: string[][]): { ligne: number; colonnes: ColonnesPaie } {
  let res = { ligne: 0, colonnes: {} as ColonnesPaie };
  tableau.slice(0, 20).forEach((l, i) => { const c = colonnesPaie(l); if (Object.keys(c).length > Object.keys(res.colonnes).length) res = { ligne: i, colonnes: c }; });
  return res;
}

/** Une ligne par salarié : les totaux sont écartés, les lignes d'une même personne additionnées. */
export function lignesPaie(lignes: string[][], c: ColonnesPaie): { lignes: LignePaieLue[]; erreurs: string[] } {
  if (c.nom === undefined || c.brut === undefined || (c.charges === undefined && c.cout === undefined)) return { lignes: [], erreurs: ["Indiquez les colonnes du nom, du brut, et des charges patronales ou du coût total."] };
  const parNom = new Map<string, LignePaieLue>(), erreurs: string[] = [];
  for (const l of lignes) {
    const nom = [l[c.nom], c.prenom === undefined ? "" : l[c.prenom]].filter(Boolean).join(" ").trim();
    if (!nom || /^(sous )?(total|totaux)\b/.test(norm(nom))) continue;
    const brut = montant(l[c.brut]), charges = c.charges === undefined ? null : montant(l[c.charges]), cout = c.cout === undefined ? null : montant(l[c.cout]), heures = c.heures === undefined ? null : montant(l[c.heures]);
    if (brut === null && charges === null && cout === null) continue;
    if ([brut, charges, cout, heures].some((n) => Number.isNaN(n))) { erreurs.push(`Un montant de ${nom} n'est pas un nombre.`); continue; }
    if (charges === null && cout === null) { erreurs.push(`Les charges patronales de ${nom} manquent.`); continue; }
    const cle = [...motsDuNom(nom)].sort().join(" "), e = parNom.get(cle) ?? { nom, brut: 0, charges: 0, heures: null };
    e.brut = arrondi(e.brut + (brut ?? 0));
    e.charges = arrondi(e.charges + (charges ?? cout! - (brut ?? 0)));
    if (heures !== null) e.heures = arrondi((e.heures ?? 0) + heures);
    parNom.set(cle, e);
  }
  return { lignes: [...parNom.values()], erreurs };
}

/** Salarié du site qui correspond à chaque nom : mêmes mots dans n'importe quel ordre, à défaut un nom contenu dans l'autre s'il est le seul. */
export function rapprocherSalaries(noms: string[], salaries: { id: number; nom: string }[]): (number | null)[] {
  const contient = (a: string[], b: string[]) => b.every((x) => a.includes(x));
  const n = noms.map(motsDuNom), s = salaries.map((x) => motsDuNom(x.nom));
  const exact = n.map((a) => { const l = s.flatMap((b, i) => (a.length === b.length && contient(a, b) ? [i] : [])); return l.length === 1 ? l[0] : null; });
  const libresN = n.map((_, i) => i).filter((i) => exact[i] === null), libresS = s.map((_, i) => i).filter((i) => !exact.includes(i));
  const proche = (i: number, j: number) => contient(n[i], s[j]) || contient(s[j], n[i]);
  return n.map((_, i) => {
    if (exact[i] !== null) return salaries[exact[i]!].id;
    const candidats = libresS.filter((j) => proche(i, j));
    return candidats.length === 1 && libresN.filter((k) => proche(k, candidats[0])).length === 1 ? salaries[candidats[0]].id : null;
  });
}
