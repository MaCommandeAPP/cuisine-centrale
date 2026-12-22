"use server";
import { opStock } from "./stock";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma, type Repas } from "@prisma/client";
import { refuserLecture } from "./auth";
import { db } from "./db";
import { versDate, ajouterJours, aujourdhuiISO } from "./dates";
import {
  exigerEspaceHaccp, parametresHaccp, conformeReleve, evaluerCuisson, dureeEntre, ouvrirNonConformite,
  besoinsParRecette, TYPES_EQUIPEMENT, ETAPES_CUISSON,
} from "./haccp";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;
const nb = (f: FormData, k: string) => { const s = txt(f, k).replace(",", "."); if (!s) return null; const v = Number(s); return Number.isFinite(v) ? v : null; };
const ent = (f: FormData, k: string) => { const v = Number(txt(f, k)); return Number.isInteger(v) && v > 0 ? v : null; };
const dateOu = (f: FormData, k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(txt(f, k)) ? txt(f, k) : aujourdhuiISO());
const hhmm = (f: FormData, k: string) => (/^([01]?\d|2[0-3]):[0-5]\d$/.test(txt(f, k)) ? txt(f, k) : null);
const repasDe = (f: FormData): Repas => (txt(f, "repas") === "SOIR" ? "SOIR" : "MIDI");

async function contexte(f: FormData) {
  const c = await exigerEspaceHaccp(txt(f, "espace"));
  if (c.u.lecture.includes("haccp")) refuserLecture();
  return c;
}
function retour(f: FormData, page: string, extra = "") {
  const base = `/haccp/${txt(f, "espace")}${page}`;
  revalidatePath(`/haccp/${txt(f, "espace")}`, "layout");
  const r = txt(f, "retour");
  redirect(r.startsWith(base) ? r + (extra ? (r.includes("?") ? "&" : "?") + extra : "") : base + (extra ? `?${extra}` : ""));
}

// ---------- Températures des enceintes ----------
export async function enregistrerReleve(f: FormData) {
  const ctx = await contexte(f);
  const e = await db.haccpEquipement.findFirst({ where: { id: ent(f, "equipementId") ?? 0, espace: ctx.espace } });
  const v = nb(f, "valeur");
  if (!e || v === null) retour(f, "/temperatures", "erreur=Temp%C3%A9rature%20invalide");
  const conforme = conformeReleve(v!, e!);
  const action = opt(f, "action");
  await db.haccpReleve.create({ data: { equipementId: e!.id, valeur: v!, conforme, action, auteur: ctx.auteur } });
  if (!conforme) await ouvrirNonConformite(ctx.espace, "TEMPERATURE", `${e!.nom} : ${v} °C (attendu ${e!.tMin ?? "—"} à ${e!.tMax ?? "—"} °C)`, action, ctx.auteur, `equipement:${e!.id}`);
  retour(f, "/temperatures", conforme ? "ok=1" : "nc=1");
}

// ---------- Réception des marchandises (crée les lots) ----------
export async function enregistrerReception(f: FormData) {
  const ctx = await contexte(f);
  const p = await parametresHaccp(ctx.espace);
  const fournisseurId = ent(f, "fournisseurId");
  const fournisseur = fournisseurId ? (await db.fournisseur.findUnique({ where: { id: fournisseurId } }))?.nom ?? "" : txt(f, "fournisseurLibre");
  if (!fournisseur) retour(f, "/receptions", "erreur=Indiquez%20le%20fournisseur");
  const points: Record<string, boolean> = {};
  for (const pt of p.pointsReception) points[pt] = f.getAll("points").map(String).includes(pt);
  const tCamion = nb(f, "tCamion");
  const aujourd = versDate(aujourdhuiISO());
  const lots: Prisma.HaccpLotCreateWithoutReceptionInput[] = [];
  const motifsLots: string[] = [];
  const nbLignes = Number(txt(f, "nbLignes")) || 0;
  const produits = await db.produit.findMany({ where: { id: { in: Array.from({ length: nbLignes }, (_, k) => ent(f, `produit_${k}`) ?? 0) } } });
  for (let k = 0; k < nbLignes; k++) {
    const produitId = ent(f, `produit_${k}`);
    const produitNom = produitId ? produits.find((x) => x.id === produitId)?.nom ?? "" : txt(f, `produitLibre_${k}`);
    const quantite = nb(f, `quantite_${k}`);
    if (!produitNom || !quantite) continue;
    const numeroLot = txt(f, `lot_${k}`) || "sans n° de lot";
    const dlc = /^\d{4}-\d{2}-\d{2}$/.test(txt(f, `dlc_${k}`)) ? versDate(txt(f, `dlc_${k}`)) : null;
    const t = nb(f, `temperature_${k}`);
    const surgele = f.get(`surgele_${k}`) === "on";
    const motifs: string[] = [];
    if (t !== null && !surgele && t > p.tReceptionFrais) motifs.push(`${t} °C > ${p.tReceptionFrais} °C`);
    if (t !== null && surgele && t > p.tReceptionSurgele) motifs.push(`${t} °C > ${p.tReceptionSurgele} °C (surgelé)`);
    if (dlc && dlc < aujourd) motifs.push("DLC dépassée");
    if (f.get(`refuse_${k}`) === "on") motifs.push("refusé à réception");
    if (numeroLot === "sans n° de lot") motifs.push("numéro de lot absent");
    const conforme = motifs.length === 0;
    if (!conforme) motifsLots.push(`${produitNom} (lot ${numeroLot}) : ${motifs.join(", ")}`);
    lots.push({
      espace: ctx.espace, produitNom, numeroLot, dlc, quantite, restant: f.get(`refuse_${k}`) === "on" ? 0 : quantite,
      unite: produitId ? produits.find((x) => x.id === produitId)!.uniteBase : txt(f, `unite_${k}`) || "g",
      temperature: t, conforme, motif: motifs.join(", ") || null, origine: opt(f, `origine_${k}`),
      ...(produitId ? { produit: { connect: { id: produitId } } } : {}),
    });
  }
  if (!lots.length) retour(f, "/receptions", "erreur=Ajoutez%20au%20moins%20un%20produit%20re%C3%A7u");
  const pointsKo = Object.entries(points).filter(([, v]) => !v).map(([k]) => k);
  const camionKo = tCamion !== null && tCamion > p.tReceptionFrais;
  const conforme = pointsKo.length === 0 && !camionKo && motifsLots.length === 0;
  const r = await db.haccpReception.create({
    data: { espace: ctx.espace, fournisseurId, fournisseur, bonLivraison: opt(f, "bonLivraison"), tCamion, points, conforme, commentaire: opt(f, "commentaire"), auteur: ctx.auteur, lots: { create: lots } },
    include: { lots: true },
  });
  // Cuisine centrale : les lots acceptés entrent en stock dans le catalogue produits
  // Les lots acceptés entrent en stock dans l'espace (cuisine centrale ou site)
  for (const l of r.lots) if (l.produitId && l.restant > 0) await opStock(ctx.espace, l.produitId, l.restant);
  if (!conforme) {
    const desc = [camionKo ? `camion à ${tCamion} °C` : null, ...pointsKo.map((x) => `non conforme : ${x}`), ...motifsLots].filter(Boolean).join(" ; ");
    await ouvrirNonConformite(ctx.espace, "RECEPTION", `Réception ${fournisseur}${r.bonLivraison ? ` (BL ${r.bonLivraison})` : ""} : ${desc}`, opt(f, "commentaire"), ctx.auteur, `reception:${r.id}`);
  }
  retour(f, "/receptions", conforme ? `ok=${r.id}` : `nc=${r.id}`);
}

// ---------- Cuissons, refroidissements, remises en température ----------
export async function enregistrerCuisson(f: FormData) {
  const ctx = await contexte(f);
  const p = await parametresHaccp(ctx.espace);
  const etape = ETAPES_CUISSON[txt(f, "etape")] ? txt(f, "etape") : "CUISSON";
  const recetteId = ent(f, "recetteId");
  const recetteNom = recetteId ? (await db.recette.findUnique({ where: { id: recetteId } }))?.nom ?? "" : txt(f, "recetteLibre");
  if (!recetteNom) retour(f, "/cuissons", "erreur=Choisissez%20la%20recette");
  const tDebut = nb(f, "tDebut"), tFin = nb(f, "tFin");
  const heureDebut = hhmm(f, "heureDebut"), heureFin = hhmm(f, "heureFin");
  const duree = dureeEntre(heureDebut, heureFin);
  const ev = evaluerCuisson(p, etape, tDebut, tFin, duree);
  const action = opt(f, "action");
  const c = await db.haccpCuisson.create({
    data: { espace: ctx.espace, date: versDate(dateOu(f, "date")), repas: txt(f, "repas") ? repasDe(f) : null, recetteId, recetteNom, etape, tDebut, heureDebut, tFin, heureFin, duree, conforme: ev.conforme, action, auteur: ctx.auteur },
  });
  if (!ev.conforme) await ouvrirNonConformite(ctx.espace, "CUISSON", `${ETAPES_CUISSON[etape]} de « ${recetteNom} » : ${ev.motifs.join(", ")}`, action, ctx.auteur, `cuisson:${c.id}`);
  retour(f, "/cuissons", ev.conforme ? "ok=1" : "nc=1");
}

// ---------- Plats témoins ----------
export async function prelevePlatTemoin(f: FormData) {
  const ctx = await contexte(f);
  const p = await parametresHaccp(ctx.espace);
  const date = versDate(dateOu(f, "date"));
  const recetteNom = txt(f, "recetteNom");
  if (!recetteNom) retour(f, "/plats-temoins");
  await db.haccpPlatTemoin.upsert({
    where: { espace_date_repas_recetteNom: { espace: ctx.espace, date, repas: repasDe(f), recetteNom } },
    create: { espace: ctx.espace, date, repas: repasDe(f), recetteNom, recetteId: ent(f, "recetteId"), preleveLe: new Date(), prelevePar: ctx.auteur, conserverJusquau: ajouterJours(date, p.joursPlatTemoin) },
    update: { preleveLe: new Date(), prelevePar: ctx.auteur },
  });
  retour(f, "/plats-temoins", "ok=1");
}
export async function detruirePlatTemoin(f: FormData) {
  const ctx = await contexte(f);
  await db.haccpPlatTemoin.updateMany({ where: { id: ent(f, "id") ?? 0, espace: ctx.espace }, data: { detruitLe: new Date() } });
  retour(f, "/plats-temoins");
}

// ---------- Nettoyage et désinfection ----------
export async function validerNettoyage(f: FormData) {
  const ctx = await contexte(f);
  const t = await db.haccpTache.findFirst({ where: { id: ent(f, "tacheId") ?? 0, espace: ctx.espace } });
  if (!t) retour(f, "/nettoyage");
  const date = versDate(dateOu(f, "date"));
  const fait = txt(f, "fait") !== "0";
  const commentaire = opt(f, "commentaire");
  await db.haccpNettoyage.upsert({
    where: { tacheId_date: { tacheId: t!.id, date } },
    create: { tacheId: t!.id, date, fait, auteur: ctx.auteur, commentaire },
    update: { fait, auteur: ctx.auteur, commentaire, le: new Date() },
  });
  if (!fait) await ouvrirNonConformite(ctx.espace, "NETTOYAGE", `Nettoyage non réalisé : ${t!.zone} › ${t!.element}`, commentaire, ctx.auteur, `tache:${t!.id}`);
  retour(f, "/nettoyage");
}

// ---------- Non-conformités ----------
export async function enregistrerNonConformite(f: FormData) {
  const ctx = await contexte(f);
  const description = txt(f, "description");
  if (!description) retour(f, "/non-conformites");
  await db.haccpNonConformite.create({ data: { espace: ctx.espace, categorie: txt(f, "categorie") || "AUTRE", description, action: opt(f, "action"), responsable: opt(f, "responsable") ?? ctx.auteur } });
  retour(f, "/non-conformites", "ok=1");
}
export async function cloturerNonConformite(f: FormData) {
  const ctx = await contexte(f);
  const nc = await db.haccpNonConformite.findFirst({ where: { id: ent(f, "id") ?? 0, espace: ctx.espace } });
  if (!nc) retour(f, "/non-conformites");
  const action = opt(f, "action") ?? nc!.action;
  if (!action) retour(f, "/non-conformites", "erreur=D%C3%A9crivez%20l%27action%20corrective%20avant%20de%20cl%C3%B4turer");
  await db.haccpNonConformite.update({ where: { id: nc!.id }, data: { action, statut: "TRAITEE", clotureeLe: new Date() } });
  retour(f, "/non-conformites");
}

// ---------- Contrôles périodiques (huiles, nuisibles, analyses, maintenance, formation…) ----------
export async function enregistrerControle(f: FormData) {
  const ctx = await contexte(f);
  const p = await parametresHaccp(ctx.espace);
  const type = txt(f, "type");
  if (!type) retour(f, "/controles");
  const valeur = nb(f, "valeur");
  let conforme = f.get("conforme") !== "non";
  if (/huile/i.test(type) && valeur !== null && valeur > p.tauxHuileMax) conforme = false;
  const prochain = /^\d{4}-\d{2}-\d{2}$/.test(txt(f, "prochain")) ? versDate(txt(f, "prochain")) : null;
  const c = await db.haccpControle.create({
    data: { espace: ctx.espace, date: versDate(dateOu(f, "date")), type, libelle: opt(f, "libelle"), valeur, resultat: opt(f, "resultat"), conforme, prestataire: opt(f, "prestataire"), prochain, auteur: ctx.auteur },
  });
  if (!conforme) await ouvrirNonConformite(ctx.espace, "CONTROLE", `${type}${c.libelle ? ` (${c.libelle})` : ""} non conforme${valeur !== null ? ` : ${valeur}` : ""}${c.resultat ? ` – ${c.resultat}` : ""}`, null, ctx.auteur, `controle:${c.id}`);
  retour(f, "/controles", conforme ? "ok=1" : "nc=1");
}

// ---------- Traçabilité : lots utilisés pour la production ----------
/**
 * Un seul stock : les lots de la cuisine centrale sont le détail du stock du catalogue produits.
 * Chaque sortie (ou retour) d'un lot vers la production met donc aussi à jour le stock du produit.
 */
function mouvementStock(lot: { espace: string; produitId: number | null }, delta: number) {
  return lot.produitId && delta ? [opStock(lot.espace, lot.produitId, delta)] : [];
}

/** Affecte automatiquement les lots en stock aux besoins de la production (DLC la plus courte d'abord). */
export async function affecterLotsAuto(f: FormData) {
  const ctx = await contexte(f);
  if (!ctx.cuisine) retour(f, "/tracabilite");
  const dateProd = versDate(dateOu(f, "date"));
  const repas = repasDe(f);
  const besoins = await besoinsParRecette(ajouterJours(dateProd, 1), repas, ctx.siteId);
  await libererUtilisations(ctx.espace, dateProd, repas, f.get("toutes") === "1" ? undefined : "auto");
  const manquants: string[] = [];
  for (const b of besoins) {
    let reste = b.quantite;
    const lots = await db.haccpLot.findMany({
      where: { espace: ctx.espace, produitId: b.produitId, restant: { gt: 0 }, conforme: true, OR: [{ dlc: null }, { dlc: { gte: dateProd } }] },
      orderBy: [{ dlc: { sort: "asc", nulls: "last" } }, { creeLe: "asc" }],
    });
    for (const l of lots) {
      if (reste <= 0) break;
      const q = Math.min(reste, l.restant);
      await db.$transaction([
        db.haccpUtilisation.create({ data: { lotId: l.id, date: dateProd, repas, recetteId: b.recetteId, recetteNom: b.recette, quantite: q } }),
        db.haccpLot.update({ where: { id: l.id }, data: { restant: { decrement: q } } }),
        ...mouvementStock(l, -q),
      ]);
      reste -= q;
    }
    if (reste > 0) manquants.push(b.produit);
  }
  retour(f, "/tracabilite", `affecte=1${manquants.length ? `&manquants=${encodeURIComponent([...new Set(manquants)].join(", "))}` : ""}`);
}
async function libererUtilisations(espace: string, date: Date, repas: Repas, _mode?: string) {
  const us = await db.haccpUtilisation.findMany({ where: { date, repas, lot: { espace } }, include: { lot: true } });
  for (const u of us) {
    await db.$transaction([
      db.haccpLot.update({ where: { id: u.lotId }, data: { restant: { increment: u.quantite } } }),
      ...mouvementStock(u.lot, u.quantite),
      db.haccpUtilisation.delete({ where: { id: u.id } }),
    ]);
  }
}
export async function ajouterUtilisation(f: FormData) {
  const ctx = await contexte(f);
  const lot = await db.haccpLot.findFirst({ where: { id: ent(f, "lotId") ?? 0, espace: ctx.espace } });
  const quantite = nb(f, "quantite");
  if (!lot || !quantite) retour(f, "/tracabilite", "erreur=Choisissez%20un%20lot%20et%20une%20quantit%C3%A9");
  const recetteId = ent(f, "recetteId");
  const recetteNom = recetteId ? (await db.recette.findUnique({ where: { id: recetteId } }))?.nom ?? "" : txt(f, "recetteLibre") || "Production";
  // On ne sort pas plus que ce qui reste dans le lot (la quantité enregistrée est celle réellement sortie)
  const q = Math.min(quantite!, lot!.restant);
  await db.$transaction([
    db.haccpUtilisation.create({ data: { lotId: lot!.id, date: versDate(dateOu(f, "date")), repas: repasDe(f), recetteId, recetteNom, quantite: q } }),
    db.haccpLot.update({ where: { id: lot!.id }, data: { restant: { decrement: q } } }),
    ...mouvementStock(lot!, -q),
  ]);
  retour(f, "/tracabilite");
}
export async function retirerUtilisation(f: FormData) {
  const ctx = await contexte(f);
  const u = await db.haccpUtilisation.findFirst({ where: { id: ent(f, "id") ?? 0, lot: { espace: ctx.espace } }, include: { lot: true } });
  if (u) await db.$transaction([
    db.haccpLot.update({ where: { id: u.lotId }, data: { restant: { increment: u.quantite } } }),
    ...mouvementStock(u.lot, u.quantite),
    db.haccpUtilisation.delete({ where: { id: u.id } }),
  ]);
  retour(f, "/tracabilite");
}
export async function ajusterLot(f: FormData) {
  const ctx = await contexte(f);
  const restant = nb(f, "restant");
  const lot = await db.haccpLot.findFirst({ where: { id: ent(f, "id") ?? 0, espace: ctx.espace } });
  if (lot && restant !== null) {
    const nouveau = Math.max(0, restant);
    // Ajustement d'un lot (perte, casse, inventaire) : le stock du produit suit
    await db.$transaction([db.haccpLot.update({ where: { id: lot.id }, data: { restant: nouveau } }), ...mouvementStock(lot, nouveau - lot.restant)]);
  }
  retour(f, "/receptions");
}

// ---------- Paramétrage ----------
export async function enregistrerParametresHaccp(f: FormData) {
  const ctx = await contexte(f);
  await parametresHaccp(ctx.espace);
  const lignes = (k: string) => txt(f, k).split("\n").map((x) => x.trim()).filter(Boolean);
  const n = (k: string, d: number) => nb(f, k) ?? d;
  const p = await db.haccpParametres.findUniqueOrThrow({ where: { espace: ctx.espace } });
  await db.haccpParametres.update({
    where: { espace: ctx.espace },
    data: {
      tCuissonMin: n("tCuissonMin", p.tCuissonMin), tRefroidDebut: n("tRefroidDebut", p.tRefroidDebut), tRefroidFin: n("tRefroidFin", p.tRefroidFin),
      dureeRefroidMax: Math.round(n("dureeRefroidMax", p.dureeRefroidMax)), tRemiseMin: n("tRemiseMin", p.tRemiseMin), dureeRemiseMax: Math.round(n("dureeRemiseMax", p.dureeRemiseMax)),
      tMaintienChaudMin: n("tMaintienChaudMin", p.tMaintienChaudMin), tReceptionFrais: n("tReceptionFrais", p.tReceptionFrais), tReceptionSurgele: n("tReceptionSurgele", p.tReceptionSurgele),
      tLivraisonMax: n("tLivraisonMax", p.tLivraisonMax), joursPlatTemoin: Math.round(n("joursPlatTemoin", p.joursPlatTemoin)), alerteDlcJours: Math.round(n("alerteDlcJours", p.alerteDlcJours)),
      tauxHuileMax: n("tauxHuileMax", p.tauxHuileMax),
      pointsReception: lignes("pointsReception").length ? lignes("pointsReception") : p.pointsReception,
      typesControles: lignes("typesControles").length ? lignes("typesControles") : p.typesControles,
      zonesNettoyage: lignes("zonesNettoyage").length ? lignes("zonesNettoyage") : p.zonesNettoyage,
    },
  });
  retour(f, "/parametres", "ok=1");
}
export async function enregistrerEquipement(f: FormData) {
  const ctx = await contexte(f);
  const id = ent(f, "id");
  const type = TYPES_EQUIPEMENT[txt(f, "type")] ? txt(f, "type") : "AUTRE";
  const data = { nom: txt(f, "nom"), type, tMin: nb(f, "tMin"), tMax: nb(f, "tMax"), relevesParJour: Math.max(0, Math.round(nb(f, "relevesParJour") ?? 2)), actif: id ? f.get("actif") === "on" : true };
  if (!data.nom) retour(f, "/parametres");
  if (!id && data.tMin === null && data.tMax === null) { data.tMin = TYPES_EQUIPEMENT[type].tMin; data.tMax = TYPES_EQUIPEMENT[type].tMax; }
  if (id) await db.haccpEquipement.updateMany({ where: { id, espace: ctx.espace }, data });
  else await db.haccpEquipement.create({ data: { ...data, espace: ctx.espace, ordre: await db.haccpEquipement.count({ where: { espace: ctx.espace } }) } });
  retour(f, "/parametres", "ok=1#equipements");
}
export async function enregistrerTache(f: FormData) {
  const ctx = await contexte(f);
  const id = ent(f, "id");
  const data = { zone: txt(f, "zone") || "Autre", element: txt(f, "element"), frequence: txt(f, "frequence") || "QUOTIDIENNE", produit: opt(f, "produit"), methode: opt(f, "methode"), actif: id ? f.get("actif") === "on" : true };
  if (!data.element) retour(f, "/parametres");
  if (id) await db.haccpTache.updateMany({ where: { id, espace: ctx.espace }, data });
  else await db.haccpTache.create({ data: { ...data, espace: ctx.espace, ordre: await db.haccpTache.count({ where: { espace: ctx.espace } }) } });
  retour(f, "/parametres", "ok=1#nettoyage");
}
