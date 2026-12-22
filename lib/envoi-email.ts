// Envoi d'un e-mail selon l'adresse du serveur : smtp:// ou smtps:// (serveur classique),
// ou brevo://CLE_API, qui passe par le web (HTTPS) quand l'hébergeur bloque les ports d'envoi (ex. OVHcloud à Madrid).
import nodemailer from "nodemailer";

export type Message = { de: string; a: string; sujet: string; texte: string; html?: string };

const BREVO = /^brevo:\/\//i;

/** Adresse de serveur d'e-mails acceptée dans les réglages. */
export const serveurEmailValide = (url: string) => /^smtps?:\/\/\S+$/i.test(url) || /^brevo:\/\/[\w-]+$/i.test(url);

/** « Cuisine Dupont <commandes@dupont.fr> » → nom et adresse. */
export function lireExpediteur(de: string): { name?: string; email: string } {
  const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(de);
  if (!m) return { email: de.trim() };
  return m[1] ? { name: m[1], email: m[2].trim() } : { email: m[2].trim() };
}

/** Brevo exige une version HTML : texte échappé, retours à la ligne et liens cliquables. */
export const texteEnHtml = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    .replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`)
    .replace(/\n/g, "<br>");

export async function envoyerMessage(serveur: string, m: Message) {
  if (!BREVO.test(serveur)) {
    await nodemailer.createTransport(serveur).sendMail({ from: m.de, to: m.a, subject: m.sujet, text: m.texte, html: m.html });
    return;
  }
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": serveur.replace(BREVO, "").trim(), "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: lireExpediteur(m.de), to: [{ email: m.a }], subject: m.sujet, textContent: m.texte, htmlContent: m.html ?? texteEnHtml(m.texte) }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) {
    const detail = (await r.json().catch(() => null)) as { message?: string } | null;
    throw new Error(`Envoi refusé par Brevo (${r.status})${detail?.message ? ` : ${detail.message}` : ""}`);
  }
}
