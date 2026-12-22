// Compte du mois : calculs sans base de données (utilisés aussi par le formulaire de facture côté navigateur).

export const GROUPES_FRAIS = [
  { code: "TRANSPORTS", libelle: "Transports" },
  { code: "GENERAUX", libelle: "Frais généraux" },
  { code: "FINANCIERS", libelle: "Frais financiers" },
  { code: "GESTION", libelle: "Frais de gestion" },
] as const;
export type GroupeFrais = (typeof GROUPES_FRAIS)[number]["code"];
export const groupeValide = (g: string | null | undefined): GroupeFrais => GROUPES_FRAIS.find((x) => x.code === g)?.code ?? "GENERAUX";

/** Lignes du compte, dans l'ordre d'affichage. Les ventes sont positives, les charges négatives. */
export const POSTES_COMPTE = [
  { code: "VENTES", libelle: "Ventes" },
  { code: "DENREES", libelle: "Denrées" },
  { code: "PERSONNEL", libelle: "Personnel" },
  ...GROUPES_FRAIS,
] as const;
export type PosteCompte = (typeof POSTES_COMPTE)[number]["code"];

/** Chiffres N-1 que l'on peut saisir ou importer : l'activité, puis chaque ligne du compte. */
export const POSTES_REFERENCE = [{ code: "JOURS", libelle: "Jours servis" }, { code: "REPAS", libelle: "Repas" }, ...POSTES_COMPTE] as const;

type ProvisionCalc = { moisDebut: string; moisFin: string | null; soldes: { mois: string }[] };
/** La provision couvre ce mois, qu'elle soit soldée ou non. */
export const provisionCouvre = (p: ProvisionCalc, mois: string) => p.moisDebut <= mois && (p.moisFin === null || mois <= p.moisFin);
/** La provision compte dans ce mois : elle le couvre et n'a pas été soldée. */
export const provisionActive = (p: ProvisionCalc, mois: string) => provisionCouvre(p, mois) && !p.soldes.some((s) => s.mois === mois);

export type LigneCompte = { libelle: string; fdm: number; compte: number | null };
export type Mouvements = { jours: number; repas: number; postes: Record<PosteCompte, LigneCompte[]>; vide: boolean };
export type Colonnes = { n1: number | null; fdm: number | null; compte: number | null };
export type LigneAffichee = Colonnes & { libelle: string };

const somme = (l: number[]) => l.reduce((t, x) => t + x, 0);
const sommeOuVide = (l: (number | null)[]) => (l.every((x) => x === null) ? null : somme(l.map((x) => x ?? 0)));

/**
 * Compte à trois colonnes. N-1 : le chiffre saisi ou importé pour la ligne s'il existe (le détail par rubrique n'est
 * alors pas connu), sinon ce que l'application a enregistré l'an dernier.
 */
export function construireCompte(m: Mouvements, avant: Mouvements, reference: Map<string, number>) {
  const postes = POSTES_COMPTE.map(({ code, libelle }) => {
    const ref = reference.get(code); // « || 0 » plus bas : évite d'afficher « -0 € »
    const signe = code === "VENTES" ? 1 : -1;
    const hier = ref !== undefined || avant.vide ? [] : avant.postes[code];
    const noms = [...new Set([...m.postes[code], ...hier].map((l) => l.libelle))];
    const lignes: LigneAffichee[] = noms.map((nom) => {
      const a = m.postes[code].find((l) => l.libelle === nom), b = hier.find((l) => l.libelle === nom);
      return { libelle: nom, n1: b?.fdm ?? null, fdm: a?.fdm ?? null, compte: a?.compte ?? null };
    });
    return {
      code, libelle, lignes,
      n1: ref !== undefined ? signe * ref || 0 : avant.vide ? null : somme(hier.map((l) => l.fdm)),
      fdm: somme(m.postes[code].map((l) => l.fdm)),
      compte: sommeOuVide(m.postes[code].map((l) => l.compte)),
    };
  });
  const total = (charges: boolean) => {
    const l = postes.filter((p) => !charges || p.code !== "VENTES");
    return { n1: sommeOuVide(l.map((p) => p.n1)), fdm: somme(l.map((p) => p.fdm)), compte: sommeOuVide(l.map((p) => p.compte)) };
  };
  const jours1 = reference.get("JOURS") ?? (avant.vide ? null : avant.jours), repas1 = reference.get("REPAS") ?? (avant.vide ? null : avant.repas);
  return { postes, depenses: total(true), resultat: total(false), jours: { n1: jours1, fdm: m.jours }, repas: { n1: repas1, fdm: m.repas } };
}
export type Compte = ReturnType<typeof construireCompte>;

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
const nombre = (t: string) => {
  const s = t.replace(/[\s\u00a0\u202f€]/g, "").replace(/\u2212/g, "-").replace(",", ".");
  return s === "" || s === "-" ? null : Number(s);
};

/**
 * Tableau N-1 importé : une ligne par poste (son nom en première colonne), puis janvier à décembre.
 * Les cases vides sont ignorées ; les charges peuvent être notées en négatif.
 */
export function lireReference(tableau: string[][]): { valeurs: { poste: string; mois: number; montant: number }[]; erreurs: string[] } {
  const valeurs: { poste: string; mois: number; montant: number }[] = [], erreurs: string[] = [];
  for (const [i, ligne] of tableau.entries()) {
    const poste = POSTES_REFERENCE.find((p) => norm(p.libelle) === norm(ligne[0] ?? ""));
    if (!poste) { if (i > 0 && norm(ligne[0] ?? "")) erreurs.push(`Ligne « ${ligne[0]} » non reconnue.`); continue; }
    for (let m = 1; m <= 12; m++) {
      const n = nombre(ligne[m] ?? "");
      if (n === null) continue;
      if (!Number.isFinite(n)) erreurs.push(`« ${ligne[m]} » n'est pas un nombre (${poste.libelle}, mois ${m}).`);
      else valeurs.push({ poste: poste.code, mois: m, montant: Math.abs(n) });
    }
  }
  return { valeurs, erreurs };
}

/** Type réel du fichier d'après ses premiers octets (le nom et le type annoncés ne suffisent pas). */
export function typePiece(o: Uint8Array): "application/pdf" | "image/png" | "image/jpeg" | null {
  const debut = (...b: number[]) => b.every((x, i) => o[i] === x);
  if (debut(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  if (debut(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (debut(0xff, 0xd8, 0xff)) return "image/jpeg";
  return null;
}
