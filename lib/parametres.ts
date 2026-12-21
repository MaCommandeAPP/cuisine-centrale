import { db } from "./db";

/** Réglages communs (ligne id = 1) : cuisine par défaut, livraisons, adresse de l'application. */
export async function lireParametres() {
  return (await db.parametres.findUnique({ where: { id: 1 } })) ?? (await db.parametres.create({ data: { id: 1 } }));
}

/** Champs propres à chaque cuisine centrale (identité imprimée sur les étiquettes, plans et bons de commande). */
export const CHAMPS_CUISINE = ["nomCuisine", "adresse", "telephone", "numeroAgrement", "conservation", "mentionEtiquette", "gln"] as const;

/**
 * Paramètres d'une cuisine centrale : ceux du code de gestion « cuisine centrale » s'il en a,
 * complétés par les réglages communs (livraisons…). Sans code (ou code sans réglages propres) : les réglages communs.
 */
export async function parametresCuisine(siteId: number | null | undefined) {
  const communs = await lireParametres();
  if (!siteId) return communs;
  const propres = await db.parametres.findUnique({ where: { siteId } });
  if (!propres) {
    const site = await db.siteGestion.findUnique({ where: { id: siteId }, select: { nom: true, accesCuisineCentrale: true } });
    return site?.accesCuisineCentrale ? { ...communs, nomCuisine: site.nom } : communs;
  }
  const r = { ...communs };
  for (const k of CHAMPS_CUISINE) (r as Record<string, unknown>)[k] = propres[k];
  return r;
}
