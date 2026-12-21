import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { db } from "./db";
import { multiSocietes } from "./hote";
import { reglagesEmail } from "./reglages-societe";

export const nouveauJeton = () => randomBytes(24).toString("base64url");

// Adresse publique de l'application : APP_URL si défini (installation classique), sinon déduite de la requête
export async function urlBase(): Promise<string> {
  if (process.env.APP_URL && !multiSocietes()) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const hote = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (hote.startsWith("localhost") || hote.startsWith("127.") ? "http" : "https");
  return `${proto}://${hote}`;
}

// Garantit qu'un établissement a un lien d'accès (créé à la création, ou pour les anciens établissements)
export async function lienAcces(etablissementId: number): Promise<string> {
  const e = await db.etablissement.findUniqueOrThrow({ where: { id: etablissementId } });
  if (e.lienAcces) return e.lienAcces;
  const jeton = nouveauJeton();
  await db.etablissement.update({ where: { id: e.id }, data: { lienAcces: jeton } });
  return jeton;
}

export const smtpConfigure = async () => Boolean((await reglagesEmail()).smtpUrl);

// Envoi d'e-mail par le serveur SMTP de la société (Paramètres) ou, à défaut, celui du .env (SMTP_URL, MAIL_FROM).
// Sans SMTP : affichage dans le terminal (mode développement).
export async function envoyerEmail(a: string, sujet: string, texte: string, html: string) {
  const { smtpUrl, expediteur } = await reglagesEmail();
  if (!smtpUrl) {
    console.log(`\n[e-mail non envoyé : aucun serveur SMTP]\nÀ : ${a}\nSujet : ${sujet}\n${texte}\n`);
    return;
  }
  const transport = nodemailer.createTransport(smtpUrl);
  await transport.sendMail({ from: expediteur, to: a, subject: sujet, text: texte, html });
}
