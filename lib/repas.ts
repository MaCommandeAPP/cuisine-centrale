// Comptage des repas d'une commande (sans accès à la base : testé par tests/repas.test.ts)

import { COMPOSANTES_PARTAGEES } from "./grammage-partage";

/** Service de gestion correspondant au repas d'une commande. */
export const SERVICE_DU_REPAS: Record<string, string> = { MIDI: "Déjeuner", SOIR: "Dîner" };

type LigneRepas = { recetteId: number; texture: string; quantite: number; option?: string | null; recette: { composante: string }; typeConvive: { nom: string } };

/**
 * Convives servis dans une composante. Plusieurs plats au choix s'additionnent (30 + 20 = 50 convives).
 * Plusieurs garnitures sont servies ensemble aux mêmes convives (30 purées + 30 haricots = 30 convives) : on ramène
 * le total au nombre de garnitures, comme pour le partage du grammage, sans descendre sous la plus commandée.
 */
function convivesServis(lignes: LigneRepas[]): number {
  const total = (l: LigneRepas[]) => l.reduce((s, x) => s + x.quantite, 0);
  if (!COMPOSANTES_PARTAGEES.includes(lignes[0].recette.composante)) return total(lignes);
  return [...new Set(lignes.map((l) => l.texture))].reduce((somme, texture) => {
    const ls = lignes.filter((l) => l.texture === texture);
    const garnitures = [...new Set(ls.filter((l) => !l.option).map((l) => l.recetteId))];
    const plusCommandee = Math.max(0, ...garnitures.map((id) => total(ls.filter((l) => l.recetteId === id))));
    return somme + Math.max(plusCommandee, Math.round(total(ls) / (garnitures.length || 1)));
  }, 0);
}

/** Repas d'une commande par type de convive : la composante la plus commandée (entrée + plat + dessert = 1 repas). */
export function repasDeCommande(lignes: LigneRepas[]): Map<string, number> {
  const parConvive = new Map<string, Map<string, LigneRepas[]>>();
  for (const l of lignes) {
    const m = parConvive.get(l.typeConvive.nom) ?? new Map<string, LigneRepas[]>();
    m.set(l.recette.composante, [...(m.get(l.recette.composante) ?? []), l]);
    parConvive.set(l.typeConvive.nom, m);
  }
  return new Map([...parConvive].map(([c, comp]) => [c, Math.max(0, ...[...comp.values()].map(convivesServis))]));
}
