import { db } from "./db";

/** Réglages communs (ligne id = 1) : cuisine par défaut, livraisons, adresse de l'application. */
export async function lireParametres() {
  return (await db.parametres.findUnique({ where: { id: 1 } })) ?? (await db.parametres.create({ data: { id: 1 } }));
}

/** Champs propres à chaque cuisine centrale (identité imprimée sur les étiquettes, plans et bons de commande). */
export const CHAMPS_CUISINE = [
  "nomCuisine", "adresse", "telephone", "numeroAgrement", "conservation", "mentionEtiquette", "gln",
  // Livraisons et tournées : propres à chaque cuisine centrale (réglées dans ses Réglages du site)
  "dureeMaxTournee", "portionsParConteneur", "vitesseMoyenne", "routage", "eviterPeages", "joursLivraison",
  // Production au conditionnement ou au poids
  "modeProduction",
] as const;
/** Réglages de livraison à recopier dans une nouvelle cuisine (valeurs des réglages communs). */
export async function livraisonsParDefaut() {
  const c = await lireParametres();
  return { dureeMaxTournee: c.dureeMaxTournee, portionsParConteneur: c.portionsParConteneur, vitesseMoyenne: c.vitesseMoyenne, routage: c.routage, eviterPeages: c.eviterPeages, joursLivraison: c.joursLivraison };
}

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
  // Position de la cuisine (départ et retour des tournées) : la sienne, sinon celle des réglages communs
  if (propres.latitude !== null && propres.longitude !== null) { r.latitude = propres.latitude; r.longitude = propres.longitude; }
  return r;
}
