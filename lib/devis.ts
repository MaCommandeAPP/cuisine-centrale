// Devis : totaux, statuts et contrôle de la saisie (sans accès à la base : utilisé aussi par le formulaire, testé par tests/devis.test.ts)
import { totauxFacture } from "./factures";
import { lireMenu, PRESTATIONS, type RubriqueMenu } from "./prestations";

export type LigneDevisSaisie = { designation: string; quantite: number; unite: string; prixHT: number; tauxTva: number; prestation?: string; menu?: RubriqueMenu[] };

type LigneChiffree = Pick<LigneDevisSaisie, "quantite" | "prixHT" | "tauxTva">;

export const LIBELLE_STATUT_DEVIS: Record<string, string> = { BROUILLON: "Brouillon", ENVOYE: "Envoyé", EXPIRE: "Expiré", ACCEPTE: "Accepté", REFUSE: "Refusé" };
export const COULEUR_STATUT_DEVIS: Record<string, string> = { BROUILLON: "gris", ENVOYE: "bleu", EXPIRE: "orange", ACCEPTE: "vert", REFUSE: "rouge" };
export const VALIDITE_JOURS = 30;
export const CONDITIONS_DEVIS = "Prix fermes pendant la durée de validité du devis. Les quantités facturées sont celles réellement commandées.";

/** Un devis envoyé reste « Envoyé » en base ; il s'affiche « Expiré » le lendemain de sa date de validité. */
export const statutAffiche = (d: { statut: string; validite: Date }, aujourdhui: string) =>
  d.statut === "ENVOYE" && d.validite.toISOString().slice(0, 10) < aujourdhui ? "EXPIRE" : d.statut;

/** Passages permis d'un statut à l'autre (retour en arrière compris, pour corriger une erreur). */
const PASSAGES: Record<string, string[]> = { BROUILLON: ["ENVOYE"], ENVOYE: ["BROUILLON", "ACCEPTE", "REFUSE"], ACCEPTE: ["ENVOYE"], REFUSE: ["ENVOYE"] };
export const passagePermis = (de: string, vers: string) => (PASSAGES[de] ?? []).includes(vers);

const arrondi = (n: number) => Math.round(n * 100) / 100;

/** La remise, en une ligne négative par taux de TVA : la facture préparée depuis le devis donne ainsi le même total. */
export function lignesRemise(lignes: LigneChiffree[], remise: number): LigneDevisSaisie[] {
  if (!(remise > 0)) return [];
  const { ventilation } = totauxFacture(lignes);
  return ventilation.map((v) => ({
    designation: `Remise ${remise.toLocaleString("fr-FR")} %${ventilation.length > 1 ? ` (TVA ${v.taux.toLocaleString("fr-FR")} %)` : ""}`,
    quantite: 1, unite: "forfait", prixHT: -arrondi((v.base * remise) / 100), tauxTva: v.taux,
  })).filter((l) => l.prixHT !== 0);
}

export function totauxDevis(lignes: LigneChiffree[], remise: number, acompte = 0) {
  const remises = lignesRemise(lignes, remise);
  const t = totauxFacture([...lignes, ...remises]);
  const montantRemise = arrondi(-remises.reduce((s, l) => s + l.prixHT, 0));
  return { ...t, brut: arrondi(t.ht + montantRemise), montantRemise, montantAcompte: arrondi((t.ttc * acompte) / 100) };
}

/** Nombre saisi à la française (« 1 250,50 ») ; null si la case est vide ou illisible. */
export function lireNombre(v: unknown): number | null {
  const s = String(v ?? "").replace(/[\s\u00a0\u202f€%]/g, "").replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Lignes envoyées par le formulaire (JSON). Une ligne entièrement vide est ignorée, une ligne incomplète est signalée. */
export function lireLignes(json: string): { lignes: LigneDevisSaisie[] } | { erreur: string } {
  let brut: unknown;
  try { brut = JSON.parse(json); } catch { return { erreur: "Les lignes du devis n'ont pas pu être lues." }; }
  if (!Array.isArray(brut) || brut.length > 300) return { erreur: "Les lignes du devis n'ont pas pu être lues." };
  const lignes: LigneDevisSaisie[] = [];
  for (const [i, x] of (brut as Record<string, unknown>[]).entries()) {
    const designation = String(x?.designation ?? "").trim(), quantite = lireNombre(x?.quantite), prixHT = lireNombre(x?.prixHT), tauxTva = lireNombre(x?.tauxTva);
    if (!designation && prixHT === null) continue;
    if (!designation) return { erreur: `Ligne ${i + 1} : indiquez la désignation.` };
    if (quantite === null || quantite <= 0) return { erreur: `Ligne ${i + 1} (${designation}) : la quantité doit être un nombre supérieur à zéro.` };
    if (prixHT === null) return { erreur: `Ligne ${i + 1} (${designation}) : indiquez le prix unitaire HT.` };
    if (tauxTva === null || tauxTva < 0 || tauxTva > 100) return { erreur: `Ligne ${i + 1} (${designation}) : choisissez le taux de TVA.` };
    const menu = lireMenu(x?.menu), prestation = PRESTATIONS.find((p) => p.cle === x?.prestation)?.cle;
    lignes.push({ designation: designation.slice(0, 500), quantite, unite: String(x?.unite ?? "").trim().slice(0, 30) || "unité", prixHT, tauxTva, ...(prestation ? { prestation } : {}), ...(menu.length ? { menu } : {}) });
  }
  return { lignes };
}

/** Ligne lue en base, prête pour le formulaire ou une copie du devis. */
export const ligneSaisie = (l: { designation: string; quantite: number; unite: string; prixHT: number; tauxTva: number; prestation: string | null; menu: unknown }): LigneDevisSaisie => {
  const menu = lireMenu(l.menu);
  return { designation: l.designation, quantite: l.quantite, unite: l.unite, prixHT: l.prixHT, tauxTva: l.tauxTva, ...(l.prestation ? { prestation: l.prestation } : {}), ...(menu.length ? { menu } : {}) };
};

const nombre = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
/** Ligne de repas : « Déjeuner · Maternelle (80 par jour × 140 jours) », 11 200 repas. */
export function ligneRepas(libelle: string, parJour: number, jours: number, prixHT: number, tauxTva: number): LigneDevisSaisie {
  return { designation: jours === 1 ? libelle : `${libelle} (${nombre(parJour)} par jour × ${nombre(jours)} jours)`, quantite: arrondi(parJour * jours), unite: "repas", prixHT, tauxTva };
}

/** « repas », « forfait », « heure » : accord au pluriel. */
export const quantiteEnClair = (q: number, unite: string) => `${nombre(q)} ${unite}${Math.abs(q) >= 2 && !/[sxz]$/i.test(unite) ? "s" : ""}`;
