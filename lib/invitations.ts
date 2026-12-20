import { db } from "./db";
import { empreinteJeton } from "./auth";

/** Invitation valide (non utilisée, non expirée, compte actif) à partir du jeton du lien. */
export async function invitationValide(jeton: string) {
  const inv = await db.invitationCompte.findUnique({ where: { id: empreinteJeton(jeton) }, include: { utilisateur: { select: { id: true, nom: true, email: true, role: true, actif: true, fonction: true } } } });
  if (!inv || inv.utiliseLe || inv.expireLe < new Date() || !inv.utilisateur.actif) return null;
  return inv;
}
