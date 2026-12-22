// Lecture d'une facture : ce qu'on en déduit pour préremplir le formulaire, sans base de données.
import type { FactureLue, LigneDetail } from "./facture-electronique";

export type FacturePreremplie = {
  source: "ELECTRONIQUE" | "IA";
  fournisseur: string; numero: string; date: string; echeance: string; mois: string; libelle: string;
  repartition: { categorie: string; montantHT: number; tauxTva: number }[]; // categorie vide : à choisir
  totalTTC: number | null;
  heures: Record<number, number>; // heures facturées par mission d'intérim reconnue
  provisions: number[]; // provisions du même fournisseur, à solder
  detail: LigneDetail[];
  alertes: string[];
};
export type ResultatLecture = { facture?: FacturePreremplie; iaPossible?: boolean; erreur?: string };

const arrondi = (n: number) => Math.round(n * 100) / 100;
const mots = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const FORMES = ["sa", "sas", "sasu", "sarl", "eurl", "sci", "snc", "scop", "ste", "societe", "groupe", "france"];
const CIVILITES = ["m", "mr", "mme", "mlle", "monsieur", "madame"];

/** Même fournisseur malgré la casse, les accents et la forme juridique : « LINGE SERVICE SAS » = « Linge Service ». */
export function memeFournisseur(a: string | null | undefined, b: string | null | undefined): boolean {
  const cle = (t: string | null | undefined) => { const m = mots(t ?? ""), utiles = m.filter((x) => !FORMES.includes(x)); return (utiles.length ? utiles : m).join(""); };
  return cle(a) !== "" && cle(a) === cle(b);
}

/** Mots du nom d'une personne, sans civilité. */
export const motsDuNom = (nom: string) => { const m = mots(nom), utiles = m.filter((x) => !CIVILITES.includes(x)); return utiles.length ? utiles : m; };

/** Mois du compte : celui de la période facturée si elle tient dans un seul mois, sinon celui de la facture. */
export function moisDeFacture(f: { date: string; periode: { debut: string; fin: string } | null }): string {
  const { periode: p, date } = f;
  return p && p.debut.slice(0, 7) === p.fin.slice(0, 7) ? p.fin.slice(0, 7) : date.slice(0, 7);
}

/** Heures par mission, d'après les lignes en heures qui citent l'intérimaire. Une personne qui a deux missions dans le mois reste à répartir à la main. */
export function heuresParMission(missions: { id: number; nom: string }[], lignes: LigneDetail[]): Record<number, number> {
  const res: Record<number, number> = {};
  for (const m of missions) {
    const nom = motsDuNom(m.nom), cle = [...nom].sort().join(" ");
    if (!nom.length || missions.some((x) => x.id !== m.id && [...motsDuNom(x.nom)].sort().join(" ") === cle)) continue;
    const h = lignes.filter((l) => l.heures && l.quantite && nom.every((x) => mots(l.designation).includes(x))).reduce((t, l) => t + l.quantite!, 0);
    if (h > 0) res[m.id] = arrondi(h);
  }
  return res;
}

/** Ce qui ne tombe pas juste dans la facture lue. */
export function controlerMontants(f: Pick<FactureLue, "totalHT" | "totalTTC" | "devise">, repartition: { montantHT: number; tauxTva: number }[]): string[] {
  const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  const ht = arrondi(repartition.reduce((t, l) => t + l.montantHT, 0)), ttc = arrondi(repartition.reduce((t, l) => t + l.montantHT * (1 + l.tauxTva / 100), 0));
  const alertes: string[] = [];
  if (f.devise !== "EUR") alertes.push(`La facture est en ${f.devise} : convertissez les montants en euros.`);
  if (f.totalHT !== null && Math.abs(ht - f.totalHT) > 0.05) alertes.push(`Le total HT de la facture est ${euros(f.totalHT)}, la répartition donne ${euros(ht)}.`);
  else if (f.totalTTC !== null && Math.abs(ttc - f.totalTTC) > 0.05) alertes.push(`Le total TTC de la facture est ${euros(f.totalTTC)}, les montants lus donnent ${euros(ttc)}.`);
  return alertes;
}
