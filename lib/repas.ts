// Comptage des repas d'une commande (sans accès à la base : testé par tests/repas.test.ts)

/** Service de gestion correspondant au repas d'une commande. */
export const SERVICE_DU_REPAS: Record<string, string> = { MIDI: "Déjeuner", SOIR: "Dîner" };

/** Repas d'une commande par type de convive : la composante la plus commandée (entrée + plat + dessert = 1 repas). */
export function repasDeCommande(lignes: { quantite: number; recette: { composante: string }; typeConvive: { nom: string } }[]): Map<string, number> {
  const parConvive = new Map<string, Map<string, number>>();
  for (const l of lignes) {
    const m = parConvive.get(l.typeConvive.nom) ?? new Map<string, number>();
    m.set(l.recette.composante, (m.get(l.recette.composante) ?? 0) + l.quantite);
    parConvive.set(l.typeConvive.nom, m);
  }
  return new Map([...parConvive].map(([c, comp]) => [c, Math.max(0, ...comp.values())]));
}
