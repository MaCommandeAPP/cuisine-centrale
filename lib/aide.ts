// Tchat d'aide : retrouve la fiche qui répond à une question et le lien vers la page concernée.
// Sans IA ni service extérieur : tout se calcule ici, d'après les fiches de lib/aide-fiches.ts.
import { FICHES_AIDE, SUGGESTIONS, type FicheAide, type PublicAide } from "./aide-fiches";
import type { AppModule } from "./apps";

export type PageAide = { titre: string; href: string };

export const fichesPour = (p: PublicAide) => FICHES_AIDE.filter((f) => f.publics.includes(p));
/** Questions proposées : d'abord celles de la page affichée, puis les plus courantes. */
export function suggestionsPour(p: PublicAide, ici: PageAide | null = null): string[] {
  const fiches = fichesPour(p), dePage = ici ? fiches.filter((f) => pageDeFiche(f, [ici])) : [];
  const courantes = SUGGESTIONS[p].flatMap((id) => fiches.filter((f) => f.id === id));
  return [...new Set([...dePage.slice(0, 2), ...courantes])].slice(0, 4).map((f) => f.question);
}

/* ----- Pages ouvertes à la personne ----- */

/** Pages des apps de la personne, pour les liens du tchat (sans les noms de sites ni les compteurs). */
export function pagesAide(apps: AppModule[]): PageAide[] {
  const vues = new Map<string, PageAide>();
  for (const a of apps) for (const p of a.pages) {
    if (/^\/gestion\/\d+$/.test(p.href) || vues.has(p.href)) continue; // « GES-0001 · nom du site »
    vues.set(p.href, { titre: p.titre.replace(/ \(\d+\)$/, ""), href: p.href });
  }
  return [...vues.values()];
}

export function pageDeFiche(f: FicheAide, pages: PageAide[]): PageAide | null {
  if (!f.page) return null;
  const motif = new RegExp(`^${f.page.replace(/:id/g, "[^/]+")}$`);
  return pages.find((p) => motif.test(p.href)) ?? null;
}

/* ----- Réponses toutes prêtes ----- */

const VIDES = new Set("a ai au aux avec avoir ca ce ces cet cette comment combien dans de des dois doit donc du elle en est et etre faire fait faut il ils j je l la le les leur ma mais me mes mettre mon n ne nos notre nous on ou par pas peut peux plus pour pourquoi pouvez puis qu quand que quel quelle quelles quels qui quoi s sa se ses si son sont sur t te tu un une utiliser veux voir vos votre vous y bonjour bonsoir merci svp plait stp salut beaucoup tout monde est-ce possible".split(" "));
const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe");
// « un avoir » (la facture) n'est pas le verbe « avoir », trop courant pour être cherché
const mots = (s: string) => sansAccent(s).replace(/\b(un|d|l) avoir\b/g, "avoirs").split(/[^a-z0-9]+/).filter((m) => m.length > 1 && !VIDES.has(m));
/** Une seule faute de frappe : lettre en trop, oubliée, remplacée, ou deux lettres inversées (« comande », « livriason »). */
function uneFaute(a: string, b: string) {
  [a, b] = [a.replace(/s$/, ""), b.replace(/s$/, "")];
  if (a.length > b.length) [a, b] = [b, a];
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  // Une lettre remplacée ne compte que dans un mot long : « coupe » n'est pas « coûte »
  return (a.length > 5 && a.slice(i + 1) === b.slice(i + 1)) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
/** « facturer », « factures », « facturation » se rejoignent : même début, à la terminaison près. */
function memeMot(a: string, b: string) {
  if (a === b) return true;
  const n = Math.min(a.length, b.length);
  if (n < 4) return false;
  if (n >= 5 && uneFaute(a, b)) return true;
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  return i >= 4 && i >= Math.max(a.length, b.length) * 0.6 && Math.max(a.length, b.length) - i <= 5;
}

const index = new Map(FICHES_AIDE.map((f) => [f.id, { question: mots(f.question), autres: mots(f.mots), reponse: mots(f.reponse) }]));

/** Fiches qui répondent le mieux à une question, la meilleure d'abord. Liste vide : rien d'assez proche. */
export function chercherFiches(question: string, p: PublicAide, ici: PageAide | null = null): FicheAide[] {
  const demandes = [...new Set(mots(question))].slice(0, 30);
  if (!demandes.length) return [];
  const fiches = fichesPour(p);
  const poidsDans = (m: string, f: FicheAide) => {
    const i = index.get(f.id)!, dans = (l: string[]) => (l.includes(m) ? 1 : l.some((x) => memeMot(m, x)) ? 0.9 : 0);
    return Math.max(3 * dans(i.question), 2.5 * dans(i.autres), dans(i.reponse));
  };
  const scores = new Map(fiches.map((f) => [f.id, 0]));
  for (const m of demandes) {
    const poids = fiches.map((f) => [f.id, poidsDans(m, f)] as const).filter(([, x]) => x > 0);
    const rarete = Math.log(1 + fiches.length / Math.max(1, poids.length)); // un mot présent partout ne départage rien
    for (const [id, x] of poids) scores.set(id, scores.get(id)! + x * rarete);
  }
  // À égalité ou presque, la page affichée départage
  if (ici) for (const f of fiches) if (scores.get(f.id)! > 0 && pageDeFiche(f, [ici])) scores.set(f.id, scores.get(f.id)! * 1.25);
  // Un mot seul (« livraison ») ne peut pas peser autant qu'une phrase
  const seuil = (demandes.length === 1 ? 1.4 : 2.2) * Math.log(1 + fiches.length / 4);
  const classees = fiches.filter((f) => scores.get(f.id)! >= seuil).sort((a, b) => scores.get(b.id)! - scores.get(a.id)!);
  return classees.filter((f) => scores.get(f.id)! >= scores.get(classees[0].id)! * 0.55).slice(0, 3);
}

const POLITESSES: [RegExp, string][] = [
  [/^(merci|super|parfait|ok|d accord|top|genial|nickel)\b/, "Avec plaisir. Posez-moi une autre question si besoin."],
  [/^(bonjour|bonsoir|salut|coucou|hello)\b/, "Bonjour ! Que cherchez-vous à faire ? Écrivez votre question, ou choisissez un sujet :"],
  [/^(au revoir|bonne journee|bonne soiree|a bientot)\b/, "Au revoir, et bon service !"],
];

export type ReponseAide = { texte: string; autres: string[] };

/** La fiche la plus proche, le lien vers sa page et les autres sujets possibles. */
export function repondre(question: string, p: PublicAide, pages: PageAide[], ici: PageAide | null = null): ReponseAide {
  const [f, ...suite] = chercherFiches(question, p, ici);
  if (!f) {
    const brut = sansAccent(question).replace(/[^a-z]+/g, " ").trim(), poli = POLITESSES.find(([m]) => m.test(brut));
    // « Bonjour, … » suivi d'une question restée sans réponse n'est pas une simple politesse
    if (poli && !mots(question).filter((m) => !poli[0].test(m)).length) return { texte: poli[1], autres: poli[1].endsWith(":") ? suggestionsPour(p, ici) : [] };
    return { texte: "Je n'ai pas trouvé la réponse à cette question. Essayez avec d'autres mots, ou choisissez un de ces sujets :", autres: suggestionsPour(p, ici) };
  }
  const page = pageDeFiche(f, pages);
  return { texte: `**${f.question}**\n\n${f.reponse}${page && page.href !== ici?.href ? `\n\n[Ouvrir « ${page.titre} »](${page.href})` : ""}`, autres: suite.map((x) => x.question) };
}
