// Stock des produits par espace : une cuisine centrale (id de son code de gestion, ou "cuisine" pour la cuisine par défaut) ou un site.
import { db } from "./db";

/** Espace de stock (et de HACCP) d'une cuisine centrale. */
export const espaceCuisine = (cuisineId: number | null | undefined) => (cuisineId ? String(cuisineId) : "cuisine");

/** Stock de chaque produit d'un espace (unité de base). */
export async function stocksDe(espace: string, produitIds?: number[]): Promise<Map<number, number>> {
  const l = await db.stockProduit.findMany({ where: { espace, ...(produitIds ? { produitId: { in: produitIds } } : {}) } });
  return new Map(l.map((s) => [s.produitId, s.quantite]));
}

/** Opération (à mettre dans une transaction) qui ajoute ou retire une quantité au stock d'un produit. */
export function opStock(espace: string, produitId: number, delta: number) {
  return db.stockProduit.upsert({
    where: { espace_produitId: { espace, produitId } },
    create: { espace, produitId, quantite: delta },
    update: { quantite: { increment: delta } },
  });
}

/** Fixe le stock d'un produit (inventaire, saisie sur la fiche produit). */
export function fixerStock(espace: string, produitId: number, quantite: number) {
  return db.stockProduit.upsert({ where: { espace_produitId: { espace, produitId } }, create: { espace, produitId, quantite }, update: { quantite } });
}
