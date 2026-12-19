import { randomBytes } from "node:crypto";
import { db } from "./db";
import { hacherMotDePasse, ouvrirSession } from "./auth";

// Ouverture de session depuis le QR code (le compte chauffeur est créé au besoin)
export async function connexionParQr(jeton: string) {
  const c = jeton ? await db.chauffeur.findUnique({ where: { jetonAcces: jeton } }) : null;
  if (!c || !c.actif) return false;
  let utilisateurId = c.utilisateurId;
  if (!utilisateurId) {
    const u = await db.utilisateur.create({ data: { nom: c.nom, email: `chauffeur-${c.id}-${randomBytes(3).toString("hex")}@qr.local`, role: "CHAUFFEUR", motDePasse: await hacherMotDePasse(randomBytes(18).toString("base64url")) } });
    await db.chauffeur.update({ where: { id: c.id }, data: { utilisateurId: u.id } });
    utilisateurId = u.id;
  }
  else await db.utilisateur.update({ where: { id: utilisateurId }, data: { actif: true } });
  await ouvrirSession(utilisateurId);
  return true;
}
