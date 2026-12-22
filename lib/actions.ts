"use server";

import { createHash } from "node:crypto";
import { LIBELLE_STATUT, OPTIONS_MENU } from "./constantes";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import { estLimite } from "./droits";
import { exigerRole, exigerAccesEtablissement, modifierDroit, peutModifier, refuserLecture, sitesAttribues } from "./auth";
import { nouveauJeton } from "./acces";
import { codesClients, exigerClient, filtreCommandesClients, cuisineCourante } from "./contexte";
import { fixerStock, espaceCuisine } from "./stock";
import { geocoder } from "./geo";
import { versDate, versISO, heureLimiteCommande } from "./dates";
import { exigerCarte, droitsMenus, carteIdEtablissement } from "./menus";
import { associerReferences, baseDe, estDateISO, joursAPrevoir } from "./previsionnel-calcul";
import { enregistrerPrevisions } from "./previsionnel";
import type { Prisma, Repas, StatutCommande } from "@prisma/client";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;
const coord = (f: FormData, k: string, max: number) => { const n = Number(String(f.get(k) ?? "").trim().replace(",", ".")); return String(f.get(k) ?? "").trim() && Number.isFinite(n) && Math.abs(n) <= max ? n : null; };
const num = (f: FormData, k: string, def = 0) => {
  const v = parseFloat(txt(f, k).replace(",", "."));
  return Number.isFinite(v) ? v : def;
};
const liste = (f: FormData, k: string) => f.getAll(k).map(String).filter(Boolean);

// ---------- Types de convives ----------
export async function creerConvive(f: FormData) {
  await modifierDroit("referentiels");
  const nom = txt(f, "nom");
  if (!nom) return;
  const max = await db.typeConvive.aggregate({ _max: { ordre: true } });
  await db.typeConvive.create({ data: { nom, ordre: (max._max.ordre ?? 0) + 1 } });
  revalidatePath("/admin/convives");
}
export async function majConvive(f: FormData) {
  await modifierDroit("referentiels");
  await db.typeConvive.update({
    where: { id: num(f, "id") },
    data: { nom: txt(f, "nom"), ordre: num(f, "ordre"), actif: f.get("actif") === "on" },
  });
  revalidatePath("/admin/convives");
}

// ---------- Fournisseurs ----------
export async function enregistrerFournisseur(f: FormData) {
  await modifierDroit("referentiels");
  const id = num(f, "id");
  const data = {
    nom: txt(f, "nom"), contact: opt(f, "contact"), email: opt(f, "email"), telephone: opt(f, "telephone"), delaiJours: num(f, "delaiJours", 2),
    // Paramètres de commande (module Commandes fournisseurs)
    emailCommande: opt(f, "emailCommande"), modeEnvoi: ["EMAIL", "EDI", "PORTAIL", "TELEPHONE"].includes(txt(f, "modeEnvoi")) ? txt(f, "modeEnvoi") : "EMAIL",
    franco: num(f, "franco"), fraisPort: num(f, "fraisPort"), heureLimite: /^\d{2}:\d{2}$/.test(txt(f, "heureLimite")) ? txt(f, "heureLimite") : "12:00",
    joursLivraison: f.has("joursLivraisonForm") ? f.getAll("joursLivraison").map(Number).filter((j) => j >= 1 && j <= 7) : undefined,
    codeClient: opt(f, "codeClient"), gln: opt(f, "gln"), siret: opt(f, "siret"), adresse: opt(f, "adresse"), notes: opt(f, "notes"),
  };
  if (!data.nom) return;
  if (id) await db.fournisseur.update({ where: { id }, data });
  else await db.fournisseur.create({ data });
  revalidatePath("/admin/fournisseurs");
}

// ---------- Produits ----------
export async function enregistrerProduit(f: FormData) {
  const u = await modifierDroit("referentiels");
  const id = num(f, "id");
  const data = {
    nom: txt(f, "nom"), famille: opt(f, "famille"), fournisseurId: num(f, "fournisseurId") || null,
    uniteBase: txt(f, "uniteBase") || "g", conditionnement: opt(f, "conditionnement"),
    qteParCond: num(f, "qteParCond", 1000), prixCond: num(f, "prixCond"),
    origine: opt(f, "origine"), allergenes: liste(f, "allergenes"), labels: liste(f, "labels"),
    actif: f.get("actif") === "on" || !id,
    reference: opt(f, "reference"), ean: opt(f, "ean"), tauxTva: f.has("tauxTva") ? num(f, "tauxTva", 5.5) : undefined, stockMini: num(f, "stockMini"),
  };
  if (!data.nom) return;
  // Mercuriale : chaque changement de prix est historisé (utilisé par les commandes fournisseurs)
  const avant = id ? await db.produit.findUnique({ where: { id } }) : null;
  const pr = id ? await db.produit.update({ where: { id }, data }) : await db.produit.create({ data });
  if (!avant || avant.prixCond !== pr.prixCond) await db.prixProduit.create({ data: { produitId: pr.id, prixCond: pr.prixCond, source: "CATALOGUE" } });
  // Stock saisi sur la fiche : celui de la cuisine centrale de travail
  if (f.has("stock")) await fixerStock(espaceCuisine(await cuisineCourante(u)), pr.id, num(f, "stock"));
  revalidatePath("/admin/produits");
  redirect("/admin/produits");
}

// ---------- Recettes ----------
export async function creerRecette(f: FormData) {
  await modifierDroit("referentiels");
  const nom = txt(f, "nom");
  if (!nom) return;
  const r = await db.recette.create({ data: { nom, composante: txt(f, "composante") || "Plat", textures: ["Normale"] } });
  redirect(`/admin/recettes/${r.id}`);
}
export async function majRecette(f: FormData) {
  await modifierDroit("referentiels");
  const id = num(f, "id");
  await db.recette.update({
    where: { id },
    data: {
      nom: txt(f, "nom"), composante: txt(f, "composante"), tauxPerte: num(f, "tauxPerte"), dlcJours: num(f, "dlcJours", 3),
      regimes: liste(f, "regimes"), textures: liste(f, "textures").length ? liste(f, "textures") : ["Normale"],
      etapes: opt(f, "etapes"), cuisson: opt(f, "cuisson"), actif: f.get("actif") === "on",
      version: { increment: 1 },
    },
  });
  revalidatePath(`/admin/recettes/${id}`);
}
export async function ajouterIngredient(f: FormData) {
  await modifierDroit("referentiels");
  const recetteId = num(f, "recetteId");
  const produitId = num(f, "produitId");
  if (!produitId) return;
  await db.ingredientRecette.upsert({ where: { recetteId_produitId: { recetteId, produitId } }, create: { recetteId, produitId }, update: {} });
  revalidatePath(`/admin/recettes/${recetteId}`);
}
export async function retirerIngredient(f: FormData) {
  await modifierDroit("referentiels");
  const recetteId = num(f, "recetteId");
  await db.ingredientRecette.delete({ where: { id: num(f, "ingredientId") } });
  revalidatePath(`/admin/recettes/${recetteId}`);
}
// Grille de grammages : champs nommés g_<ingredientId>_<typeConviveId>
export async function enregistrerGrammages(f: FormData) {
  await modifierDroit("referentiels");
  const recetteId = num(f, "recetteId");
  const ops = [];
  for (const [cle, valeur] of f.entries()) {
    const m = cle.match(/^g_(\d+)_(\d+)$/);
    if (!m) continue;
    const ingredientId = Number(m[1]), typeConviveId = Number(m[2]);
    const v = parseFloat(String(valeur).replace(",", "."));
    if (String(valeur).trim() === "" || !Number.isFinite(v)) {
      ops.push(db.grammage.deleteMany({ where: { ingredientId, typeConviveId } }));
    } else {
      ops.push(db.grammage.upsert({
        where: { ingredientId_typeConviveId: { ingredientId, typeConviveId } },
        create: { ingredientId, typeConviveId, quantite: v }, update: { quantite: v },
      }));
    }
  }
  await db.$transaction(ops);
  await db.recette.update({ where: { id: recetteId }, data: { version: { increment: 1 } } });
  revalidatePath(`/admin/recettes/${recetteId}`);
}

// ---------- Établissements ----------
async function cuisineValide(id: number | null) {
  if (!id) return null;
  return (await db.siteGestion.findFirst({ where: { id, accesCuisineCentrale: true }, select: { id: true } }))?.id ?? null;
}
const hhmm = (f: FormData, k: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(txt(f, k)) ? txt(f, k) : null);

export async function enregistrerEtablissement(f: FormData) {
  const u = await modifierDroit("clients");
  const id = num(f, "id");
  if (id) await exigerClient(u, id);
  // Code de gestion de rattachement : obligatoirement l'un des codes de la personne (l'administrateur peut n'en mettre aucun)
  const codes = await codesClients(u);
  const siteDemande = num(f, "siteId") || null;
  const siteId = codes === null ? siteDemande : codes.some((c) => c.id === siteDemande) ? siteDemande : codes[0]?.id;
  if (siteId === undefined) redirect("/admin/etablissements");
  const data = {
    nom: txt(f, "nom"), type: txt(f, "type") || "Autre", adresse: opt(f, "adresse"), contact: opt(f, "contact"), email: opt(f, "email"),
    heureLimite: txt(f, "heureLimite") || "10:00", joursAvance: num(f, "joursAvance", 2), coefficient: num(f, "coefficient", 1),
    nbChoixMax: num(f, "nbChoixMax", 2), tourneeId: num(f, "tourneeId") || null, consignesLivraison: opt(f, "consignesLivraison"),
    factureNom: opt(f, "factureNom"), factureAdresse: opt(f, "factureAdresse"), factureSiret: opt(f, "factureSiret"), factureTva: opt(f, "factureTva"), actif: f.get("actif") === "on" || !id,
    ordreTournee: 0, livrerAvant: hhmm(f, "livrerAvant"), livrerApres: hhmm(f, "livrerApres"),
    fermeDebut: hhmm(f, "fermeDebut") && hhmm(f, "fermeFin") ? hhmm(f, "fermeDebut") : null, fermeFin: hhmm(f, "fermeDebut") && hhmm(f, "fermeFin") ? hhmm(f, "fermeFin") : null, dureeArret: Math.min(120, Math.max(1, num(f, "dureeArret", 10) || 10)),
    latitude: coord(f, "latitude", 90), longitude: coord(f, "longitude", 180), carteId: num(f, "carteId") || null,
    siteId,
    // Cuisine centrale qui livre : un code de gestion « cuisine centrale » actif
    cuisineId: await cuisineValide(num(f, "cuisineId") || null),
  };
  // Position GPS : saisie à la main, sinon calculée depuis l'adresse (nouvelle adresse ou position inconnue)
  const ancien = id ? await db.etablissement.findUnique({ where: { id }, select: { adresse: true, latitude: true, longitude: true } }) : null;
  const adresseChangee = !ancien || ancien.adresse !== data.adresse;
  const saisieManuelle = data.latitude !== null && data.longitude !== null && (!ancien || data.latitude !== ancien.latitude || data.longitude !== ancien.longitude);
  if (data.adresse && !saisieManuelle && (adresseChangee || data.latitude === null || data.longitude === null)) {
    const g = await geocoder(data.adresse);
    if (g) { data.latitude = g.lat; data.longitude = g.lon; } else if (adresseChangee) { data.latitude = null; data.longitude = null; }
  }
  // Changement de tournée : l'établissement passe en fin de tournée
  const avant = id ? await db.etablissement.findUnique({ where: { id }, select: { tourneeId: true, ordreTournee: true } }) : null;
  if (avant && avant.tourneeId === data.tourneeId) data.ordreTournee = avant.ordreTournee;
  else if (data.tourneeId) data.ordreTournee = ((await db.etablissement.aggregate({ where: { tourneeId: data.tourneeId }, _max: { ordreTournee: true } }))._max.ordreTournee ?? 0) + 1;
  if (!data.nom) return;
  const services = liste(f, "services").map((s) => { const [jour, repas] = s.split("_"); return { jour: Number(jour), repas: repas as Repas }; });
  const convives = liste(f, "convives").map(Number);
  let etabId = id;
  if (id) {
    await db.$transaction([
      db.etablissement.update({ where: { id }, data }),
      db.serviceEtablissement.deleteMany({ where: { etablissementId: id } }),
      db.etablissementConvive.deleteMany({ where: { etablissementId: id } }),
    ]);
  } else {
    // Le lien d'accès client est généré dès la création
    etabId = (await db.etablissement.create({ data: { ...data, lienAcces: nouveauJeton() } })).id;
  }
  await db.serviceEtablissement.createMany({ data: services.map((s) => ({ ...s, etablissementId: etabId })) });
  await db.etablissementConvive.createMany({ data: convives.map((typeConviveId) => ({ typeConviveId, etablissementId: etabId })) });
  revalidatePath("/admin/etablissements");
  redirect(id ? "/admin/etablissements" : `/admin/etablissements/${etabId}?cree=1`);
}

// ---------- Menus ----------
// Plusieurs menus possibles (Menu scolaire, Menu EHPAD…), chacun attribuable à un code de gestion qui peut le modifier
const retourMenus = (f: FormData) => { const r = txt(f, "retour"); return r.startsWith("/") ? r : "/admin/menus"; };
async function menuDe(f: FormData) {
  const carteId = num(f, "carteId");
  await exigerCarte(carteId);
  const date = versDate(txt(f, "date"));
  const repas = txt(f, "repas") as Repas;
  return db.menu.upsert({ where: { carteId_date_repas: { carteId, date, repas } }, create: { carteId, date, repas }, update: {} });
}
function revaliderMenus(f: FormData) {
  revalidatePath("/admin/menus");
  revalidatePath(retourMenus(f).split("?")[0]);
}
export async function ajouterPlatMenu(f: FormData) {
  const menu = await menuDe(f);
  // Plat choisi dans la liste, ou tapé dans le champ de recherche (nom exact de la fiche)
  const nom = txt(f, "recetteNom");
  const recette = num(f, "recetteId")
    ? await db.recette.findUnique({ where: { id: num(f, "recetteId") } })
    : nom ? await db.recette.findFirst({ where: { actif: true, nom: { equals: nom, mode: "insensitive" } } }) ?? await db.recette.findFirst({ where: { actif: true, nom: { contains: nom, mode: "insensitive" } }, orderBy: { nom: "asc" } }) : null;
  if (!recette) redirect(`${retourMenus(f).split("?")[0]}?carte=${num(f, "carteId")}&semaine=${txt(f, "date")}&erreur=${encodeURIComponent(`Aucune fiche recette ne correspond à « ${nom} ».`)}`);
  // Option de régime (Sans porc, Sans viande…) : plat de remplacement pour les convives concernés
  const option = OPTIONS_MENU.includes(txt(f, "option")) ? txt(f, "option") : null;
  await db.platMenu.upsert({
    where: { menuId_recetteId: { menuId: menu.id, recetteId: recette.id } },
    create: { menuId: menu.id, recetteId: recette.id, composante: recette.composante, option }, update: { option },
  });
  revaliderMenus(f);
}
export async function retirerPlatMenu(f: FormData) {
  const plat = await db.platMenu.findUnique({ where: { id: num(f, "platId") }, include: { menu: true } });
  if (!plat) return;
  await exigerCarte(plat.menu.carteId);
  await db.platMenu.delete({ where: { id: plat.id } });
  revaliderMenus(f);
}
export async function publierMenu(f: FormData) {
  const menu = await menuDe(f);
  await db.menu.update({ where: { id: menu.id }, data: { publie: f.get("publie") === "1" } });
  revaliderMenus(f);
}
// Recopie les menus d'une semaine sur la suivante
export async function dupliquerSemaine(f: FormData) {
  const carteId = num(f, "carteId");
  await exigerCarte(carteId);
  const lundi = versDate(txt(f, "lundi"));
  const fin = new Date(lundi.getTime() + 7 * 86400000);
  const menus = await db.menu.findMany({ where: { carteId, date: { gte: lundi, lt: fin } }, include: { plats: true } });
  for (const m of menus) {
    const date = new Date(m.date.getTime() + 7 * 86400000);
    const nouveau = await db.menu.upsert({ where: { carteId_date_repas: { carteId, date, repas: m.repas } }, create: { carteId, date, repas: m.repas }, update: {} });
    for (const p of m.plats) {
      await db.platMenu.upsert({
        where: { menuId_recetteId: { menuId: nouveau.id, recetteId: p.recetteId } },
        create: { menuId: nouveau.id, recetteId: p.recetteId, composante: p.composante, ordre: p.ordre, option: p.option }, update: {},
      });
    }
  }
  redirect(`${retourMenus(f).split("?")[0]}?carte=${carteId}&semaine=${new Date(fin).toISOString().slice(0, 10)}`);
}
// Création, renommage et attribution d'un menu à un code de gestion (cuisine et administration),
// menus de référence (administrateur, directeur de secteur, diététicienne) et menus d'un site qui a le module « Menus »
export async function enregistrerCarte(f: FormData) {
  const u = await exigerRole("ADMIN", "CUISINE", "GESTION", "DIRECTEUR");
  const id = num(f, "id");
  const nom = txt(f, "nom");
  if (!nom) return;
  const existante = id ? await db.carteMenu.findUnique({ where: { id } }) : null;
  if (id && !existante) return;
  // Menu d'un site, créé ou réglé depuis l'espace du code de gestion
  const siteForce = num(f, "siteForce");
  let data: { nom: string; description: string | null; siteId: number | null; typeConviveId: number | null; actif: boolean; reference: boolean };
  if (siteForce) {
    const site = await db.siteGestion.findUnique({ where: { id: siteForce } });
    if (!site || (existante && existante.siteId !== site.id)) return;
    const d = await droitsMenus(u, site);
    const ouvert = u.role === "ADMIN" || (u.role === "GESTION" ? site.utilisateurId === u.id : (await sitesAttribues(u)).some((s) => s.id === site.id));
    if (!ouvert || !d.siteModifie) return;
    data = { nom, description: opt(f, "description"), siteId: site.id, typeConviveId: num(f, "typeConviveId") || null, actif: id ? f.get("actif") === "on" : true, reference: false };
  } else {
    const d = await droitsMenus(u);
    const reference = f.get("reference") === "on";
    if (reference || existante?.reference ? !d.reference : !d.gerer) return;
    data = { nom, description: opt(f, "description"), siteId: reference ? null : num(f, "siteId") || null, typeConviveId: num(f, "typeConviveId") || null, actif: id ? f.get("actif") === "on" : true, reference };
  }
  const doublon = await db.carteMenu.findFirst({ where: { nom: { equals: nom, mode: "insensitive" }, ...(id ? { id: { not: id } } : {}) } });
  if (doublon) redirect(`${retourMenus(f).split("?")[0]}?carte=${doublon.id}&erreur=${encodeURIComponent("Un menu porte déjà ce nom.")}`);
  const c = id ? await db.carteMenu.update({ where: { id }, data }) : await db.carteMenu.create({ data: { ...data, ordre: await db.carteMenu.count() } });
  revalidatePath("/admin/menus");
  redirect(`${retourMenus(f).split("?")[0]}?carte=${c.id}`);
}
/**
 * Reprend un menu de référence dans un menu que l'on compose (celui du site, de la cuisine…) :
 * les plats de la référence sont ajoutés jour par jour, sur une ou plusieurs semaines, en brouillon.
 * Les plats déjà présents restent ; le site peut ensuite adapter puis publier.
 */
export async function reprendreReference(f: FormData) {
  const carteId = num(f, "carteId");
  const { carte } = await exigerCarte(carteId);
  const ref = await db.carteMenu.findUnique({ where: { id: num(f, "referenceId") } });
  const retour = retourMenus(f).split("?")[0];
  if (!ref || !ref.reference || ref.id === carte.id) redirect(`${retour}?carte=${carteId}&erreur=${encodeURIComponent("Choisissez un menu de référence.")}`);
  const lundi = versDate(txt(f, "lundi"));
  const semaines = Math.min(Math.max(num(f, "semaines") || 1, 1), 12);
  const fin = new Date(lundi.getTime() + semaines * 7 * 86400000);
  const menus = await db.menu.findMany({ where: { carteId: ref.id, date: { gte: lundi, lt: fin } }, include: { plats: true } });
  let plats = 0;
  for (const m of menus) {
    if (!m.plats.length) continue;
    const cible = await db.menu.upsert({ where: { carteId_date_repas: { carteId, date: m.date, repas: m.repas } }, create: { carteId, date: m.date, repas: m.repas }, update: {} });
    const r = await db.platMenu.createMany({ data: m.plats.map((p) => ({ menuId: cible.id, recetteId: p.recetteId, composante: p.composante, ordre: p.ordre, option: p.option })), skipDuplicates: true });
    plats += r.count;
  }
  revalidatePath(retour);
  const msg = plats ? `${plats} plat(s) repris de « ${ref.nom} ». Vérifiez puis publiez.` : `Aucun plat à reprendre : « ${ref.nom} » est vide sur cette période.`;
  redirect(`${retour}?carte=${carteId}&semaine=${versISO(lundi)}&${plats ? "ok" : "erreur"}=${encodeURIComponent(msg)}`);
}
/** Un menu pour chaque type de convive actif qui n'en a pas encore (ex. « Menu Maternelle »). */
export async function creerMenusParConvive(f: FormData) {
  const u = await exigerRole("ADMIN", "CUISINE", "GESTION", "DIRECTEUR");
  if (!(await droitsMenus(u)).gerer) return;
  const [types, cartes] = await Promise.all([
    db.typeConvive.findMany({ where: { actif: true }, orderBy: [{ ordre: "asc" }, { nom: "asc" }] }),
    db.carteMenu.findMany({ select: { nom: true, typeConviveId: true } }),
  ]);
  let ordre = cartes.length;
  let premier: number | null = null;
  for (const t of types) {
    if (cartes.some((c) => c.typeConviveId === t.id)) continue;
    let nom = `Menu ${t.nom}`;
    if (cartes.some((c) => c.nom.toLowerCase() === nom.toLowerCase())) nom = `${nom} (${t.id})`;
    const c = await db.carteMenu.create({ data: { nom, typeConviveId: t.id, description: `Composé pour les convives « ${t.nom} »`, ordre: ordre++ } });
    premier ??= c.id;
  }
  revalidatePath("/admin/menus");
  redirect(`${retourMenus(f).split("?")[0]}${premier ? `?carte=${premier}` : ""}`);
}
export async function supprimerCarte(f: FormData) {
  const u = await exigerRole("ADMIN", "CUISINE", "GESTION", "DIRECTEUR");
  if (!(await droitsMenus(u)).gerer) return;
  const id = num(f, "id");
  if ((await db.carteMenu.count()) <= 1) return;
  await db.carteMenu.delete({ where: { id } });
  redirect(retourMenus(f).split("?")[0]);
}

// ---------- Commandes ----------
// Quantités nommées q_<recetteId>_<typeConviveId>_<texture>
export async function enregistrerCommande(f: FormData) {
  const etablissementId = num(f, "etablissementId");
  const date = versDate(txt(f, "date"));
  const repas = txt(f, "repas") as Repas;
  const u = await exigerAccesEtablissement(etablissementId);
  // Compte de l'équipe aux accès limités : passer commande demande Production ou Clients en modification
  if (u.role === "CUISINE" && (u.lecture.length > 0 || estLimite(u.droits)) && !peutModifier(u, "production") && !peutModifier(u, "clients")) refuserLecture();
  // Seules l'administration et la cuisine peuvent corriger une commande après l'heure limite
  const depuisCuisine = txt(f, "origine") === "cuisine" && u.role !== "ETABLISSEMENT";
  const envoyer = txt(f, "envoyer") === "1";
  const etab = await db.etablissement.findUniqueOrThrow({ where: { id: etablissementId } });
  const limite = heureLimiteCommande(date, etab.joursAvance, etab.heureLimite);
  const existante = await db.commande.findUnique({ where: { etablissementId_date_repas: { etablissementId, date, repas } } });
  const verrouillee = new Date() >= limite || (existante && !["BROUILLON", "ENVOYEE"].includes(existante.statut));
  const retour = txt(f, "retour");
  const erreur = (m: string) => redirect(`${retour}?erreur=${encodeURIComponent(m)}`);
  if (verrouillee && !depuisCuisine) erreur("L'heure limite de commande est dépassée : contactez la cuisine.");

  const lignes: { recetteId: number; typeConviveId: number; texture: string; quantite: number }[] = [];
  for (const [cle, valeur] of f.entries()) {
    const m = cle.match(/^q_(\d+)_(\d+)_(.+)$/);
    const q = parseInt(String(valeur));
    if (m && q > 0) lignes.push({ recetteId: Number(m[1]), typeConviveId: Number(m[2]), texture: m[3], quantite: q });
  }

  // Contrôle du nombre de plats au choix par composante
  const menu = await db.menu.findUnique({ where: { carteId_date_repas: { carteId: await carteIdEtablissement(etab), date, repas } }, include: { plats: true } });
  const parComposante = new Map<string, Set<number>>();
  for (const l of lignes) {
    const plat = menu?.plats.find((p) => p.recetteId === l.recetteId);
    if (plat?.option) continue; // les options de régime ne comptent pas dans les plats au choix
    const comp = plat?.composante ?? "?";
    parComposante.set(comp, (parComposante.get(comp) ?? new Set()).add(l.recetteId));
  }
  for (const [comp, s] of parComposante) {
    if (s.size > etab.nbChoixMax && !depuisCuisine) erreur(`Au plus ${etab.nbChoixMax} plat(s) au choix pour « ${comp} ».`);
  }

  const statut: StatutCommande = existante && !["BROUILLON", "ENVOYEE"].includes(existante.statut)
    ? existante.statut : envoyer || existante?.statut === "ENVOYEE" ? "ENVOYEE" : "BROUILLON";
  const commande = await db.commande.upsert({
    where: { etablissementId_date_repas: { etablissementId, date, repas } },
    create: { etablissementId, date, repas, statut, envoyeeLe: envoyer ? new Date() : null },
    update: { statut, envoyeeLe: envoyer ? new Date() : undefined, modifApresLimite: verrouillee ? true : undefined },
  });
  await db.$transaction([
    db.ligneCommande.deleteMany({ where: { commandeId: commande.id } }),
    db.ligneCommande.createMany({ data: lignes.map((l) => ({ ...l, commandeId: commande.id, option: menu?.plats.find((p) => p.recetteId === l.recetteId)?.option ?? null })) }),
  ]);
  revalidatePath("/commandes");
  redirect(depuisCuisine ? `/commandes?date=${txt(f, "date")}` : `/client/${etablissementId}?ok=1`);
}

export async function changerStatut(f: FormData) {
  const u = await modifierDroit("production");
  const choix = clientsCoches(f);
  if (choix.length) await db.commande.updateMany({ where: { AND: [await filtreCommandesClients(u), { date: versDate(txt(f, "date")), OR: choix }] }, data: { statut: txt(f, "statut") as StatutCommande } });
  revalidatePath("/commandes");
  revalidatePath("/production");
}

// Lignes cochées dans la liste des commandes : sel = <etablissementId>_<repas>
const clientsCoches = (f: FormData) => liste(f, "sel").flatMap((v) => {
  const m = v.match(/^(\d+)_(MIDI|SOIR)$/);
  return m ? [{ etablissementId: Number(m[1]), repas: m[2] as Repas }] : [];
});

// ---------- Prévisionnel des commandes clients ----------
async function demandePrevisionnel(f: FormData) {
  const u = await modifierDroit("production");
  const dateISO = txt(f, "date");
  const retour = (cle: "ok" | "erreur", m: string): never => redirect(`/commandes?date=${dateISO}&${cle}=${encodeURIComponent(m)}`);
  if (!estDateISO(dateISO)) redirect("/commandes");
  const selection = txt(f, "qui") === "selection" ? clientsCoches(f) : null;
  if (selection && !selection.length) retour("erreur", "Cochez au moins un client dans la liste, ou choisissez « Tous les clients ».");
  const filtre = ((await filtreCommandesClients(u)).etablissement as Prisma.EtablissementWhereInput | undefined) ?? {};
  return { retour, filtre, selection, jours: joursAPrevoir(versDate(dateISO), txt(f, "cible") === "semaine" ? "semaine" : "jour") };
}

export async function genererPrevisionnel(f: FormData) {
  const { retour, filtre, selection, jours } = await demandePrevisionnel(f);
  const base = txt(f, "base") === "semaine" ? "semaine" : "jour";
  const ref = txt(f, base === "semaine" ? "refSemaine" : "refJour");
  if (!estDateISO(ref)) retour("erreur", "Choisissez le jour ou la semaine de référence.");
  const couples = associerReferences(jours, base, versDate(ref));
  if (!couples.length) retour("erreur", "La référence doit être antérieure à la période à prévoir.");
  const r = await enregistrerPrevisions(filtre, couples, selection);
  revalidatePath("/commandes");
  const sans = r.sansReference ? ` ${r.sansReference} service(s) sans commande à la date de référence : leur prévisionnel n'a pas été modifié.` : "";
  if (!r.crees) retour("erreur", `Aucun prévisionnel généré.${sans || " Aucun client servi sur cette période."}`);
  retour("ok", `Prévisionnel généré : ${r.crees} service(s), ${r.repas.toLocaleString("fr-FR")} repas.${sans}`);
}

export async function supprimerPrevisionnel(f: FormData) {
  const { retour, filtre, selection, jours } = await demandePrevisionnel(f);
  const r = await db.prevision.deleteMany({ where: { date: { in: jours }, etablissement: filtre, ...(selection ? { OR: selection } : {}) } });
  revalidatePath("/commandes");
  retour("ok", `Prévisionnel supprimé pour ${r.count} service(s). Les commandes réelles ne changent pas.`);
}

// Changement de statut d'une seule commande (sélecteur rapide de la liste)
export async function changerStatutCommande(id: number, statut: string) {
  const u = await modifierDroit("production");
  if (!Object.keys(LIBELLE_STATUT).includes(statut)) return { ok: false };
  if (!(await db.commande.findFirst({ where: { id, ...(await filtreCommandesClients(u)) }, select: { id: true } }))) return { ok: false };
  await db.commande.update({ where: { id }, data: { statut: statut as StatutCommande } });
  revalidatePath("/commandes");
  revalidatePath("/production");
  revalidatePath("/");
  return { ok: true };
}

// ---------- Plans de production enregistrés ----------
/**
 * Fige une production (un ou plusieurs jours, midi, soir ou les deux) avec sa feuille : conditionnements, poids, commandes.
 * Un seul repas : le plan détaillé (achats, allotissement, étiquettes) est gardé aussi. Rien n'a changé : pas de nouvelle version.
 */
async function figerProduction(f: FormData, du: string, au: string) {
  const u = await modifierDroit("production");
  const [{ instantaneProduction }, { comptesProduction, genererConditionnements }, { parametresCuisine }] = await Promise.all([import("./production"), import("./conditionnements"), import("./parametres")]);
  const date = versDate(du), fin = versDate(au), base = baseDe(txt(f, "base")), choixRepas = txt(f, "repas");
  const repas: Repas[] = choixRepas === "MIDI" || choixRepas === "SOIR" ? [choixRepas] : ["MIDI", "SOIR"];
  const unique = du === au && repas.length === 1;
  const [codes, visibles, cuisineId] = await Promise.all([codesClients(u), filtreCommandesClients(u), cuisineCourante(u)]);
  const choisis = f.getAll("clients").map(Number).filter(Boolean);
  const filtre: Prisma.CommandeWhereInput = choisis.length ? { AND: [visibles, { etablissementId: { in: choisis } }] } : visibles;
  const mode = txt(f, "mode");
  const auPoids = mode ? mode === "poids" : (await parametresCuisine(cuisineId))?.modeProduction === "POIDS";
  const jours = await genererConditionnements(date, fin, repas, filtre, base);
  if (!jours.length) return null;
  const clients = choisis.length ? [...new Set(jours.flatMap((j) => j.commandes.map((c) => c.client)))].sort() : [];
  const p = unique ? await instantaneProduction(date, repas[0], filtre, cuisineId, base) : { base, coutAchats: 0, ...(await comptesProduction(date, fin, repas, filtre, base)) };
  const donnees = { ...p, feuille: { du, au, auPoids, clients, jours } };
  const commentaire = txt(f, "commentaire") || null;
  const empreinte = createHash("sha256").update(JSON.stringify([donnees, commentaire])).digest("hex");
  const cles = { date, repas: unique || repas.length === 1 ? repas[0] : null };
  const derniere = await db.planProduction.findFirst({ where: { ...cles, au: du === au ? null : fin, codes: { equals: codes?.map((c) => c.id) ?? [] } }, orderBy: { version: "desc" }, select: { id: true, empreinte: true } });
  if (derniere?.empreinte === empreinte) return { id: derniere.id, deja: true };
  const der = await db.planProduction.aggregate({ where: cles, _max: { version: true } });
  const plan = await db.planProduction.create({
    data: {
      ...cles, au: du === au ? null : fin, version: (der._max.version ?? 0) + 1, commentaire, previsionnel: base === "previ", empreinte,
      totalRepas: p.totalRepas, coutAchats: p.coutAchats, donnees: donnees as unknown as object, auteurId: u.id, codes: codes?.map((c) => c.id) ?? [],
    },
  });
  revalidatePath("/production/historique");
  return { id: plan.id, deja: false };
}

// « Enregistrer ce plan » (Plan de production)
export async function enregistrerPlan(f: FormData) {
  const date = txt(f, "date");
  const r = estDateISO(date) ? await figerProduction(f, date, date) : null;
  redirect(r ? `/production/historique/${r.id}?enregistre=1` : "/production");
}

// « Générer la production » : enregistre la feuille dans les plans de production, puis l'affiche
export async function genererProduction(f: FormData) {
  const du = txt(f, "du"), fin = txt(f, "au");
  if (!estDateISO(du)) redirect("/conditionnement");
  const au = estDateISO(fin) && fin > du ? fin : du;
  const q = new URLSearchParams({ du, au, ...Object.fromEntries(["repas", "atelier", "mode", "par", "base"].map((k) => [k, txt(f, k)])), clients: f.getAll("clients").join(",") });
  const trop = versDate(au).getTime() - versDate(du).getTime() > 31 * 86400000;
  const r = trop ? null : await figerProduction(f, du, au);
  if (trop) q.set("erreur", "Générez la production sur un mois au plus.");
  else if (!r) q.set("erreur", "Rien à produire pour ces critères : aucune production n'a été enregistrée.");
  else { q.set("plan", String(r.id)); if (r.deja) q.set("deja", "1"); }
  redirect(`/conditionnement?${q}`);
}

// ---------- Paramètres de la cuisine ----------
export async function enregistrerParametres(f: FormData) {
  await exigerRole("ADMIN");
  const data = {
    nomCuisine: txt(f, "nomCuisine") || "Cuisine centrale", adresse: opt(f, "adresse"), telephone: opt(f, "telephone"),
    numeroAgrement: opt(f, "numeroAgrement"), gln: opt(f, "gln"), conservation: txt(f, "conservation") || "À conserver entre 0 et 3 °C",
    mentionEtiquette: opt(f, "mentionEtiquette"),
    latitude: coord(f, "latitude", 90), longitude: coord(f, "longitude", 180),
    dureeMaxTournee: Math.min(900, Math.max(60, Math.round(Number(txt(f, "dureeMaxHeures").replace(",", ".")) * 60) || 420)),
    portionsParConteneur: Math.min(500, Math.max(1, num(f, "portionsParConteneur", 50) || 50)),
    vitesseMoyenne: Math.min(110, Math.max(15, num(f, "vitesseMoyenne", 45) || 45)),
    routage: txt(f, "routage") === "OSRM" ? "OSRM" : "ESTIMATION",
    eviterPeages: f.get("eviterPeages") === "on",
    adressePublique: opt(f, "adressePublique"),
    joursLivraison: f.getAll("joursLivraison").map(Number).filter((j) => j >= 0 && j <= 6),
  };
  if (!data.joursLivraison.length) data.joursLivraison = [0, 1, 2, 3, 4, 5, 6];
  const avant = await db.parametres.findUnique({ where: { id: 1 } });
  const saisie = data.latitude !== null && data.longitude !== null && (data.latitude !== avant?.latitude || data.longitude !== avant?.longitude);
  if (data.adresse && !saisie && (avant?.adresse !== data.adresse || data.latitude === null)) {
    const g = await geocoder(data.adresse);
    if (g) { data.latitude = g.lat; data.longitude = g.lon; }
  }
  await db.parametres.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
  redirect("/admin/parametres?ok=1");
}

// Rattachement en masse des clients à un code de gestion (administrateur)
export async function rattacherClients(f: FormData) {
  await exigerRole("ADMIN");
  const siteId = num(f, "siteId") || null;
  const tousSansCode = f.get("mode") === "sansCode";
  const ids = liste(f, "ids").map(Number).filter(Boolean);
  if (siteId && !(await db.siteGestion.findUnique({ where: { id: siteId }, select: { id: true } }))) redirect("/admin/etablissements");
  const where = tousSansCode ? { siteId: null } : { id: { in: ids } };
  const n = tousSansCode || ids.length ? (await db.etablissement.updateMany({ where, data: { siteId } })).count : 0;
  revalidatePath("/admin/etablissements");
  redirect(`/admin/etablissements?rattaches=${n}`);
}

// ---------- Accès client d'un établissement ----------
export async function ajouterAccesEmail(f: FormData) {
  const u = await modifierDroit("clients");
  const etablissementId = num(f, "etablissementId");
  await exigerClient(u, etablissementId);
  const emails = txt(f, "emails").toLowerCase().split(/[\s,;]+/).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
  for (const email of emails) {
    await db.accesEtablissement.upsert({ where: { email_etablissementId: { email, etablissementId } }, create: { email, etablissementId }, update: {} });
  }
  redirect(`/admin/etablissements/${etablissementId}?acces=${emails.length}#acces`);
}
export async function retirerAccesEmail(f: FormData) {
  const u = await modifierDroit("clients");
  const etablissementId = num(f, "etablissementId");
  await exigerClient(u, etablissementId);
  const email = txt(f, "email");
  await db.accesEtablissement.deleteMany({ where: { email, etablissementId } });
  // Si l'adresse n'a plus aucun site, ses sessions ouvertes sont fermées
  const reste = await db.accesEtablissement.count({ where: { email } });
  if (!reste) await db.session.deleteMany({ where: { utilisateur: { email, role: "ETABLISSEMENT" } } });
  redirect(`/admin/etablissements/${etablissementId}#acces`);
}
export async function regenererLien(f: FormData) {
  const u = await modifierDroit("clients");
  const id = num(f, "etablissementId");
  await exigerClient(u, id);
  await db.etablissement.update({ where: { id }, data: { lienAcces: nouveauJeton() } });
  redirect(`/admin/etablissements/${id}?nouveauLien=1#acces`);
}
