// Réglages d'envoi des e-mails et de l'IA propres à la société (Administration › Paramètres).
// Installation classique : à défaut, ceux du fichier .env. Plusieurs sociétés : ceux du .env de l'éditeur
// seulement si l'éditeur l'a autorisé pour cette société (case « peut utiliser mes réglages »).
import { existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { db } from "./db";
import { multiSocietes } from "./hote";
import { societeCourante } from "./societes";

async function reglagesEditeurAutorises() {
  if (!multiSocietes()) return true;
  return Boolean((await societeCourante())?.reglagesEditeur);
}

async function parametresSociete() {
  return db.parametres.findUnique({ where: { id: 1 }, select: { smtpUrl: true, mailFrom: true, cleIa: true, nomSociete: true, nomCuisine: true } });
}

/** Serveur d'e-mails à utiliser (null : aucun, le message s'affiche dans le Terminal). */
export async function reglagesEmail(): Promise<{ smtpUrl: string | null; expediteur: string }> {
  const p = await parametresSociete();
  const nom = (p?.nomSociete || p?.nomCuisine || "Cuisine centrale").replace(/[<>"]/g, "");
  if (p?.smtpUrl) return { smtpUrl: p.smtpUrl, expediteur: p.mailFrom || `${nom} <no-reply@localhost>` };
  if ((await reglagesEditeurAutorises()) && process.env.SMTP_URL)
    return { smtpUrl: process.env.SMTP_URL, expediteur: p?.mailFrom || process.env.MAIL_FROM || `${nom} <no-reply@localhost>` };
  return { smtpUrl: null, expediteur: `${nom} <no-reply@localhost>` };
}

export type SourceIa = { mode: "cle"; apiKey?: string } | { mode: "connexion" };

/** Identifiants de l'API Claude : clé de la société, sinon (si autorisé) clé du .env ou connexion « ant auth login ». */
export async function reglagesIa(): Promise<SourceIa | null> {
  const p = await parametresSociete();
  if (p?.cleIa) return { mode: "cle", apiKey: p.cleIa };
  if (!(await reglagesEditeurAutorises())) return null;
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) return { mode: "cle" };
  // Connexion « ant auth login » : on regarde seulement si le profil existe (sans le lire)
  const dossier = process.env.ANTHROPIC_CONFIG_DIR ?? join(homedir(), ".config", "anthropic");
  if (existsSync(join(dossier, "credentials", "default.json"))) return { mode: "connexion" };
  return null;
}

/** Fin masquée d'un secret pour l'affichage (« ••••abcd »). */
export const masquer = (s: string | null | undefined) => (s ? `••••${s.slice(-4)}` : "");
