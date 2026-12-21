import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import type { Prisma } from "@prisma/client";
import { sitesAttribues, type UtilisateurConnecte } from "./auth";

export const COOKIE_GESTION = "gestion";

/**
 * Gestion ouverte : le code de gestion que la personne a ouvert (code saisi ou validé à l'ouverture).
 * Tant qu'une gestion est ouverte, tous les modules (cuisine, HACCP, commandes fournisseurs…) restent dans son menu.
 * Un code de gestion connecté par son code est toujours dans sa propre gestion.
 */
export async function gestionActive(u: UtilisateurConnecte) {
  if (u.role === "GESTION") return db.siteGestion.findUnique({ where: { utilisateurId: u.id } });
  const id = Number((await cookies()).get(COOKIE_GESTION)?.value) || 0;
  if (!id || !["ADMIN", "DIRECTEUR", "CUISINE"].includes(u.role)) return null;
  if (u.role !== "ADMIN" && !(await sitesAttribues(u)).some((s) => s.id === id)) return null;
  return db.siteGestion.findUnique({ where: { id } });
}

/**
 * Codes de gestion dont la personne voit les clients (onglet Clients).
 * null : tous les clients (administrateur sans gestion ouverte).
 * Sinon : la gestion ouverte, ou à défaut les codes attribués au compte. Aucun code : aucun client.
 */
export async function codesClients(u: UtilisateurConnecte): Promise<{ id: number; code: string; nom: string }[] | null> {
  const active = await gestionActive(u);
  if (active) return [{ id: active.id, code: active.code, nom: active.nom }];
  if (u.role === "ADMIN") return null;
  return sitesAttribues(u);
}

/**
 * Filtre Prisma des clients visibles par la personne : ceux rattachés à ses codes,
 * plus ceux que livrent ses codes « cuisine centrale » (« Cuisine qui livre » sur la fiche client).
 */
export async function filtreClients(u: UtilisateurConnecte): Promise<Prisma.EtablissementWhereInput> {
  const codes = await codesClients(u);
  if (codes === null) return {};
  const ids = codes.map((c) => c.id);
  const cuisines = (await db.siteGestion.findMany({ where: { id: { in: ids }, accesCuisineCentrale: true }, select: { id: true } })).map((c) => c.id);
  return cuisines.length ? { OR: [{ siteId: { in: ids } }, { cuisineId: { in: cuisines } }] } : { siteId: { in: ids } };
}

/** Filtre Prisma des commandes visibles : celles des clients de ses codes. */
export async function filtreCommandesClients(u: UtilisateurConnecte): Promise<Prisma.CommandeWhereInput> {
  const f = await filtreClients(u);
  return Object.keys(f).length ? { etablissement: f } : {};
}

/** Vérifie que le client appartient à l'un des codes de la personne (sinon retour à la liste). */
export async function exigerClient(u: UtilisateurConnecte, etablissementId: number, retour = "/admin/etablissements") {
  const ok = await db.etablissement.findFirst({ where: { id: etablissementId, ...(await filtreClients(u)) }, select: { id: true } });
  if (!ok) redirect(retour);
}

/** Plans de production enregistrés visibles : ceux qui portent l'un de ses codes (tous pour l'administrateur hors gestion). */
export function filtrePlans(codes: { id: number }[] | null) {
  return codes === null ? {} : { codes: { hasSome: codes.map((c) => c.id) } };
}

/** Identifiants des clients visibles (null : tous). Sert aux livraisons, calculées sur toutes les tournées puis filtrées. */
export async function idsClientsVisibles(u: UtilisateurConnecte): Promise<Set<number> | null> {
  const f = await filtreClients(u);
  if (!Object.keys(f).length) return null;
  return new Set((await db.etablissement.findMany({ where: f, select: { id: true } })).map((e) => e.id));
}

/**
 * Cuisine centrale de travail : le code « cuisine centrale » ouvert (ou celui du compte du code),
 * sinon l'unique code cuisine centrale attribué au compte. null : cuisine par défaut (réglages communs).
 */
export async function cuisineCourante(u: UtilisateurConnecte): Promise<number | null> {
  const active = await gestionActive(u);
  if (active) return active.accesCuisineCentrale ? active.id : null;
  if (u.role !== "CUISINE" && u.role !== "DIRECTEUR") return null;
  const ids = (await sitesAttribues(u)).map((s) => s.id);
  const cc = await db.siteGestion.findMany({ where: { id: { in: ids }, accesCuisineCentrale: true }, select: { id: true } });
  return cc.length === 1 ? cc[0].id : null;
}
