import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import { db } from "./db";

export const nouveauJeton = () => randomBytes(24).toString("base64url");

// Adresse publique de l'application : APP_URL si défini, sinon déduite de la requête
export async function urlBase(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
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

export const smtpConfigure = () => Boolean(process.env.SMTP_URL);

// Envoi d'e-mail par SMTP (SMTP_URL, MAIL_FROM). Sans SMTP : affichage dans le terminal (mode développement).
export async function envoyerEmail(a: string, sujet: string, texte: string, html: string) {
  if (!process.env.SMTP_URL) {
    console.log(`\n[e-mail non envoyé : SMTP_URL absent]\nÀ : ${a}\nSujet : ${sujet}\n${texte}\n`);
    return;
  }
  const transport = nodemailer.createTransport(process.env.SMTP_URL);
  await transport.sendMail({ from: process.env.MAIL_FROM ?? "Cuisine centrale <no-reply@localhost>", to: a, subject: sujet, text: texte, html });
}
