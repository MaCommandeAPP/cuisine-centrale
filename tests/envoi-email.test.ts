// Envoi des e-mails par l'API de Brevo (HTTPS), quand les ports SMTP sont bloqués par l'hébergeur.
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { envoyerMessage, lireExpediteur, serveurEmailValide, texteEnHtml } from "../lib/envoi-email";

const fetchReel = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReel; });

test("adresses de serveur acceptées", () => {
  for (const u of ["smtp://a:b@h:587", "smtps://a:b@h:465", "brevo://xkeysib-abc123-XyZ"]) assert.ok(serveurEmailValide(u), u);
  for (const u of ["https://exemple.fr", "brevo://", "xkeysib-abc", "brevo://cle avec espace"]) assert.ok(!serveurEmailValide(u), u);
});

test("l'expéditeur est séparé en nom et adresse", () => {
  assert.deepEqual(lireExpediteur("Cuisine Dupont <commandes@dupont.fr>"), { name: "Cuisine Dupont", email: "commandes@dupont.fr" });
  assert.deepEqual(lireExpediteur('"Repasto" <a@b.fr>'), { name: "Repasto", email: "a@b.fr" });
  assert.deepEqual(lireExpediteur("a@b.fr"), { email: "a@b.fr" });
});

test("le texte devient du HTML sûr avec des liens", () => {
  assert.equal(texteEnHtml("<b>\nhttps://x.fr/a?b=1&c=2"), '&lt;b&gt;<br><a href="https://x.fr/a?b=1&amp;c=2">https://x.fr/a?b=1&amp;c=2</a>');
});

test("brevo:// envoie par HTTPS avec la clé", async () => {
  let appel: { url: string; init: RequestInit } | undefined;
  globalThis.fetch = (async (url: string, init: RequestInit) => { appel = { url, init }; return new Response("{}", { status: 201 }); }) as typeof fetch;
  await envoyerMessage("brevo://xkeysib-abc", { de: "Repasto <a@b.fr>", a: "c@d.fr", sujet: "Lien", texte: "Bonjour" });
  assert.equal(appel!.url, "https://api.brevo.com/v3/smtp/email");
  assert.equal((appel!.init.headers as Record<string, string>)["api-key"], "xkeysib-abc");
  assert.deepEqual(JSON.parse(String(appel!.init.body)), { sender: { name: "Repasto", email: "a@b.fr" }, to: [{ email: "c@d.fr" }], subject: "Lien", textContent: "Bonjour", htmlContent: "Bonjour" });
});

test("un refus de Brevo est signalé, sans la clé", async () => {
  globalThis.fetch = (async () => new Response(JSON.stringify({ message: "Key not found" }), { status: 401 })) as typeof fetch;
  await assert.rejects(envoyerMessage("brevo://xkeysib-abc", { de: "a@b.fr", a: "c@d.fr", sujet: "x", texte: "y" }),
    (e: Error) => /401.*Key not found/.test(e.message) && !e.message.includes("xkeysib"));
});
