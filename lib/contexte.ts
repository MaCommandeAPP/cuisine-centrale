import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import type { Prisma } from "@prisma/client";
import { sitesAttribues, type UtilisateurConnecte } from "./auth";
import { aDroitCuisine } from "./droits";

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

/**
 * Filtre Prisma des commandes visibles (commandes reçues, production, conditionnement) :
 * pour un code « cuisine centrale », les clients qu'il livre (« Cuisine qui livre ») ;
 * pour un autre code, les clients qui lui sont rattachés.
 */
export async function filtreCommandesClients(u: UtilisateurConnecte): Promise<Prisma.CommandeWhereInput> {
  const codes = await codesClients(u);
  if (codes === null) return {};
  const ids = codes.map((c) => c.id);
  const cuisines = (await db.siteGestion.findMany({ where: { id: { in: ids }, accesCuisineCentrale: true }, select: { id: true } })).map((c) => c.id);
  const autres = ids.filter((id) => !cuisines.includes(id));
  return { etablissement: { OR: [...(cuisines.length ? [{ cuisineId: { in: cuisines } }] : []), { siteId: { in: autres } }] } };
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
  if (u.role === "ADMIN") return cuisineUnique();
  if (u.role !== "CUISINE" && u.role !== "DIRECTEUR") return null;
  const ids = (await sitesAttribues(u)).map((s) => s.id);
  const cc = await db.siteGestion.findMany({ where: { id: { in: ids }, accesCuisineCentrale: true }, select: { id: true } });
  if (cc.length === 1) return cc[0].id;
  // Compte de l'équipe cuisine sans code cuisine centrale attribué : la cuisine, s'il n'y en a qu'une
  return cc.length === 0 && aDroitCuisine(u.droits) ? cuisineUnique() : null;
}

/** L'unique code de gestion « cuisine centrale » actif, s'il n'y en a qu'un. */
export async function cuisineUnique(): Promise<number | null> {
  const cc = await db.siteGestion.findMany({ where: { accesCuisineCentrale: true, actif: true }, select: { id: true }, take: 2 });
  return cc.length === 1 ? cc[0].id : null;
}

/**
 * Cuisines centrales visibles (tournées, véhicules, chauffeurs, allotissement…) :
 * null : toutes (administrateur hors gestion). Sinon la liste des codes « cuisine centrale » de la personne
 * (le code ouvert s'il en est un) ; liste vide : la cuisine par défaut (éléments sans cuisine).
 */
export async function cuisinesVisibles(u: UtilisateurConnecte): Promise<number[] | null> {
  const active = await gestionActive(u);
  if (active) return active.accesCuisineCentrale ? [active.id] : [];
  if (u.role === "ADMIN") return null;
  if (u.role !== "CUISINE" && u.role !== "DIRECTEUR") return [];
  const ids = (await sitesAttribues(u)).map((s) => s.id);
  const cc = (await db.siteGestion.findMany({ where: { id: { in: ids }, accesCuisineCentrale: true }, select: { id: true } })).map((c) => c.id);
  if (cc.length) return cc;
  // Équipe cuisine sans code cuisine centrale attribué : la cuisine, s'il n'y en a qu'une
  const unique = aDroitCuisine(u.droits) ? await cuisineUnique() : null;
  return unique ? [unique] : [];
}

/** Filtre Prisma { cuisineId } des éléments d'une cuisine (tournée, véhicule, chauffeur) visibles par la personne. */
export async function filtreCuisine(u: UtilisateurConnecte): Promise<{ cuisineId?: number | null | { in: number[] } }> {
  const ids = await cuisinesVisibles(u);
  if (ids === null) return {};
  return ids.length === 0 ? { cuisineId: null } : ids.length === 1 ? { cuisineId: ids[0] } : { cuisineId: { in: ids } };
}

/** Cuisine à donner à un nouvel élément : celle choisie dans le formulaire si elle est visible, sinon la cuisine de travail. */
export async function cuisinePourCreation(u: UtilisateurConnecte, demandee: number | null): Promise<number | null> {
  const ids = await cuisinesVisibles(u);
  if (demandee && (ids === null || ids.includes(demandee))) {
    const ok = await db.siteGestion.findFirst({ where: { id: demandee, accesCuisineCentrale: true }, select: { id: true } });
    if (ok) return ok.id;
  }
  if (ids && ids.length) return ids[0];
  return cuisineCourante(u);
}

/**
 * Périmètre des livraisons de la personne.
 * cuisine : undefined = toutes les tournées (administrateur hors gestion) ; un id = les tournées de cette cuisine centrale ;
 * null = la cuisine par défaut (tournées sans cuisine).
 * visibles : clients à montrer quand la personne ne gère pas toute la cuisine (codes de gestion sans cuisine centrale), sinon null.
 */
export async function perimetreLivraisons(u: UtilisateurConnecte): Promise<{ cuisine: number | null | undefined; visibles: Set<number> | null; filtre: { cuisineId?: number | null } }> {
  const ids = await cuisinesVisibles(u);
  if (ids === null) return { cuisine: undefined, visibles: null, filtre: {} };
  // Une cuisine centrale gère toutes ses tournées ; avec plusieurs codes cuisine centrale, la première (ouvrir le code pour changer)
  if (ids.length) return { cuisine: ids[0], visibles: null, filtre: { cuisineId: ids[0] } };
  return { cuisine: null, visibles: await idsClientsVisibles(u), filtre: { cuisineId: null } };
}
