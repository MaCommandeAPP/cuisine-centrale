// Affichage des tableaux sur petit écran : règles sans navigateur, utilisées par components/TableauxMobiles.tsx.

export const LARGEUR_TELEPHONE = 700;
export const LARGEUR_TABLETTE = 1100;

/** « fiches » : une fiche par ligne. « defile » : défilement de côté. null : le tableau tient, on n'y touche pas. */
export function choisirAffichage(t: { ecran: number; depasse: boolean; impose: boolean; fusionne: boolean; chiffres: boolean; saisie: boolean }): "fiches" | "defile" | null {
  if (!t.depasse) return null;
  if (t.impose || t.fusionne || t.chiffres) return "defile";
  // Sur tablette, seules les lignes à remplir passent en fiches : on ne saisit pas en faisant défiler
  return t.ecran <= (t.saisie ? LARGEUR_TABLETTE : LARGEUR_TELEPHONE) ? "fiches" : "defile";
}

/** Titre de chaque colonne, un titre fusionné valant pour toutes les siennes. */
export const colonnes = (titres: { texte: string; largeur: number }[]) => titres.flatMap((t) => Array<string>(t.largeur).fill(t.texte));
