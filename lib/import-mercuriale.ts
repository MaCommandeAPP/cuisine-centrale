// Import d'une mercuriale (tarif fournisseur) depuis un fichier Excel (.xlsx) ou CSV.
// Lecture du fichier, reconnaissance des colonnes, rapprochement avec le catalogue produits.
import ExcelJS from "exceljs";

import { CHAMPS_IMPORT, type ChampImport, type Correspondance } from "./champs-mercuriale";
export { CHAMPS_IMPORT, type ChampImport, type Correspondance };

export const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();

/** Lit la première feuille d'un .xlsx ou un fichier CSV / texte (séparateur ; , ou tabulation). */
export async function lireTableau(nom: string, donnees: ArrayBuffer): Promise<string[][]> {
  if (/\.xlsx$/i.test(nom)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(donnees);
    const ws = wb.worksheets.find((w) => w.actualRowCount > 0) ?? wb.worksheets[0];
    if (!ws) return [];
    const lignes: string[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const l: string[] = [];
      for (let c = 1; c <= row.cellCount; c++) l.push(texteCellule(row.getCell(c).value));
      lignes.push(l);
    });
    return nettoyer(lignes);
  }
  if (/\.xls$/i.test(nom)) throw new Error("Ancien format .xls : dans Excel, faites « Enregistrer sous » au format .xlsx ou CSV.");
  let texte = new TextDecoder("utf-8").decode(donnees);
  // Fichier CSV enregistré par Excel en Windows-1252 : on le relit dans ce codage
  if (texte.includes("\uFFFD")) texte = new TextDecoder("windows-1252").decode(donnees);
  return nettoyer(lireCsv(texte.replace(/^\uFEFF/, "")));
}

function texteCellule(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return v;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("result" in v && v.result !== undefined) return texteCellule(v.result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("text" in v) return String(v.text);
  }
  return String(v);
}

function lireCsv(texte: string): string[][] {
  const premiere = texte.split(/\r?\n/, 1)[0] ?? "";
  const sep = [";", "\t", ","].map((s) => [s, premiere.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const lignes: string[][] = [];
  let l: string[] = [], champ = "", guillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guillemets) {
      if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; }
      else if (c === '"') guillemets = false;
      else champ += c;
    } else if (c === '"') guillemets = true;
    else if (c === sep) { l.push(champ); champ = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && texte[i + 1] === "\n") i++; l.push(champ); lignes.push(l); l = []; champ = ""; }
    else champ += c;
  }
  if (champ || l.length) { l.push(champ); lignes.push(l); }
  return lignes;
}

const nettoyer = (lignes: string[][]) => lignes.map((l) => l.map((c) => c.trim())).filter((l) => l.some((c) => c !== ""));

/** Ligne d'en-tête : la première des 10 premières lignes qui contient le plus de noms de colonnes connus. */
export function ligneEntete(lignes: string[][]) {
  let meilleure = 0, score = -1;
  lignes.slice(0, 10).forEach((l, i) => {
    const s = l.filter((c) => c && CHAMPS_IMPORT.some((ch) => ch.mots.some((m) => norm(c) === m || norm(c).startsWith(m + " ")))).length;
    if (s > score) { score = s; meilleure = i; }
  });
  return meilleure;
}

/** Correspondance automatique colonnes -> champs (l'utilisateur peut la corriger). */
export function detecterColonnes(entetes: string[]): Correspondance {
  const res: Correspondance = {};
  const prises = new Set<number>();
  // Passage 1 : égalité exacte ; passage 2 : début ou contenu
  for (const passe of [0, 1]) {
    for (const ch of CHAMPS_IMPORT) {
      if (res[ch.cle] !== undefined) continue;
      for (const mot of ch.mots) {
        const i = entetes.findIndex((e, j) => !prises.has(j) && e && (passe === 0 ? norm(e) === mot : norm(e).startsWith(mot + " ") || (mot.length > 3 && norm(e).includes(mot))));
        if (i >= 0) { res[ch.cle] = i; prises.add(i); break; }
      }
    }
  }
  return res;
}

/** « 12,50 € », « 1 234,5 », « 12.5 » -> nombre */
export function nombre(t?: string): number | null {
  if (!t) return null;
  let s = t.replace(/[€$%\s\u00a0\u202f]/g, "").replace(/(HT|TTC)$/i, "");
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Unité et quantité en unité de base (g, ml, pièce) d'après « carton 5 kg », « 6 x 1 L », « 2,5kg », « 12 pièces »… */
export function quantiteBase(texte?: string, qte?: number | null, unite?: string): { uniteBase: string; qte: number } | null {
  const u = (x: string) => {
    const n = norm(x);
    if (/^(kg|kilo|kilos|kilogrammes?)$/.test(n)) return { b: "g", f: 1000 };
    if (/^(g|gr|grammes?)$/.test(n)) return { b: "g", f: 1 };
    if (/^(l|litres?|lt)$/.test(n)) return { b: "ml", f: 1000 };
    if (/^(cl)$/.test(n)) return { b: "ml", f: 10 };
    if (/^(ml)$/.test(n)) return { b: "ml", f: 1 };
    if (/^(p|pc|pcs|pce|pces|pieces?|u|un|unites?|portions?|pots?|boites?|sachets?|barquettes?)$/.test(n)) return { b: "pièce", f: 1 };
    return null;
  };
  if (qte && unite && u(unite)) { const x = u(unite)!; return { uniteBase: x.b, qte: qte * x.f }; }
  if (texte) {
    const t = texte.replace(/,/g, ".");
    const m = t.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*([a-zA-Zéèû]+)/);
    if (m && u(m[3])) { const x = u(m[3])!; return { uniteBase: x.b, qte: Number(m[1]) * Number(m[2]) * x.f }; }
    const s = t.match(/(\d+(?:\.\d+)?)\s*([a-zA-Zéèû]+)/g);
    if (s) for (const p of s) { const r = p.match(/(\d+(?:\.\d+)?)\s*([a-zA-Zéèû]+)/)!; if (u(r[2])) { const x = u(r[2])!; return { uniteBase: x.b, qte: Number(r[1]) * x.f }; } }
  }
  if (qte && !unite) return null;
  return null;
}

export type LigneImport = {
  n: number; // numéro de ligne dans le fichier
  nom: string; reference?: string; ean?: string; fournisseur?: string; famille?: string; origine?: string; conditionnement?: string;
  prix?: number | null; tva?: number | null; quantite?: { uniteBase: string; qte: number } | null;
};

/** Lignes du fichier -> lignes d'import (selon la correspondance des colonnes) */
export function extraireLignes(lignes: string[][], debut: number, c: Correspondance): LigneImport[] {
  const v = (l: string[], k: ChampImport) => (c[k] !== undefined ? (l[c[k]!] ?? "").trim() : "");
  return lignes.slice(debut).map((l, i) => {
    const conditionnement = v(l, "conditionnement") || undefined;
    const quantite = quantiteBase(conditionnement, nombre(v(l, "qte")), v(l, "unite") || undefined)
      ?? (v(l, "qte") && !v(l, "unite") ? quantiteBase(`${v(l, "qte")}`) : null)
      ?? quantiteBase(v(l, "nom"));
    let prix = nombre(v(l, "prix"));
    const pu = nombre(v(l, "prixUnitaire"));
    if (prix === null && pu !== null && quantite) prix = Math.round(pu * (quantite.uniteBase === "pièce" ? quantite.qte : quantite.qte / 1000) * 100) / 100;
    return {
      n: debut + i + 1, nom: v(l, "nom"), reference: v(l, "reference") || undefined, ean: v(l, "ean").replace(/\s/g, "") || undefined,
      fournisseur: v(l, "fournisseur") || undefined, famille: v(l, "famille") || undefined, origine: v(l, "origine") || undefined,
      conditionnement, prix, tva: nombre(v(l, "tva")), quantite,
    };
  });
}
