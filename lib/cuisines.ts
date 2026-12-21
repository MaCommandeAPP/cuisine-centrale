// Rattachement des données de la « cuisine par défaut » (sans code de gestion) à l'unique code cuisine centrale.
// Utilisé quand le premier code « cuisine centrale » est créé et après les données d'exemple.
import type { PrismaClient } from "@prisma/client";

export async function rattacherCuisineUnique(db: PrismaClient): Promise<number | null> {
  const cc = await db.siteGestion.findMany({ where: { accesCuisineCentrale: true }, select: { id: true } });
  if (cc.length !== 1) return null;
  const id = cc[0].id, espace = String(id);
  await db.$transaction([
    db.etablissement.updateMany({ where: { cuisineId: null }, data: { cuisineId: id } }),
    db.tournee.updateMany({ where: { cuisineId: null }, data: { cuisineId: id } }),
    db.vehicule.updateMany({ where: { cuisineId: null }, data: { cuisineId: id } }),
    db.chauffeur.updateMany({ where: { cuisineId: null }, data: { cuisineId: id } }),
    db.commandeFournisseur.updateMany({ where: { siteId: null, cuisineId: null }, data: { cuisineId: id } }),
    // Allotissement : le local de la cuisine par défaut devient celui du code (s'il n'en a pas encore)
    db.$executeRaw`UPDATE "AllotEtagere" SET "cuisineId" = ${id} WHERE "cuisineId" IS NULL AND NOT EXISTS (SELECT 1 FROM "AllotLocal" WHERE "cuisineId" = ${id})`,
    db.$executeRaw`UPDATE "AllotLocal" SET "cuisineId" = ${id} WHERE "cuisineId" IS NULL AND NOT EXISTS (SELECT 1 FROM "AllotLocal" WHERE "cuisineId" = ${id})`,
    // Stock et HACCP : l'espace "cuisine" devient celui du code (sans écraser ce qui existe déjà pour ce code)
    db.$executeRaw`UPDATE "StockProduit" s SET "espace" = ${espace} WHERE s."espace" = 'cuisine' AND NOT EXISTS (SELECT 1 FROM "StockProduit" t WHERE t."espace" = ${espace} AND t."produitId" = s."produitId")`,
    db.$executeRaw`UPDATE "HaccpParametres" SET "espace" = ${espace} WHERE "espace" = 'cuisine' AND NOT EXISTS (SELECT 1 FROM "HaccpParametres" h WHERE h."espace" = ${espace})`,
    db.$executeRaw`UPDATE "HaccpEquipement" SET "espace" = ${espace} WHERE "espace" = 'cuisine'`,
    db.$executeRaw`UPDATE "HaccpReception" SET "espace" = ${espace} WHERE "espace" = 'cuisine'`,
    db.$executeRaw`UPDATE "HaccpLot" SET "espace" = ${espace} WHERE "espace" = 'cuisine'`,
    db.$executeRaw`UPDATE "HaccpCuisson" SET "espace" = ${espace} WHERE "espace" = 'cuisine'`,
    db.$executeRaw`UPDATE "HaccpPlatTemoin" p SET "espace" = ${espace} WHERE p."espace" = 'cuisine' AND NOT EXISTS (SELECT 1 FROM "HaccpPlatTemoin" q WHERE q."espace" = ${espace} AND q."date" = p."date" AND q."repas" = p."repas" AND q."recetteNom" = p."recetteNom")`,
    db.$executeRaw`UPDATE "HaccpTache" SET "espace" = ${espace} WHERE "espace" = 'cuisine'`,
    db.$executeRaw`UPDATE "HaccpNonConformite" SET "espace" = ${espace} WHERE "espace" = 'cuisine'`,
    db.$executeRaw`UPDATE "HaccpControle" SET "espace" = ${espace} WHERE "espace" = 'cuisine'`,
  ]);
  return id;
}
