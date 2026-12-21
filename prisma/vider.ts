import type { PrismaClient } from "@prisma/client";

// Tables conservées : comptes administrateur (et leurs sessions), historique des migrations,
// paramètres réglementaires par défaut (taux de TVA, profils de charges, catégories de gestion).
const GARDEES = ["_prisma_migrations", "Utilisateur", "Session", "TauxTva", "ProfilCharges", "LigneCotisation", "CategorieGestion"];

/** Vide toute la base pour repartir de zéro en ne gardant que les comptes administrateur. */
export async function viderBase(db: PrismaClient) {
  const tables = (await db.$queryRaw<{ tablename: string }[]>`select tablename from pg_tables where schemaname = current_schema()`)
    .map((t) => t.tablename)
    .filter((t) => !GARDEES.includes(t));
  if (tables.length) await db.$executeRawUnsafe(`TRUNCATE TABLE ${tables.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`);
  // Tous les comptes non administrateur (directeurs, équipes, codes de gestion, chauffeurs, clients) sont supprimés
  const supprimes = await db.utilisateur.deleteMany({ where: { role: { not: "ADMIN" } } });
  // Paramètres de la cuisine remis à zéro (nom par défaut, sans adresse ni agrément de démonstration)
  await db.parametres.create({ data: { id: 1 } });
  // La ligne 1 est créée à la main : le compteur repart à 2 pour les réglages propres à chaque cuisine centrale
  await db.$executeRawUnsafe(`SELECT setval('"Parametres_id_seq"', 1)`);
  const admins = await db.utilisateur.findMany({ where: { role: "ADMIN" }, select: { email: true, nom: true } });
  return { tables: tables.length, comptesSupprimes: supprimes.count, admins };
}
