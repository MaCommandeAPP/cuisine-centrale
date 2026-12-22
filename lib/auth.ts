import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { db } from "./db";
import type { Role } from "@prisma/client";
import { aDroitCuisine, estLimite, lireDroits, type DroitCuisine, type DroitSiege } from "./droits";
import { modulesVendus, droitVendu, moduleDuDroit } from "./modules-vendus";

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
export const COOKIE = "session_cuisine";
const DUREE_JOURS = 14;

export async function hacherMotDePasse(mdp: string): Promise<string> {
  const sel = randomBytes(16);
  const h = await scrypt(mdp, sel, 64);
  return `scrypt$${sel.toString("hex")}$${h.toString("hex")}`;
}
export async function verifierMotDePasse(mdp: string, empreinte: string | null): Promise<boolean> {
  if (!empreinte) return false;
  const [algo, sel, h] = empreinte.split("$");
  if (algo !== "scrypt" || !sel || !h) return false;
  const calc = await scrypt(mdp, Buffer.from(sel, "hex"), 64);
  const attendu = Buffer.from(h, "hex");
  return calc.length === attendu.length && timingSafeEqual(calc, attendu);
}
export function motDePasseValide(mdp: string): string | null {
  if (mdp.length < 10) return "Le mot de passe doit contenir au moins 10 caractères.";
  return null;
}

export const empreinteJeton = (jeton: string) => createHash("sha256").update(jeton).digest("hex");

export async function ouvrirSession(utilisateurId: number) {
  const jeton = randomBytes(32).toString("base64url");
  const expireLe = new Date(Date.now() + DUREE_JOURS * 86400000);
  await db.session.create({ data: { id: empreinteJeton(jeton), utilisateurId, expireLe } });
  await db.utilisateur.update({ where: { id: utilisateurId }, data: { derniereConnexion: new Date() } });
  (await cookies()).set(COOKIE, jeton, {
    httpOnly: true, sameSite: "lax", path: "/", expires: expireLe,
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_NON_SECURISE !== "1",
  });
}

export async function fermerSession() {
  const c = await cookies();
  const jeton = c.get(COOKIE)?.value;
  if (jeton) await db.session.deleteMany({ where: { id: empreinteJeton(jeton) } });
  c.delete(COOKIE);
}

export type UtilisateurConnecte = {
  id: number; nom: string; email: string; role: Role; fonction: string | null; droits: string[];
  lecture: string[]; // parmi les droits, ceux en consultation seule
  vendus?: string[] | null; // modules vendus à la société (null : tous)
};

export async function utilisateurConnecte(): Promise<UtilisateurConnecte | null> {
  const jeton = (await cookies()).get(COOKIE)?.value;
  if (!jeton) return null;
  const s = await db.session.findUnique({ where: { id: empreinteJeton(jeton) }, include: { utilisateur: true } });
  if (!s || s.expireLe < new Date() || !s.utilisateur.actif) return null;
  const u = s.utilisateur;
  const vendus = await modulesVendus(), { lecture } = lireDroits(u.droits);
  const droits = (u.role === "CUISINE" || u.role === "DIRECTEUR" ? await droitsAvecCodes(u.id, u.droits, u.role === "DIRECTEUR") : u.droits).filter((d) => droitVendu(vendus, d));
  return { id: u.id, nom: u.nom, email: u.email, role: u.role, fonction: u.fonction, droits, lecture, vendus };
}

/**
 * Droits d'un membre de l'équipe : ceux cochés sur son compte, plus les modules des codes de gestion qui lui sont attribués.
 * Un code « cuisine centrale » ouvre toute la cuisine (production, livraisons, clients, fiches, commandes fournisseurs,
 * et le HACCP de la cuisine si le code a le module HACCP) ; un autre code ouvre ses modules Fiches / Commandes fournisseurs / HACCP.
 * Si des droits cuisine sont cochés sur le compte, ce sont eux qui s'appliquent (ils limitent les modules des codes).
 */
async function droitsAvecCodes(id: number, enregistres: string[], directeur = false) {
  const { droits } = lireDroits(enregistres);
  // Des droits cuisine cochés limitent l'accès à ces seules parties (ex. chargé de clientèle : clients et production)
  // Un directeur de secteur a aussi les codes de son secteur (ceux qu'il dirige)
  const perimetre = droits.includes("siege_sites") ? {} : directeur ? { OR: [{ equipe: { some: { id } } }, { directeurId: id }] } : { equipe: { some: { id } } };
  const sites = await db.siteGestion.findMany({ where: { actif: true, ...perimetre }, select: { accesCuisineCentrale: true, modules: true } });
  if (aDroitCuisine(droits) || estLimite(droits)) {
    // Le droit HACCP coché vise le HACCP de la cuisine centrale. Un compte dont aucun code n'est « cuisine centrale »
    // (ex. chef gérant d'un site) n'a que le HACCP de ses sites, pas celui de la cuisine.
    if (droits.includes("haccp") && sites.length && !sites.some((s) => s.accesCuisineCentrale))
      return [...droits.filter((d) => d !== "haccp"), ...(sites.some((s) => s.modules.includes("haccp")) ? ["haccp_site"] : [])];
    return droits;
  }
  const r = new Set(droits);
  for (const s of sites) {
    if (s.accesCuisineCentrale) { for (const d of ["production", "livraisons", "clients", "referentiels", "fournisseurs"]) r.add(d); if (s.modules.includes("haccp")) r.add("haccp"); if (s.modules.includes("allotissement")) r.add("allotissement"); }
    for (const d of ["referentiels", "fournisseurs"]) if (s.modules.includes(d)) r.add(d);
    if (!s.accesCuisineCentrale && s.modules.includes("haccp")) r.add("haccp_site"); // HACCP de ses sites, pas celui de la cuisine
  }
  return [...r];
}

// À appeler en tête de chaque page et de chaque action protégée
// Page d'arrivée selon le rôle
export function accueilDe(role: Role): string {
  return role === "ETABLISSEMENT" ? "/client" : role === "CHAUFFEUR" ? "/chauffeur" : role === "GESTION" ? "/gestion" : role === "ADMIN" ? "/admin" : role === "DIRECTEUR" ? "/direction" : "/";
}

/** Codes de gestion ouverts à un compte de l'équipe : sites attribués par l'administrateur (et sites dirigés). */
export async function sitesAttribues(u: { id: number; role: Role; droits: string[] }) {
  if (u.role !== "CUISINE" && u.role !== "DIRECTEUR") return [];
  return db.siteGestion.findMany({
    where: { actif: true, ...(u.droits.includes("siege_sites") ? {} : { OR: [{ equipe: { some: { id: u.id } } }, ...(u.role === "DIRECTEUR" ? [{ directeurId: u.id }] : [])] }) },
    orderBy: { code: "asc" }, select: { id: true, code: true, nom: true, accesCuisineCentrale: true },
  });
}

/** Page d'arrivée d'un compte : selon son rôle, ses droits et les codes de gestion qui lui sont attribués. */
export async function accueilUtilisateur(u: { id: number; role: Role; droits: string[] }): Promise<string> {
  if (u.role !== "CUISINE") return accueilDe(u.role);
  const [sites, droits] = await Promise.all([sitesAttribues(u), droitsAvecCodes(u.id, u.droits)]);
  // Équipe de la cuisine centrale : ses apps et la journée de la cuisine
  if (droits.includes("production") && (!sites.length || sites.some((s) => s.accesCuisineCentrale))) return "/";
  if (sites.length) return "/gestion"; // chef gérant, etc. : ses apps et la synthèse de ses codes
  return aDroitCuisine(droits) || droits.includes("menus") ? "/" : "/compte";
}

export async function exigerRole(...roles: Role[]): Promise<UtilisateurConnecte> {
  const u = await utilisateurConnecte();
  if (!u) redirect("/connexion");
  if (roles.length && !roles.includes(u.role)) {
    // Un site en gestion de type « cuisine centrale » utilise aussi l'application cuisine (droits de l'équipe cuisine)
    const cuisine = u.role === "GESTION" && roles.includes("CUISINE") && (await db.siteGestion.findFirst({ where: { utilisateurId: u.id, actif: true, accesCuisineCentrale: true } }));
    if (!cuisine) redirect(accueilDe(u.role));
  }
  return u;
}

/**
 * Accès au module cuisine centrale selon les droits cochés par l'administrateur.
 * Sans argument : au moins un droit cuisine (ou compte cuisine). Avec arguments : l'un de ces droits.
 * L'administrateur et un code de gestion « cuisine centrale » ont tous les droits.
 */
export async function exigerDroit(...droits: (DroitCuisine | "menus")[]): Promise<UtilisateurConnecte> {
  const u = await utilisateurConnecte();
  if (!u) redirect("/connexion");
  // Modules non vendus à la société : fermés à tous, administrateur compris
  if (droits.length && !droits.some((d) => droitVendu(u.vendus, d)))
    redirect(`/module-indisponible?module=${moduleDuDroit(droits[0] ?? "production")}`);
  if (u.role === "ADMIN") return u;
  if (u.role === "GESTION") {
    // Code de gestion : la cuisine centrale donne tout ; sinon les modules Fiches et référentiels / Commandes fournisseurs cochés
    const site = await db.siteGestion.findFirst({ where: { utilisateurId: u.id, actif: true } });
    // Allotissement : module à cocher sur le code (en plus de la cuisine centrale)
    const allotSeul = droits.length > 0 && droits.every((d) => d === "allotissement");
    if (site && allotSeul ? site.accesCuisineCentrale && site.modules.includes("allotissement") : site && (site.accesCuisineCentrale || (droits.length > 0 && droits.some((d) => site.modules.includes(d))))) return u;
    redirect(site ? `/gestion/${site.id}` : "/gestion/connexion");
  }
  if (u.role === "CUISINE" || u.role === "DIRECTEUR") {
    const ok = droits.length ? droits.some((d) => u.droits.includes(d)) : u.role === "CUISINE" || aDroitCuisine(u.droits) || u.droits.includes("menus");
    if (ok) return u;
    if (aDroitCuisine(u.droits)) redirect(`/?refuse=${droits[0] ?? ""}`);
    redirect(u.role === "CUISINE" ? await accueilUtilisateur(u) : "/direction");
  }
  redirect(accueilDe(u.role));
}

/** Comme exigerDroit, pour une action qui enregistre : un droit en consultation seule ne suffit pas. */
export async function modifierDroit(...droits: (DroitCuisine | "menus")[]): Promise<UtilisateurConnecte> {
  const u = await exigerDroit(...droits);
  if (droits.length && !droits.some((d) => peutModifier(u, d))) refuserLecture();
  return u;
}
export const refuserLecture = (): never => redirect("/module-indisponible?lecture=1");

/**
 * Contrôle de gestion (factures des sites, contrôle des comptes, clôture, cessions du siège) :
 * l'administrateur, ou un compte à qui ce droit est donné. sites : codes concernés (null : tous).
 */
export async function exigerSiege(droit: DroitSiege): Promise<{ u: UtilisateurConnecte; sites: number[] | null }> {
  const u = await exigerRole("ADMIN", "CUISINE");
  if (u.role === "ADMIN") return { u, sites: null };
  if (u.role !== "CUISINE" || !u.droits.includes(droit)) redirect("/profil");
  return { u, sites: (await sitesAttribues(u)).map((s) => s.id) };
}

/** Même chose, ou le directeur de secteur, qui traite les mêmes envois avant le siège (à limiter à ses sites). */
export async function exigerSiegeOuDirecteur(droit: DroitSiege) {
  const u = await exigerRole("ADMIN", "DIRECTEUR", "CUISINE");
  return u.role === "DIRECTEUR" ? { u, sites: null } : exigerSiege(droit);
}

/** Droit cuisine pour l'affichage (menus, boutons) : même règle que exigerDroit, sans redirection. */
export const peut = (u: UtilisateurConnecte, d: DroitCuisine | "menus") => droitVendu(u.vendus, d) && (u.role === "ADMIN" || u.role === "GESTION" || u.droits.includes(d));

export const peutModifier = (u: UtilisateurConnecte, d: DroitCuisine | "menus") => peut(u, d) && !u.lecture.includes(d);

/** Espace de commande fournisseurs : la cuisine centrale (siteId null) ou le site du code de gestion. */
export async function siteCommandes(u: UtilisateurConnecte): Promise<number | null> {
  const s = u.role === "GESTION" ? await db.siteGestion.findFirst({ where: { utilisateurId: u.id } }) : await (await import("./contexte")).gestionActive(u);
  return s && !s.accesCuisineCentrale ? s.id : null;
}

// Sites accessibles : tous pour la cuisine, ceux où l'adresse est autorisée pour un client (multi-sites)
export async function sitesAccessibles(u: UtilisateurConnecte) {
  return db.etablissement.findMany({
    where: { actif: true, ...(u.role === "ETABLISSEMENT" ? { acces: { some: { email: u.email } } } : {}) },
    orderBy: { nom: "asc" },
  });
}

// Un compte client ne voit que les établissements où son adresse est autorisée ; admin et cuisine voient tout
export async function exigerAccesEtablissement(etablissementId: number): Promise<UtilisateurConnecte> {
  const u = await exigerRole("ADMIN", "CUISINE", "ETABLISSEMENT");
  if (u.role === "ETABLISSEMENT") {
    const a = await db.accesEtablissement.findUnique({ where: { email_etablissementId: { email: u.email, etablissementId } }, include: { etablissement: true } });
    if (!a || !a.etablissement.actif) redirect("/client");
  } else await (await import("./contexte")).exigerClient(u, etablissementId);
  return u;
}
