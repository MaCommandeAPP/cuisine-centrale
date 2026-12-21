// Totaux d'une facture, ventilés par taux de TVA
export function totauxFacture(lignes: { quantite: number; prixHT: number; tauxTva: number }[]) {
  const parTaux = new Map<number, { base: number; tva: number }>();
  for (const l of lignes) {
    const ht = Math.round(l.quantite * l.prixHT * 100) / 100;
    const t = parTaux.get(l.tauxTva) ?? { base: 0, tva: 0 };
    t.base += ht; t.tva += ht * l.tauxTva / 100;
    parTaux.set(l.tauxTva, t);
  }
  const ventilation = [...parTaux.entries()].sort((a, b) => a[0] - b[0]).map(([taux, v]) => ({ taux, base: Math.round(v.base * 100) / 100, tva: Math.round(v.tva * 100) / 100 }));
  const ht = ventilation.reduce((s, v) => s + v.base, 0);
  const tva = ventilation.reduce((s, v) => s + v.tva, 0);
  return { ventilation, ht, tva, ttc: ht + tva };
}

export const LIBELLE_TYPE_FACTURE: Record<string, string> = { REPAS: "Repas du mois", LIVRAISONS: "Repas livrés", EXCEPTIONNELLE: "Facture exceptionnelle", MAD: "Mise à disposition", AVOIR: "Avoir" };
export const LIBELLE_STATUT_FACTURE: Record<string, string> = { BROUILLON: "Brouillon", EMISE: "Émise", PAYEE: "Payée", ANNULEE: "Annulée par avoir" };
export const COULEUR_STATUT_FACTURE: Record<string, string> = { BROUILLON: "gris", EMISE: "bleu", PAYEE: "vert", ANNULEE: "orange" };
