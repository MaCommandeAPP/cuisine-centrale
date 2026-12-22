"use server";
// Actions de l'espace éditeur : sociétés clientes, abonnements, liens d'accès, mises à jour
import { redirect } from "next/navigation";
import nodemailer from "nodemailer";
import { identifiantValide, proposerIdentifiant } from "./hote";
import { registre, listerSocietes, societeParId, oublierCacheSocietes, clientPour, urlNouvelleBase, adresseWeb, type Societe } from "./societes";
import { connecterEditeur, deconnecterEditeur, preparerCode, activerCode, desactiverCode, exigerEditeur, migrerBase, migrerToutesLesBases } from "./editeur";
import { empreinteJeton } from "./auth";
import { nouveauJeton } from "./acces";
import { lancerMiseAJour } from "./mise-a-jour";
import { MODULES_VENDABLES } from "./modules-vendus";
import { lireFichierLogo } from "./logo";
import { NOM_LOGICIEL } from "./logiciel";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;
const err = (chemin: string, m: string): never => redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}erreur=${encodeURIComponent(m)}`);
const JOURS_LIEN = 7;
const modulesCoches = (f: FormData) => f.getAll("modulesVendus").map(String).filter((m) => MODULES_VENDABLES.some((x) => x.cle === m));

const essais = new Map<string, { n: number; jusqua: number }>();

export async function connexionEditeur(f: FormData) {
  const email = txt(f, "email").toLowerCase();
  const e = essais.get(email);
  if (e && e.n >= 5 && e.jusqua > Date.now()) err("/editeur/connexion", "Trop d'essais. Réessayez dans 15 minutes.");
  if (!(await connecterEditeur(email, txt(f, "motDePasse"), txt(f, "code")))) {
    essais.set(email, { n: (e && e.jusqua > Date.now() ? e.n : 0) + 1, jusqua: Date.now() + 15 * 60 * 1000 });
    err("/editeur/connexion", "Adresse e-mail, mot de passe ou code incorrect.");
  }
  essais.delete(email);
  redirect("/editeur");
}

export async function preparerCodeTelephone() {
  await exigerEditeur();
  await preparerCode();
  redirect("/editeur/securite");
}

/** Active ou retire le code du téléphone, avec la même limite d'essais que la connexion. */
export async function changerCodeTelephone(f: FormData) {
  await exigerEditeur();
  const retirer = f.get("retirer") === "1";
  const e = essais.get("code");
  if (e && e.n >= 5 && e.jusqua > Date.now()) err("/editeur/securite", "Trop d'essais. Réessayez dans 15 minutes.");
  if (!(await (retirer ? desactiverCode : activerCode)(txt(f, "code")))) {
    essais.set("code", { n: (e && e.jusqua > Date.now() ? e.n : 0) + 1, jusqua: Date.now() + 15 * 60 * 1000 });
    err("/editeur/securite", "Code incorrect. Attendez le suivant sur votre téléphone et réessayez.");
  }
  essais.delete("code");
  redirect("/editeur/securite");
}

export async function deconnexionEditeur() {
  await deconnecterEditeur();
  redirect("/editeur/connexion");
}

/** Envoi par le serveur d'e-mails de l'éditeur (SMTP_URL du fichier .env), s'il existe. */
async function envoyerLienAdmin(s: Societe, a: string, nom: string, lien: string) {
  if (!process.env.SMTP_URL) return false;
  const adresse = await adresseWeb(s);
  await nodemailer.createTransport(process.env.SMTP_URL).sendMail({
    from: process.env.MAIL_FROM ?? `${NOM_LOGICIEL} <no-reply@localhost>`, to: a,
    subject: `Votre espace ${s.nom} est prêt`,
    text: `Bonjour ${nom},\n\nVotre espace de gestion de la restauration est prêt.\n\n1. Ouvrez ce lien pour choisir votre mot de passe (valable ${JOURS_LIEN} jours, une seule fois) :\n${lien}\n\n2. Ensuite, connectez-vous à tout moment à l'adresse ${adresse}/connexion avec votre adresse e-mail.\n\nÀ la première connexion, un assistant vous guide pour paramétrer votre entreprise.\n`,
  });
  return true;
}

/** Crée (ou renouvelle) le lien d'accès d'un administrateur de la société ; crée son compte s'il n'existe pas. */
async function lienAdministrateur(s: Societe, email: string, nom: string) {
  const c = clientPour(s.urlBase);
  let u = await c.utilisateur.findUnique({ where: { email } });
  if (!u) u = await c.utilisateur.create({ data: { email, nom: nom || "Administrateur", role: "ADMIN", fonction: "administrateur", droits: ["admin"] } });
  else if (u.role !== "ADMIN") throw new Error(`Le compte ${email} existe déjà dans cette société, sans être administrateur.`);
  await c.invitationCompte.deleteMany({ where: { utilisateurId: u.id, utiliseLe: null } });
  const jeton = nouveauJeton();
  await c.invitationCompte.create({ data: { id: empreinteJeton(jeton), utilisateurId: u.id, expireLe: new Date(Date.now() + JOURS_LIEN * 86400000) } });
  return { lien: `${await adresseWeb(s)}/invitation/${jeton}`, nom: u.nom };
}

export async function creerSociete(f: FormData) {
  await exigerEditeur();
  const retour = "/editeur/nouvelle";
  const nom = txt(f, "nom");
  const identifiant = (txt(f, "identifiant") || proposerIdentifiant(nom)).toLowerCase();
  const adminEmail = txt(f, "adminEmail").toLowerCase();
  const adminNom = txt(f, "adminNom");
  const existante = txt(f, "urlExistante");
  if (!nom) err(retour, "Indiquez le nom de la société.");
  if (!identifiantValide(identifiant)) err(retour, "Identifiant invalide : lettres minuscules, chiffres et tirets (2 à 40), ni « editeur », « www », « admin »…");
  if (!existante && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adminEmail)) err(retour, "Indiquez l'adresse e-mail de l'administrateur de la société.");
  if (!modulesCoches(f).length) err(retour, "Cochez au moins un module vendu.");
  const logo = await lireFichierLogo(f);
  if (typeof logo === "string") err(retour, logo);
  const liste = await listerSocietes(true);
  if (liste.some((s) => s.identifiant === identifiant)) err(retour, `L'identifiant « ${identifiant} » est déjà pris.`);

  let urlBase: string;
  let baseCreee: string | null = null;
  if (existante) {
    if (!/^postgres(ql)?:\/\//.test(existante)) err(retour, "L'adresse de la base existante doit commencer par postgresql://");
    if (liste.some((s) => s.urlBase === existante)) err(retour, "Cette base est déjà utilisée par une autre société.");
    urlBase = existante;
  } else {
    const n = urlNouvelleBase(identifiant);
    urlBase = n.url;
    try {
      await registre().$executeRawUnsafe(`CREATE DATABASE "${n.nomBase}"`);
      baseCreee = n.nomBase;
    } catch (e) {
      err(retour, `Impossible de créer la base ${n.nomBase} : ${e instanceof Error ? e.message.split("\n").pop() : e}`);
    }
  }

  // Tables de l'application (base vierge : aucune donnée de démonstration)
  try {
    await migrerBase(urlBase!);
  } catch (e) {
    if (baseCreee) await registre().$executeRawUnsafe(`DROP DATABASE IF EXISTS "${baseCreee}"`).catch(() => {});
    err(retour, `La préparation de la base a échoué : ${e instanceof Error ? e.message : e}`);
  }

  const fin = opt(f, "finAbonnement");
  const rows = await registre().$queryRawUnsafe<{ id: number }[]>(
    `INSERT INTO "Societe" ("identifiant", "nom", "urlBase", "contactNom", "contactEmail", "telephone", "finAbonnement", "reglagesEditeur", "notes", "modules")
     VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8, $9, $10::text[]) RETURNING "id"`,
    identifiant, nom, urlBase!, adminNom || null, adminEmail || null, opt(f, "telephone"), fin, f.get("reglagesEditeur") === "on", opt(f, "notes"), modulesCoches(f),
  );
  oublierCacheSocietes();
  const s = (await societeParId(rows[0].id))!;

  // Réglages de départ et compte du premier administrateur
  const c = clientPour(urlBase!);
  await c.parametres.upsert({ where: { id: 1 }, create: { id: 1, nomSociete: nom }, update: {} });
  if (logo && typeof logo !== "string") await c.parametres.update({ where: { id: 1 }, data: { ...logo, logoMajLe: new Date() } });
  let suite = "";
  if (adminEmail) {
    const { lien, nom: n } = await lienAdministrateur(s, adminEmail, adminNom);
    const envoye = f.get("envoyer") === "on" && (await envoyerLienAdmin(s, adminEmail, n, lien).catch(() => false));
    suite = `&lien=${encodeURIComponent(lien)}${envoye ? "&envoye=1" : ""}`;
  }
  redirect(`/editeur/societes/${s.id}?creee=${existante ? "existante" : "1"}${suite}`);
}

/** Logo de la société : remplacé par le fichier envoyé, ou retiré. */
export async function changerLogoSociete(f: FormData) {
  await exigerEditeur();
  const id = Number(txt(f, "id"));
  const s = await societeParId(id);
  if (!s) redirect("/editeur");
  const retour = `/editeur/societes/${id}`;
  const c = clientPour(s.urlBase);
  if (f.get("retirer") === "1") {
    await c.parametres.updateMany({ where: { id: 1 }, data: { logo: null, logoType: null, logoMajLe: null } });
    redirect(`${retour}?ok=logo`);
  }
  const logo = await lireFichierLogo(f);
  if (!logo || typeof logo === "string") return err(retour, logo || "Choisissez une image.");
  await c.parametres.upsert({ where: { id: 1 }, create: { id: 1, nomSociete: s.nom, ...logo, logoMajLe: new Date() }, update: { ...logo, logoMajLe: new Date() } });
  redirect(`${retour}?ok=logo`);
}

export async function modifierSociete(f: FormData) {
  await exigerEditeur();
  const id = Number(txt(f, "id"));
  const s = await societeParId(id);
  if (!s) redirect("/editeur");
  const retour = `/editeur/societes/${id}`;
  const domaine = opt(f, "domaine")?.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "") ?? null;
  if (domaine && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domaine)) err(retour, "Domaine invalide (ex. commandes.dupont.fr).");
  if (domaine && (await listerSocietes(true)).some((x) => x.domaine === domaine && x.id !== id)) err(retour, "Ce domaine est déjà utilisé par une autre société.");
  await registre().$executeRawUnsafe(
    `UPDATE "Societe" SET "nom" = $2, "domaine" = $3, "contactNom" = $4, "contactEmail" = $5, "telephone" = $6, "finAbonnement" = $7::date,
     "reglagesEditeur" = $8, "notes" = $9, "modules" = $10::text[], "majLe" = now() WHERE "id" = $1`,
    id, txt(f, "nom") || s!.nom, domaine, opt(f, "contactNom"), opt(f, "contactEmail"), opt(f, "telephone"), opt(f, "finAbonnement"),
    f.get("reglagesEditeur") === "on", opt(f, "notes"), modulesCoches(f),
  );
  oublierCacheSocietes();
  redirect(`${retour}?ok=1`);
}

export async function changerStatutSociete(f: FormData) {
  await exigerEditeur();
  const id = Number(txt(f, "id"));
  const statut = txt(f, "statut") === "SUSPENDUE" ? "SUSPENDUE" : "ACTIVE";
  await registre().$executeRawUnsafe(`UPDATE "Societe" SET "statut" = $2, "majLe" = now() WHERE "id" = $1`, id, statut);
  oublierCacheSocietes();
  redirect(`/editeur/societes/${id}?statut=${statut}`);
}

export async function nouveauLienAdministrateur(f: FormData) {
  await exigerEditeur();
  const id = Number(txt(f, "id"));
  const s = await societeParId(id);
  if (!s) redirect("/editeur");
  const retour = `/editeur/societes/${id}`;
  const email = txt(f, "email").toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) err(retour, "Adresse e-mail invalide.");
  let r: { lien: string; nom: string };
  try { r = await lienAdministrateur(s!, email, txt(f, "nom")); } catch (e) { return err(retour, e instanceof Error ? e.message : String(e)); }
  const envoye = f.get("envoyer") === "on" && (await envoyerLienAdmin(s!, email, r.nom, r.lien).catch(() => false));
  redirect(`${retour}?lien=${encodeURIComponent(r.lien)}${envoye ? "&envoye=1" : ""}`);
}

export async function lancerMiseAJourEditeur() {
  await exigerEditeur();
  const r = await lancerMiseAJour();
  redirect(`/editeur/mise-a-jour?${r === "deja" ? "deja=1" : "lancee=1"}`);
}

export async function migrerSocietes() {
  await exigerEditeur();
  const r = await migrerToutesLesBases();
  const ko = r.filter((x) => !x.ok);
  redirect(`/editeur/mise-a-jour?bases=${r.length}${ko.length ? `&erreur=${encodeURIComponent(ko.map((x) => `${x.societe.nom} : ${x.message}`).join(" | "))}` : ""}`);
}
