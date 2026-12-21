"use server";

import { redirect } from "next/navigation";
import { TOUS_MODULES } from "./modules";
import { revalidatePath } from "next/cache";
import { db } from "./db";
import { hacherMotDePasse, verifierMotDePasse, motDePasseValide, ouvrirSession, fermerSession, exigerRole, empreinteJeton, accueilUtilisateur, utilisateurConnecte } from "./auth";
import { multiSocietes } from "./hote";
import { nouveauJeton, urlBase, envoyerEmail, smtpConfigure } from "./acces";
import type { Role } from "@prisma/client";
import { DROITS, FONCTIONS, roleDesDroits } from "./droits";
import { invitationValide } from "./invitations";

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const err = (chemin: string, m: string): never => redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}erreur=${encodeURIComponent(m)}`);

// Limite simple contre les essais de mots de passe : 5 échecs = 15 minutes de blocage par adresse
const echecs = new Map<string, { n: number; jusqua: number }>();

export async function connexion(f: FormData) {
  const email = txt(f, "email").toLowerCase();
  const e = echecs.get(email);
  if (e && e.n >= 5 && e.jusqua > Date.now()) err("/connexion", "Trop d'essais. Réessayez dans 15 minutes.");
  const u = await db.utilisateur.findUnique({ where: { email } });
  if (u && !u.motDePasse) err("/connexion", u.role === "ETABLISSEMENT" ? "Les établissements se connectent avec le lien d'accès fourni par la cuisine centrale." : "Votre compte n'est pas encore activé : ouvrez le lien de connexion remis par l'administrateur pour choisir votre mot de passe.");
  if (u && u.role === "GESTION") err("/connexion", "Les sites en gestion se connectent avec leur code de gestion sur la page « Espace gestion ».");
  if (!u || !u.actif || !(await verifierMotDePasse(txt(f, "motDePasse"), u.motDePasse))) {
    const n = (e && e.jusqua > Date.now() ? e.n : 0) + 1;
    echecs.set(email, { n, jusqua: Date.now() + 15 * 60000 });
    err("/connexion", "Adresse e-mail ou mot de passe incorrect.");
  }
  echecs.delete(email);
  await ouvrirSession(u!.id);
  redirect(await accueilUtilisateur(u!));
}

export async function deconnexion() {
  const u = await utilisateurConnecte();
  await fermerSession();
  redirect(u?.role === "GESTION" ? "/gestion/connexion" : "/connexion");
}

// Uniquement possible tant qu'aucun compte n'existe (premier lancement)
export async function creerPremierAdmin(f: FormData) {
  if (multiSocietes() || (await db.utilisateur.count()) > 0) err("/connexion", "Un compte administrateur existe déjà.");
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

// Gestion des comptes de l'équipe par l'administrateur : fonction, droits cochés, mot de passe ou lien de connexion.
// Les accès des établissements se gèrent sur la fiche de chaque établissement (adresses autorisées).
export async function enregistrerUtilisateur(f: FormData) {
  const moi = await exigerRole("ADMIN");
  const id = Number(txt(f, "id")) || 0;
  const fonction = FONCTIONS.some((x) => x.cle === txt(f, "fonction")) ? txt(f, "fonction") : null;
  const droits = [...new Set(f.getAll("droits").map(String).filter((d) => DROITS.some((x) => x.cle === d)))];
  // Sans droit coché, le compte doit avoir au moins un code de gestion : ce sont alors les modules du code qui donnent accès
  if (!droits.length && !f.getAll("sites").length) err("/admin/utilisateurs", "Cochez au moins un droit ou un code de gestion pour ce compte.");
  const role = roleDesDroits(droits) as Role;
  const mdp = txt(f, "motDePasse");
  if (mdp) { const pb = motDePasseValide(mdp); if (pb) err("/admin/utilisateurs", pb); }
  const data = {
    email: txt(f, "email").toLowerCase(), nom: txt(f, "nom"), role, fonction, droits, actif: id === moi.id || !id || f.get("actif") === "on",
    // Direction : son secteur et les modules qu'il peut ouvrir sur ses codes de gestion
    secteur: droits.includes("direction") ? txt(f, "secteur") || null : null,
    modulesAutorises: droits.includes("direction") ? f.getAll("modulesAutorises").map(String).filter((m) => ["cuisine", ...TOUS_MODULES].includes(m)) : [],
  };
  if (!data.email || !data.nom) err("/admin/utilisateurs", "Nom et adresse e-mail obligatoires.");
  if (id === moi.id && role !== "ADMIN") err("/admin/utilisateurs", "Vous ne pouvez pas retirer votre propre droit d'administration.");
  // Codes de gestion attribués (un ou plusieurs) ; pour un directeur, il devient aussi directeur de ces sites
  const sitesIds = [...new Set(f.getAll("sites").map(Number).filter((n) => n > 0))];
  const sites = sitesIds.length ? await db.siteGestion.findMany({ where: { id: { in: sitesIds } }, select: { id: true } }) : [];
  let nouveau = 0;
  try {
    if (id) {
      await db.utilisateur.update({ where: { id }, data: { ...data, sitesAttribues: { set: sites }, ...(mdp ? { motDePasse: await hacherMotDePasse(mdp) } : {}) } });
      if ((mdp || !data.actif) && id !== moi.id) await db.session.deleteMany({ where: { utilisateurId: id } });
    } else {
      nouveau = (await db.utilisateur.create({ data: { ...data, sitesAttribues: { connect: sites }, motDePasse: mdp ? await hacherMotDePasse(mdp) : null } })).id;
    }
    const uid = id || nouveau;
    if (role === "DIRECTEUR") {
      await db.siteGestion.updateMany({ where: { directeurId: uid, id: { notIn: sites.map((x) => x.id) } }, data: { directeurId: null } });
      if (sites.length) await db.siteGestion.updateMany({ where: { id: { in: sites.map((x) => x.id) } }, data: { directeurId: uid } });
    } else await db.siteGestion.updateMany({ where: { directeurId: uid }, data: { directeurId: null } });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") err("/admin/utilisateurs", "Cette adresse e-mail est déjà utilisée.");
    throw e;
  }
  revalidatePath("/admin/utilisateurs");
  // Sans mot de passe : un lien de connexion est créé, à remettre à la personne
  if (nouveau && !mdp) redirect(await lienInvitation(nouveau, f.get("envoyer") === "on"));
  redirect("/admin/utilisateurs?ok=1");
}

const JOURS_INVITATION = 7;

// Crée un lien de connexion (les anciens liens non utilisés de ce compte sont annulés) et renvoie l'adresse de retour
async function lienInvitation(utilisateurId: number, envoyer: boolean): Promise<string> {
  const u = await db.utilisateur.findUniqueOrThrow({ where: { id: utilisateurId } });
  await db.invitationCompte.deleteMany({ where: { utilisateurId, utiliseLe: null } });
  const jeton = nouveauJeton();
  const expireLe = new Date(Date.now() + JOURS_INVITATION * 86400000);
  await db.invitationCompte.create({ data: { id: empreinteJeton(jeton), utilisateurId, expireLe } });
  let envoye = false;
  if (envoyer && (await smtpConfigure())) {
    const url = `${await urlBase()}/invitation/${jeton}`;
    const prm = await db.parametres.findUnique({ where: { id: 1 } });
    const cuisine = prm?.nomCuisine ?? "Cuisine centrale";
    await envoyerEmail(u.email, `Votre accès · ${cuisine}`,
      `Bonjour ${u.nom},\n\nUn compte a été préparé pour vous. Ouvrez ce lien pour choisir votre mot de passe (valable ${JOURS_INVITATION} jours, utilisable une seule fois) :\n${url}\n\nEnsuite, connectez-vous avec votre adresse e-mail sur la page de connexion.\n\n${cuisine}`,
      `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#1c2430">
        <p style="font-size:13px;color:#24508f;font-weight:bold;letter-spacing:.05em;text-transform:uppercase">${esc(cuisine)}</p>
        <h1 style="font-size:22px">Votre accès est prêt</h1>
        <p>Bonjour ${esc(u.nom)}, ouvrez ce lien pour choisir votre mot de passe (valable ${JOURS_INVITATION} jours, une seule fois).</p>
        <p><a href="${url}" style="display:inline-block;background:#24508f;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Choisir mon mot de passe</a></p></div>`);
    envoye = true;
  }
  return `/admin/utilisateurs?invitation=${jeton}&pour=${utilisateurId}${envoye ? "&envoye=1" : ""}#compte-${utilisateurId}`;
}

// Suppression définitive d'un compte de l'équipe (ses plans enregistrés restent, sans auteur ; ses sites n'ont plus de directeur)
export async function supprimerUtilisateur(f: FormData) {
  const moi = await exigerRole("ADMIN");
  const id = Number(txt(f, "id")) || 0;
  if (id === moi.id) err("/admin/utilisateurs", "Vous ne pouvez pas supprimer votre propre compte.");
  const u = await db.utilisateur.findUnique({ where: { id } });
  if (!u || !["ADMIN", "DIRECTEUR", "CUISINE"].includes(u.role)) err("/admin/utilisateurs", "Compte introuvable.");
  if (u!.role === "ADMIN" && (await db.utilisateur.count({ where: { role: "ADMIN", actif: true, id: { not: id } } })) === 0) err("/admin/utilisateurs", "Il doit rester au moins un administrateur actif.");
  await db.utilisateur.delete({ where: { id } });
  revalidatePath("/admin/utilisateurs");
  redirect(`/admin/utilisateurs?supprime=${encodeURIComponent(u!.nom)}`);
}

export async function genererInvitation(f: FormData) {
  await exigerRole("ADMIN");
  const id = Number(txt(f, "id")) || 0;
  const u = await db.utilisateur.findUnique({ where: { id } });
  if (!u || ["ETABLISSEMENT", "GESTION", "CHAUFFEUR"].includes(u.role)) err("/admin/utilisateurs", "Compte introuvable.");
  revalidatePath("/admin/utilisateurs");
  redirect(await lienInvitation(id, f.get("envoyer") === "on"));
}

// La personne ouvre son lien, choisit son mot de passe et entre directement dans son espace
export async function activerInvitation(f: FormData) {
  const jeton = txt(f, "jeton");
  const retour = `/invitation/${jeton}`;
  const inv = await invitationValide(jeton);
  if (!inv) redirect(retour);
  const mdp = txt(f, "motDePasse");
  const pb = motDePasseValide(mdp);
  if (pb) err(retour, pb);
  if (mdp !== txt(f, "confirmation")) err(retour, "Les deux mots de passe ne correspondent pas.");
  await db.$transaction([
    db.utilisateur.update({ where: { id: inv!.utilisateurId }, data: { motDePasse: await hacherMotDePasse(mdp) } }),
    db.invitationCompte.update({ where: { id: inv!.id }, data: { utiliseLe: new Date() } }),
    db.invitationCompte.deleteMany({ where: { utilisateurId: inv!.utilisateurId, utiliseLe: null } }),
    db.session.deleteMany({ where: { utilisateurId: inv!.utilisateurId } }),
  ]);
  await ouvrirSession(inv!.utilisateurId);
  redirect(await accueilUtilisateur(await db.utilisateur.findUniqueOrThrow({ where: { id: inv!.utilisateurId } })));
}

// ---------- Accès des établissements par lien dédié ----------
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
    if (!(await smtpConfigure()) && process.env.NODE_ENV !== "production") lienDev = `&dev=${encodeURIComponent(url)}`;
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
