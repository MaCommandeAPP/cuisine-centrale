// Partage du grammage entre plusieurs garnitures servies ensemble (production, conditionnement, besoins)
/** Composantes partagées : plusieurs plats de cette composante au même repas (ex. légumes + féculent) se partagent le grammage. */
export const COMPOSANTES_PARTAGEES = ["Garniture"];

/**
 * Part du grammage de chaque ligne d'une commande : 1, ou 1/n quand n garnitures différentes sont servies ensemble
 * au même convive (même type de convive et même texture). Ex. haricots verts + purée : chacun la moitié de son grammage.
 */
export function partsDuGrammage(lignes: { id: number; recetteId: number; typeConviveId: number; texture: string; option?: string | null; recette: { composante: string } }[]) {
  // Seules les garnitures du menu standard comptent : une option de régime (sans gluten…) remplace l'une d'elles
  // pour quelques convives et reçoit la même part
  const groupes = new Map<string, Set<number>>();
  const cle = (l: (typeof lignes)[number]) => `${l.recette.composante}|${l.typeConviveId}|${l.texture}`;
  for (const l of lignes) if (COMPOSANTES_PARTAGEES.includes(l.recette.composante) && !l.option) groupes.set(cle(l), (groupes.get(cle(l)) ?? new Set()).add(l.recetteId));
  return new Map(lignes.map((l) => [l.id, COMPOSANTES_PARTAGEES.includes(l.recette.composante) ? 1 / (groupes.get(cle(l))?.size || 1) : 1]));
}
