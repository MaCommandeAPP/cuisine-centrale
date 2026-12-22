"use server";
// Réglages de la société (e-mails, IA) et assistant de premier paramétrage (Administration)
import { redirect } from "next/navigation";
import { lireFichierLogo } from "./logo";
import { revalidatePath } from "next/cache";
import { db } from "./db";
import { exigerRole } from "./auth";
import { lireParametres } from "./parametres";
import { serveurEmailValide } from "./envoi-email";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;

// Un champ secret laissé vide garde la valeur enregistrée ; la case « effacer » la supprime.
const secret = (f: FormData, k: string, avant: string | null) => (f.get(`${k}_effacer`) === "on" ? null : txt(f, k) || avant);

export async function enregistrerReglagesSociete(f: FormData) {
  await exigerRole("ADMIN");
  const p = await lireParametres();
  const smtpUrl = secret(f, "smtpUrl", p.smtpUrl);
  if (smtpUrl && !serveurEmailValide(smtpUrl)) redirect(`/admin/parametres?erreur=${encodeURIComponent("L'adresse du serveur d'e-mails doit commencer par smtp://, smtps:// ou brevo:// (suivi de la clé API)")}#emails`);
  const cleIa = secret(f, "cleIa", p.cleIa);
  if (cleIa && !cleIa.startsWith("sk-ant-")) redirect(`/admin/parametres?erreur=${encodeURIComponent("La clé de l'API Claude commence par sk-ant-")}#ia`);
  await db.parametres.update({ where: { id: 1 }, data: { mailFrom: opt(f, "mailFrom"), smtpUrl, cleIa } });
  redirect("/admin/parametres?ok=1#emails");
}

/** Identité de l'entreprise (Administration › Paramètres). */
export async function enregistrerEntreprise(f: FormData) {
  await exigerRole("ADMIN");
  await lireParametres();
  const logo = await lireFichierLogo(f);
  if (typeof logo === "string") redirect(`/admin/parametres?erreur=${encodeURIComponent(logo)}`);
  const changementLogo = f.get("retirerLogo") === "on"
    ? { logo: null, logoType: null, logoMajLe: null }
    : logo ? { ...logo, logoMajLe: new Date() } : {};
  await db.parametres.update({
    where: { id: 1 },
    data: { nomSociete: opt(f, "nomSociete"), adresse: opt(f, "adresse"), telephone: opt(f, "telephone"), adressePublique: opt(f, "adressePublique"), ...changementLogo },
  });
  redirect("/admin/parametres?ok=1");
}

// ---------- Assistant de premier paramétrage ----------

export async function premiersPasEntreprise(f: FormData) {
  await exigerRole("ADMIN");
  await lireParametres();
  await db.parametres.update({
    where: { id: 1 },
    data: {
      nomSociete: opt(f, "nomSociete"), adresse: opt(f, "adresse"), telephone: opt(f, "telephone"),
    },
  });
  revalidatePath("/admin/premiers-pas");
  redirect("/admin/premiers-pas?ok=entreprise#convives");
}

export async function premiersPasConvives(f: FormData) {
  await exigerRole("ADMIN");
  const noms = [...new Set([...f.getAll("suggestion").map(String), ...txt(f, "autres").split(/\n|;/)].map((n) => n.trim()).filter(Boolean))];
  const existants = new Set((await db.typeConvive.findMany({ select: { nom: true } })).map((c) => c.nom.toLowerCase()));
  let ordre = (await db.typeConvive.aggregate({ _max: { ordre: true } }))._max.ordre ?? 0;
  for (const nom of noms) {
    if (existants.has(nom.toLowerCase())) continue;
    await db.typeConvive.create({ data: { nom: nom.slice(0, 60), ordre: ++ordre } });
    existants.add(nom.toLowerCase());
  }
  revalidatePath("/admin/premiers-pas");
  redirect("/admin/premiers-pas?ok=convives#codes");
}

export async function terminerPremiersPas() {
  await exigerRole("ADMIN");
  await lireParametres();
  await db.parametres.update({ where: { id: 1 }, data: { premiersPasLe: new Date() } });
  redirect("/admin");
}

export async function reprendrePremiersPas() {
  await exigerRole("ADMIN");
  await db.parametres.update({ where: { id: 1 }, data: { premiersPasLe: null } });
  redirect("/admin/premiers-pas");
}
