// Accueil du siège : périodes, comparaisons, totaux de plusieurs sites et suivi des saisies.
// Fichier sans dépendance serveur : utilisé aussi par les composants client et par les tests.

export const PERIODES = [{ cle: "mois", libelle: "Mois" }, { cle: "trimestre", libelle: "Trimestre" }, { cle: "annee", libelle: "Année" }] as const;
export type Periode = (typeof PERIODES)[number]["cle"];
export const COMPARAISONS = [{ cle: "avant", libelle: "la période précédente" }, { cle: "n1", libelle: "l'année précédente" }, { cle: "budget", libelle: "le budget" }, { cle: "aucune", libelle: "rien" }] as const;
export type Comparaison = (typeof COMPARAISONS)[number]["cle"];
export const periodeValide = (x?: string): Periode => PERIODES.find((p) => p.cle === x)?.cle ?? "mois";
export const comparaisonValide = (x?: string): Comparaison => COMPARAISONS.find((c) => c.cle === x)?.cle ?? "avant";

const decaler = (mois: string, n: number) => { const [a, m] = mois.split("-").map(Number); return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7); };
const ecart = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5));

/** Mois analysés, du début du mois, du trimestre ou de l'année jusqu'au mois choisi. */
export function bornesPeriode(mois: string, periode: Periode): { debut: string; fin: string } {
  const m = Number(mois.slice(5)), depuis = periode === "annee" ? m - 1 : periode === "trimestre" ? (m - 1) % 3 : 0;
  return { debut: decaler(mois, -depuis), fin: mois };
}

/** Mois auxquels on compare : juste avant et de même durée, ou les mêmes un an plus tôt (toujours pour une année : janvier se compare à janvier). Null : pas de période à analyser. */
export function bornesComparaison(b: { debut: string; fin: string }, c: Comparaison, periode: Periode): { debut: string; fin: string } | null {
  if (c === "n1" || (c === "avant" && periode === "annee")) return { debut: decaler(b.debut, -12), fin: decaler(b.fin, -12) };
  if (c === "avant") { const n = ecart(b.debut, b.fin) + 1; return { debut: decaler(b.debut, -n), fin: decaler(b.debut, -1) }; }
  return null;
}

/* ----- Sites affichés ----- */

type SiteFiltre = { id: number; type: string; directeurId: number | null };
/** Filtre de l'accueil : « s:3 » un site, « t:EHPAD » un type, « d:7 » le secteur d'un directeur, « d:0 » les sites suivis par le siège. */
export function sitesDuFiltre<T extends SiteFiltre>(sites: T[], filtre?: string): T[] {
  const [genre, valeur] = [(filtre ?? "").slice(0, 2), (filtre ?? "").slice(2)];
  const l = genre === "s:" ? sites.filter((s) => s.id === Number(valeur)) : genre === "t:" ? sites.filter((s) => s.type === valeur)
    : genre === "d:" ? sites.filter((s) => (s.directeurId ?? 0) === Number(valeur)) : sites;
  // Site suspendu ou directeur changé depuis : on revient à tous les sites
  return l.length ? l : sites;
}

/* ----- Totaux ----- */

/** Ce que l'accueil lit dans l'analyse d'un site (lib/gestion.ts, analyseSite). */
export type AnalyseLue = {
  repas: number; ventesHT: number; denrees: number; personnel: number; fraisHT: number; etp: number;
  egalim: { total: number; durable: number; bio: number }; budget: Record<"VENTES" | "DENREES" | "PERSONNEL" | "FRAIS", number | null>;
};
export type Totaux = {
  repas: number; ca: number; denrees: number; personnel: number; frais: number; etp: number; resultat: number;
  coutRepas: number | null; denreesRepas: number | null; partPersonnel: number | null; egalim: number | null; bio: number | null;
};
export function totaliser(l: AnalyseLue[]): Totaux {
  const s = (f: (a: AnalyseLue) => number) => l.reduce((t, a) => t + f(a), 0);
  const repas = s((a) => a.repas), ca = s((a) => a.ventesHT), denrees = s((a) => a.denrees), personnel = s((a) => a.personnel), frais = s((a) => a.fraisHT);
  const cout = denrees + personnel + frais, achats = s((a) => a.egalim.total);
  return {
    repas, ca, denrees, personnel, frais, etp: s((a) => a.etp), resultat: ca - cout,
    coutRepas: repas ? cout / repas : null, denreesRepas: repas ? denrees / repas : null, partPersonnel: ca ? (personnel / ca) * 100 : null,
    egalim: achats ? (s((a) => a.egalim.durable) / achats) * 100 : null, bio: achats ? (s((a) => a.egalim.bio) / achats) * 100 : null,
  };
}

/** Budget de la période, poste par poste ; un poste n'a de total que si tous les sites ont le leur. */
export function totaliserBudget(l: AnalyseLue[]) {
  const poste = (p: keyof AnalyseLue["budget"]) => (l.length && l.every((a) => a.budget[p] !== null) ? l.reduce((t, a) => t + a.budget[p]!, 0) : null);
  const ca = poste("VENTES"), denrees = poste("DENREES"), personnel = poste("PERSONNEL"), frais = poste("FRAIS");
  return { ca, denrees, personnel, frais, resultat: ca !== null && denrees !== null && personnel !== null && frais !== null ? ca - denrees - personnel - frais : null };
}

export type Ecart = { valeur: number; ton: "bon" | "mauvais" | "neutre" };
/**
 * Écart affiché sous un chiffre. « pourcent » : variation relative ; « ecart » : simple différence (montant ou points).
 * `mieux` dit dans quel sens le chiffre s'améliore ; un écart qui s'arrondit à zéro reste neutre.
 */
export function ecartAvec(valeur: number | null, reference: number | null, mode: "pourcent" | "ecart", mieux: "hausse" | "baisse" | null): Ecart | null {
  if (valeur === null || reference === null || (mode === "pourcent" && reference === 0)) return null;
  const v = mode === "pourcent" ? ((valeur - reference) / Math.abs(reference)) * 100 : valeur - reference;
  const nul = Math.abs(v) < 0.05;
  return { valeur: nul ? 0 : v, ton: nul || !mieux ? "neutre" : v > 0 === (mieux === "hausse") ? "bon" : "mauvais" };
}

/* ----- Blocs de l'accueil ----- */

export const BLOCS_SIEGE = [
  { cle: "taches", libelle: "À traiter" },
  { cle: "chiffres", libelle: "Chiffres clés" },
  { cle: "evolution", libelle: "Évolution sur 12 mois" },
  { cle: "surveiller", libelle: "Sites à surveiller" },
  { cle: "sites", libelle: "Tableau des sites" },
  { cle: "referentiel", libelle: "Clients et fiches" },
] as const;
export type BlocSiege = (typeof BLOCS_SIEGE)[number]["cle"];
export const COOKIE_BLOCS = "siege_masques";
/** Blocs masqués, retenus dans le navigateur ; un nom inconnu est ignoré. */
export const blocsMasques = (cookie?: string): BlocSiege[] => (cookie ?? "").split(".").filter((x): x is BlocSiege => BLOCS_SIEGE.some((b) => b.cle === x));

/* ----- Suivi des saisies ----- */

export type EtatSaisie = "fait" | "partiel" | "attente" | "manque" | "sans";
export type Saisie = { etat: EtatSaisie; texte: string; page: string };
/** Avancement d'un site : part des saisies attendues qui sont faites. Null si aucun module de saisie n'est ouvert. */
export function avancement(l: Saisie[]): number | null {
  const attendues = l.filter((x) => x.etat !== "sans" && x.etat !== "attente");
  return attendues.length ? Math.round((attendues.filter((x) => x.etat === "fait").length / attendues.length) * 100) : null;
}
/** Message prêt à envoyer au responsable du site ; null si rien ne manque. */
export function messageRelance(site: { nom: string; responsable: string | null }, mois: string, manques: string[], limite: string | null): string | null {
  if (!manques.length) return null;
  return [`Bonjour${site.responsable ? ` ${site.responsable}` : ""},`, "", `Pour ${site.nom}, il reste à saisir en ${mois} :`, ...manques.map((m) => `- ${m}`), "", limite ? `Date limite des saisies : ${limite}.` : "Merci de compléter dès que possible.", "Merci."].join("\n");
}
