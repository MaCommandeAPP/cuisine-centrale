"use server";

import { redirect } from "next/navigation";
import { TOUS_MODULES } from "./modules";
import { revalidatePath } from "next/cache";
import { db } from "./db";
import { hacherMotDePasse, verifierMotDePasse, motDePasseValide, ouvrirSession, fermerSession, exigerRole, empreinteJeton, accueilDe, utilisateurConnecte } from "./auth";
import { nouveauJeton, urlBase, envoyerEmail, smtpConfigure } from "./acces";
import type { Role } from "@prisma/client";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const err = (chemin: string, m: string): never => redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}erreur=${encodeURIComponent(m)}`);

// Limite simple contre les essais de mots de passe : 5 échecs = 15 minutes de blocage par adresse
const echecs = new Map<string, { n: number; jusqua: number }>();

export async function connexion(f: FormData) {
  const email = txt(f, "email").toLowerCase();
  const e = echecs.get(email);
  if (e && e.n >= 5 && e.jusqua > Date.now()) err("/connexion", "Trop d'essais. Réessayez dans 15 minutes.");
  const u = await db.utilisateur.findUnique({ where: { email } });
  if (u && !u.motDePasse) err("/connexion", "Les établissements se connectent avec le lien d'accès fourni par la cuisine centrale.");
  if (u && u.role === "GESTION") err("/connexion", "Les sites en gestion se connectent avec leur code de gestion sur la page « Espace gestion ».");
  if (!u || !u.actif || !(await verifierMotDePasse(txt(f, "motDePasse"), u.motDePasse))) {
    const n = (e && e.jusqua > Date.now() ? e.n : 0) + 1;
    echecs.set(email, { n, jusqua: Date.now() + 15 * 60000 });
    err("/connexion", "Adresse e-mail ou mot de passe incorrect.");
  }
  echecs.delete(email);
  await ouvrirSession(u!.id);
  redirect(accueilDe(u!.role));
}

export async function deconnexion() {
  const u = await utilisateurConnecte();
  await fermerSession();
  redirect(u?.role === "GESTION" ? "/gestion/connexion" : "/connexion");
}

// Uniquement possible tant qu'aucun compte n'existe (premier lancement)
export async function creerPremierAdmin(f: FormData) {
  if ((await db.utilisateur.count()) > 0) err("/connexion", "Un compte administrateur existe déjà.");
  const mdp = txt(f, "motDePasse");
  const pb = motDePasseValide(mdp);
  if (pb) err("/connexion", pb);
  if (mdp !== txt(f, "confirmation")) err("/connexion", "Les deux mots de passe ne correspondent pas.");
  const u = await db.utilisateur.create({
    data: { email: txt(f, "email").toLowerCase(), nom: txt(f, "nom") || "Administrateur", role: "ADMIN", motDePasse: await hacherMotDePasse(mdp) },
  });
  await ouvrirSession(u.id);
  redirect("/admin");
}

export async function changerMotDePasse(f: FormData) {
  const moi = await exigerRole();
  if (moi.role === "GESTION") redirect("/gestion");
  const retour = moi.role === "ETABLISSEMENT" ? "/client/compte" : moi.role === "DIRECTEUR" ? "/direction/compte" : "/compte";
  const u = await db.utilisateur.findUniqueOrThrow({ where: { id: moi.id } });
  if (!u.motDePasse) err(retour, "Votre compte se connecte par lien e-mail : il n'a pas de mot de passe.");
  if (!(await verifierMotDePasse(txt(f, "actuel"), u.motDePasse))) err(retour, "Mot de passe actuel incorrect.");
  const mdp = txt(f, "nouveau");
  const pb = motDePasseValide(mdp);
  if (pb) err(retour, pb);
  if (mdp !== txt(f, "confirmation")) err(retour, "Les deux mots de passe ne correspondent pas.");
  await db.utilisateur.update({ where: { id: moi.id }, data: { motDePasse: await hacherMotDePasse(mdp) } });
  redirect(`${retour}?ok=1`);
}

// Gestion des comptes de l'équipe (administrateurs, cuisine) par l'administrateur.
// Les accès des établissements se gèrent sur la fiche de chaque établissement (adresses autorisées).
export async function enregistrerUtilisateur(f: FormData) {
  const moi = await exigerRole("ADMIN");
  const id = Number(txt(f, "id")) || 0;
  const role = (["ADMIN", "DIRECTEUR"].includes(txt(f, "role")) ? txt(f, "role") : "CUISINE") as Role;
  const mdp = txt(f, "motDePasse");
  if (mdp) { const pb = motDePasseValide(mdp); if (pb) err("/admin/utilisateurs", pb); }
  const data = {
    email: txt(f, "email").toLowerCase(), nom: txt(f, "nom"), role, actif: id === moi.id || !id || f.get("actif") === "on",
    // Directeur : son secteur et les modules qu'il peut ouvrir sur ses codes de gestion
    secteur: role === "DIRECTEUR" ? txt(f, "secteur") || null : null,
    modulesAutorises: role === "DIRECTEUR" ? f.getAll("modulesAutorises").map(String).filter((m) => ["cuisine", ...TOUS_MODULES].includes(m)) : [],
  };
  if (!data.email || !data.nom) err("/admin/utilisateurs", "Nom et adresse e-mail obligatoires.");
  if (id === moi.id && role !== "ADMIN") err("/admin/utilisateurs", "Vous ne pouvez pas retirer votre propre rôle d'administrateur.");
  try {
    if (id) {
      await db.utilisateur.update({ where: { id }, data: { ...data, ...(mdp ? { motDePasse: await hacherMotDePasse(mdp) } : {}) } });
      if ((mdp || !data.actif) && id !== moi.id) await db.session.deleteMany({ where: { utilisateurId: id } });
    } else {
      if (!mdp) err("/admin/utilisateurs", "Indiquez un mot de passe provisoire.");
      await db.utilisateur.create({ data: { ...data, motDePasse: await hacherMotDePasse(mdp) } });
    }
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") err("/admin/utilisateurs", "Cette adresse e-mail est déjà utilisée.");
    throw e;
  }
  revalidatePath("/admin/utilisateurs");
  redirect("/admin/utilisateurs?ok=1");
}

// ---------- Accès des établissements par lien dédié ----------
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const demandes = new Map<string, number[]>();

// Étape 1 : la personne ouvre le lien de son établissement et saisit son adresse
export async function demanderLienConnexion(f: FormData) {
  const lien = txt(f, "lien");
  const email = txt(f, "email").toLowerCase();
  const retour = `/acces/${lien}`;
  const etab = await db.etablissement.findUnique({ where: { lienAcces: lien } });
  if (!etab || !etab.actif) redirect("/acces/invalide");
  // 5 demandes par adresse et par heure au plus
  const maintenant = Date.now();
  const recentes = (demandes.get(email) ?? []).filter((t) => t > maintenant - 3600000);
  if (recentes.length >= 5) err(retour, "Trop de demandes pour cette adresse. Réessayez dans une heure.");
  demandes.set(email, [...recentes, maintenant]);

  const autorise = await db.accesEtablissement.findUnique({ where: { email_etablissementId: { email, etablissementId: etab!.id } } });
  let lienDev = "";
  if (autorise) {
    const jeton = nouveauJeton();
    await db.jetonConnexion.create({ data: { id: empreinteJeton(jeton), email, etablissementId: etab!.id, expireLe: new Date(maintenant + 15 * 60000) } });
    const url = `${await urlBase()}/acces/connexion/${jeton}`;
    const prm = await db.parametres.findUnique({ where: { id: 1 } });
    const cuisine = prm?.nomCuisine ?? "Cuisine centrale";
    await envoyerEmail(email, `Votre lien de connexion · ${etab!.nom}`,
      `Bonjour,\n\nPour accéder à l'espace de commande de ${etab!.nom}, ouvrez ce lien (valable 15 minutes, utilisable une seule fois) :\n${url}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.\n\n${cuisine}`,
      `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#1c2430">
        <p style="font-size:13px;color:#0f766e;font-weight:bold;letter-spacing:.05em;text-transform:uppercase">${esc(cuisine)}</p>
        <h1 style="font-size:22px">Votre lien de connexion</h1>
        <p>Pour accéder à l'espace de commande de <strong>${esc(etab!.nom)}</strong>, cliquez sur le bouton ci-dessous.</p>
        <p style="margin:28px 0"><a href="${url}" style="background:#0f766e;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Accéder à mon espace</a></p>
        <p style="font-size:13px;color:#5b6573">Ce lien est valable 15 minutes et ne fonctionne qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>
      </div>`);
    if (!smtpConfigure() && process.env.NODE_ENV !== "production") lienDev = `&dev=${encodeURIComponent(url)}`;
  }
  // Même réponse que l'adresse soit autorisée ou non (on ne révèle pas la liste des adresses)
  redirect(`${retour}?envoye=${encodeURIComponent(email)}${lienDev}`);
}

// Étape 2 : la personne clique sur le lien reçu, puis confirme (évite qu'un antivirus de messagerie consomme le lien)
export async function validerLienConnexion(f: FormData) {
  const jeton = txt(f, "jeton");
  const j = await db.jetonConnexion.findUnique({ where: { id: empreinteJeton(jeton) } });
  if (!j || j.utiliseLe || j.expireLe < new Date()) redirect("/acces/expire");
  const acces = await db.accesEtablissement.findUnique({ where: { email_etablissementId: { email: j!.email, etablissementId: j!.etablissementId } } });
  if (!acces) redirect("/acces/expire");
  await db.jetonConnexion.update({ where: { id: j!.id }, data: { utiliseLe: new Date() } });
  let u = await db.utilisateur.findUnique({ where: { email: j!.email } });
  if (!u) u = await db.utilisateur.create({ data: { email: j!.email, nom: j!.email, role: "ETABLISSEMENT" } });
  if (!u.actif) redirect("/acces/expire");
  await ouvrirSession(u.id);
  redirect(`/client/${j!.etablissementId}`);
}

export async function renommerMoi(f: FormData) {
  const moi = await exigerRole();
  const nom = txt(f, "nom");
  if (nom) await db.utilisateur.update({ where: { id: moi.id }, data: { nom } });
  redirect(moi.role === "ETABLISSEMENT" ? "/client/compte?ok=nom" : moi.role === "DIRECTEUR" ? "/direction/compte?ok=nom" : "/compte?ok=nom");
}
