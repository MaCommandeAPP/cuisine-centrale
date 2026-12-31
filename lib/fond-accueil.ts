// Fond d'écran de l'accueil, choisi par la personne et gardé sur son appareil (cookie).
export const COOKIE_FOND = "fond-accueil";
export const FONDS = [
  { cle: "saone", nom: "Bleu" },
  { cle: "nuit", nom: "Gris nuit" },
  { cle: "potager", nom: "Vert" },
] as const;
export type Fond = (typeof FONDS)[number]["cle"];
export const fondValide = (v: string | undefined): Fond => FONDS.find((f) => f.cle === v)?.cle ?? "saone";
