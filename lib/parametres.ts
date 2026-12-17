import { db } from "./db";

export async function lireParametres() {
  return (await db.parametres.findUnique({ where: { id: 1 } })) ?? (await db.parametres.create({ data: { id: 1 } }));
}
