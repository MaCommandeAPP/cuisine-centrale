"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "./db";
import { hacherMotDePasse, verifierMotDePasse, motDePasseValide, ouvrirSession, fermerSession, exigerRole } from "./auth";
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
  if (!u || !u.actif || !(await verifierMotDePasse(txt(f, "motDePasse"), u.motDePasse))) {
    const n = (e && e.jusqua > Date.now() ? e.n : 0) + 1;
    echecs.set(email, { n, jusqua: Date.now() + 15 * 60000 });
    err("/connexion", "Adresse e-mail ou mot de passe incorrect.");
  }
  echecs.delete(email);
  await ouvrirSession(u!.id);
  redirect(u!.role === "ETABLISSEMENT" ? "/client" : "/");
}

export async function deconnexion() {
  await fermerSession();
  redirect("/connexion");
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
  redirect("/");
}

export async function changerMotDePasse(f: FormData) {
  const moi = await exigerRole();
  const retour = moi.role === "ETABLISSEMENT" ? "/client/compte" : "/compte";
  const u = await db.utilisateur.findUniqueOrThrow({ where: { id: moi.id } });
  if (!(await verifierMotDePasse(txt(f, "actuel"), u.motDePasse))) err(retour, "Mot de passe actuel incorrect.");
  const mdp = txt(f, "nouveau");
  const pb = motDePasseValide(mdp);
  if (pb) err(retour, pb);
  if (mdp !== txt(f, "confirmation")) err(retour, "Les deux mots de passe ne correspondent pas.");
  await db.utilisateur.update({ where: { id: moi.id }, data: { motDePasse: await hacherMotDePasse(mdp) } });
  redirect(`${retour}?ok=1`);
}

// Gestion des comptes par l'administrateur
export async function enregistrerUtilisateur(f: FormData) {
  const moi = await exigerRole("ADMIN");
  const id = Number(txt(f, "id")) || 0;
  const role = txt(f, "role") as Role;
  const etablissementId = role === "ETABLISSEMENT" ? Number(txt(f, "etablissementId")) || null : null;
  if (role === "ETABLISSEMENT" && !etablissementId) err("/admin/utilisateurs", "Choisissez l'établissement du compte client.");
  const mdp = txt(f, "motDePasse");
  if (mdp) { const pb = motDePasseValide(mdp); if (pb) err("/admin/utilisateurs", pb); }
  const data = { email: txt(f, "email").toLowerCase(), nom: txt(f, "nom"), role, etablissementId, actif: id === moi.id || !id || f.get("actif") === "on" };
  if (!data.email || !data.nom) err("/admin/utilisateurs", "Nom et adresse e-mail obligatoires.");
  if (id === moi.id && role !== "ADMIN") err("/admin/utilisateurs", "Vous ne pouvez pas retirer votre propre rôle d'administrateur.");
  try {
    if (id) {
      await db.utilisateur.update({ where: { id }, data: { ...data, ...(mdp ? { motDePasse: await hacherMotDePasse(mdp) } : {}) } });
      if (mdp || !data.actif) await db.session.deleteMany({ where: { utilisateurId: id, ...(id === moi.id ? { NOT: { utilisateurId: moi.id } } : {}) } });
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
