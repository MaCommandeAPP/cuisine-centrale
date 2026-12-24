"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import { exigerRole } from "./auth";
import { estVendu } from "./modules-vendus";
import { modifierGestion, clientsDesEffectifs } from "./gestion";
import { analyseRecette } from "./production";
import { ajouterJours, aujourdhuiISO, versDate } from "./dates";
import { lignesRemise, ligneSaisie, lireLignes, lireNombre, passagePermis, VALIDITE_JOURS } from "./devis";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;
const ent = (f: FormData, k: string) => Number(txt(f, k)) || 0;
const dateOk = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(versDate(v).getTime());
const err = (chemin: string, m: string): never => redirect(`${chemin}?erreur=${encodeURIComponent(m)}`);

export type CoutsRecettes = { convives: { id: number; nom: string }[]; couts: Record<number, Record<number, number | null>> };
/** Coût matière d'une portion de chaque fiche (sauces associées comprises), par type de convive ; null si un grammage ou un prix manque. */
export async function coutsRecettes(siteId: number, ids: number[]): Promise<CoutsRecettes> {
  await modifierGestion(Number(siteId) || 0, "devis");
  const demandees = (Array.isArray(ids) ? ids : []).filter((n) => Number.isInteger(n)).slice(0, 400);
  const ingredients = { include: { produit: { select: { allergenes: true, qteParCond: true, prixCond: true } }, grammages: { select: { typeConviveId: true, quantite: true } } } } as const;
  const [convives, recettes] = await Promise.all([
    db.typeConvive.findMany({ where: { actif: true }, orderBy: [{ ordre: "asc" }, { nom: "asc" }], select: { id: true, nom: true } }),
    db.recette.findMany({ where: { id: { in: demandees } }, include: { ingredients, liees: { include: { enfant: { include: { ingredients } } } } } }),
  ]);
  const couts: CoutsRecettes["couts"] = {};
  for (const r of recettes) {
    const fiches = [r, ...r.liees.map((l) => l.enfant)], prix = fiches.every((f) => f.ingredients.every((i) => i.produit.prixCond > 0));
    const analyses = fiches.map((f) => analyseRecette(f, convives).couts);
    couts[r.id] = Object.fromEntries(convives.map((c) => [c.id, prix && analyses.every((a) => a[c.id] !== null) ? analyses.reduce((t, a) => t + a[c.id]!, 0) : null]));
  }
  return { convives, couts };
}

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
/** Numéro suivant du site pour l'année : DE-2026-0001. Verrou par site, pour que deux créations simultanées ne prennent pas le même. */
async function numeroDevis(tx: Tx, siteId: number, annee: number) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${siteId})`;
  const debut = `DE-${annee}-`;
  const der = await tx.devis.findFirst({ where: { siteId, numero: { startsWith: debut } }, orderBy: { numero: "desc" } });
  return `${debut}${String((der ? Number(der.numero.slice(debut.length)) : 0) + 1).padStart(4, "0")}`;
}

async function lireDevis(f: FormData) {
  const siteId = ent(f, "siteId");
  const { u, site } = await modifierGestion(siteId, "devis");
  const devis = await db.devis.findFirst({ where: { id: ent(f, "devisId"), siteId }, include: { lignes: { orderBy: { ordre: "asc" } } } });
  if (!devis) redirect(`/gestion/${siteId}/devis`);
  return { u, site, devis, retour: `/gestion/${siteId}/devis/${devis.id}` };
}

/** Administrateur : ouvre le module Devis sur un code de gestion, depuis l'app Devis de son accueil. */
export async function ouvrirModuleDevis(f: FormData) {
  const u = await exigerRole("ADMIN");
  if (!estVendu(u.vendus, "devis")) redirect("/module-indisponible?module=devis");
  await db.siteGestion.updateMany({ where: { id: ent(f, "siteId"), NOT: { modules: { has: "devis" } } }, data: { modules: { push: "devis" } } });
  revalidatePath("/", "layout");
  redirect("/gestion/devis");
}

/** Création (sans devisId) ou modification d'un brouillon. En cas d'erreur, la saisie reste à l'écran. */
export async function enregistrerDevis(_: { erreur?: string }, f: FormData): Promise<{ erreur?: string }> {
  const siteId = ent(f, "siteId"), devisId = ent(f, "devisId");
  const { u, site } = await modifierGestion(siteId, "devis");
  const existant = devisId ? await db.devis.findFirst({ where: { id: devisId, siteId } }) : null;
  if (devisId && !existant) return { erreur: "Ce devis n'existe plus." };
  if (existant && existant.statut !== "BROUILLON") return { erreur: "Ce devis a déjà été envoyé : ouvrez-le et cliquez sur « Modifier » pour le repasser en brouillon." };

  const clientNom = txt(f, "clientNom"), date = txt(f, "date"), validite = txt(f, "validite");
  if (!clientNom) return { erreur: "Indiquez le nom du client." };
  if (!dateOk(date) || !dateOk(validite)) return { erreur: "Indiquez la date du devis et sa date de validité." };
  if (validite < date) return { erreur: "La date de validité est avant la date du devis." };
  const remise = lireNombre(f.get("remise")) ?? 0, acompte = lireNombre(f.get("acompte")) ?? 0;
  if (remise < 0 || remise > 100 || acompte < 0 || acompte > 100) return { erreur: "La remise et l'acompte sont des pourcentages, entre 0 et 100." };
  const lu = lireLignes(txt(f, "lignes"));
  if ("erreur" in lu) return lu;
  if (!lu.lignes.length) return { erreur: "Ajoutez au moins une ligne au devis." };

  // Client existant : seulement parmi ceux du site (ou celui déjà enregistré sur le devis)
  const etabId = ent(f, "etablissementId");
  const etab = etabId ? await db.etablissement.findFirst({ where: { id: etabId, ...(etabId === existant?.etablissementId ? {} : clientsDesEffectifs(site)) }, select: { id: true } }) : null;
  const donnees = {
    clientNom, etablissementId: etab?.id ?? null, clientContact: opt(f, "clientContact"), clientAdresse: opt(f, "clientAdresse"), clientSiret: opt(f, "clientSiret"), clientTva: opt(f, "clientTva"),
    objet: opt(f, "objet"), periode: opt(f, "periode"), conditions: opt(f, "conditions"), date: versDate(date), validite: versDate(validite), remise, acompte,
  };
  const lignes = { create: lu.lignes.map((l, ordre) => ({ ...l, ordre })) };
  const id = await db.$transaction(async (tx) => {
    if (!existant) return (await tx.devis.create({ data: { ...donnees, siteId, creePar: u.nom, numero: await numeroDevis(tx, siteId, Number(date.slice(0, 4))), lignes } })).id;
    // Marqué envoyé dans un autre onglet pendant la saisie : on ne change plus rien
    const { count } = await tx.devis.updateMany({ where: { id: existant.id, statut: "BROUILLON" }, data: donnees });
    if (!count) return null;
    await tx.ligneDevis.deleteMany({ where: { devisId: existant.id } });
    await tx.devis.update({ where: { id: existant.id }, data: { lignes } });
    return existant.id;
  });
  if (!id) return { erreur: "Ce devis vient d'être marqué envoyé : il ne se modifie plus." };
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/devis/${id}?ok=enregistre`);
}

/** Envoyé, accepté, refusé, ou retour en arrière. */
export async function changerStatutDevis(f: FormData) {
  const { devis, retour } = await lireDevis(f);
  const vers = txt(f, "statut");
  if (!passagePermis(devis.statut, vers)) err(retour, "Le statut de ce devis a changé entre-temps. Vérifiez-le ci-dessous.");
  if (devis.factureId) err(retour, "Une facture a été préparée depuis ce devis : supprimez d'abord son brouillon pour revenir en arrière.");
  const repondu = vers === "ACCEPTE" || vers === "REFUSE";
  const { count } = await db.devis.updateMany({
    where: { id: devis.id, statut: devis.statut, factureId: null },
    data: { statut: vers, reponduLe: repondu ? new Date() : null, reponse: repondu ? opt(f, "reponse") : null, ...(vers === "ENVOYE" && !devis.envoyeLe ? { envoyeLe: new Date() } : {}) },
  });
  if (!count) err(retour, "Le statut de ce devis a changé entre-temps. Vérifiez-le ci-dessous.");
  revalidatePath(`/gestion/${devis.siteId}`, "layout");
  redirect(vers === "BROUILLON" ? `${retour}/modifier` : `${retour}?ok=statut`);
}

/** Nouveau brouillon avec le même contenu, daté d'aujourd'hui et valable aussi longtemps. */
export async function dupliquerDevis(f: FormData) {
  const { u, devis: d } = await lireDevis(f);
  const date = versDate(aujourdhuiISO()), duree = Math.round((d.validite.getTime() - d.date.getTime()) / 86400000) || VALIDITE_JOURS;
  const copie = await db.$transaction(async (tx) => tx.devis.create({
    data: {
      siteId: d.siteId, numero: await numeroDevis(tx, d.siteId, date.getUTCFullYear()), date, validite: ajouterJours(date, duree), creePar: u.nom,
      etablissementId: d.etablissementId, clientNom: d.clientNom, clientContact: d.clientContact, clientAdresse: d.clientAdresse, clientSiret: d.clientSiret, clientTva: d.clientTva,
      objet: d.objet, periode: d.periode, remise: d.remise, acompte: d.acompte, conditions: d.conditions,
      lignes: { create: d.lignes.map((l, ordre) => ({ ...ligneSaisie(l), ordre })) },
    },
  }));
  revalidatePath(`/gestion/${d.siteId}`, "layout");
  redirect(`/gestion/${d.siteId}/devis/${copie.id}/modifier`);
}

/** Seul un brouillon jamais envoyé se supprime : le client peut avoir les autres en main. */
export async function supprimerDevis(f: FormData) {
  const { devis, retour } = await lireDevis(f);
  const { count } = await db.devis.deleteMany({ where: { id: devis.id, statut: "BROUILLON", envoyeLe: null } });
  if (!count) err(retour, "Un devis déjà envoyé ne se supprime pas : marquez-le refusé.");
  revalidatePath(`/gestion/${devis.siteId}`, "layout");
  redirect(`/gestion/${devis.siteId}/devis?ok=supprime`);
}

/** Devis accepté : brouillon de facture exceptionnelle avec les mêmes lignes et le même total, à vérifier puis émettre dans Factures. */
export async function facturerDevis(f: FormData) {
  const { site, devis, retour } = await lireDevis(f);
  await modifierGestion(site.id, "factures");
  const date = versDate(aujourdhuiISO());
  const factureId = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${site.id})`;
    const d = await tx.devis.findUnique({ where: { id: devis.id }, include: { lignes: { orderBy: { ordre: "asc" } } } });
    if (!d || d.statut !== "ACCEPTE") return null;
    if (d.factureId) return d.factureId;
    const facture = await tx.facture.create({
      data: {
        siteId: site.id, type: "EXCEPTIONNELLE", date, echeance: ajouterJours(date, site.delaiPaiement),
        clientNom: d.clientNom, clientAdresse: d.clientAdresse, clientSiret: d.clientSiret, clientTva: d.clientTva,
        objet: [d.objet, `devis ${d.numero}`].filter(Boolean).join(" · "),
        lignes: { create: [...d.lignes, ...lignesRemise(d.lignes, d.remise)].map(({ designation, quantite, unite, prixHT, tauxTva }, ordre) => ({ designation, quantite, unite, prixHT, tauxTva, ordre })) },
      },
    });
    await tx.devis.update({ where: { id: d.id }, data: { factureId: facture.id } });
    return facture.id;
  });
  if (!factureId) err(retour, "Marquez d'abord le devis accepté.");
  revalidatePath(`/gestion/${site.id}`, "layout");
  redirect(`/gestion/${site.id}/factures/${factureId}`);
}
