"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { exigerRole, modifierDroit } from "./auth";
import { genererFicheIA, ErreurIA, type FicheIA } from "./ia-recettes";
import { REGIMES, TEXTURES, COMPOSANTES, UNITES } from "./constantes";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string, def = 0) => { const v = parseFloat(txt(f, k).replace(",", ".")); return Number.isFinite(v) ? v : def; };
const id = (f: FormData, k: string) => { const v = Number(txt(f, k)); return Number.isInteger(v) && v > 0 ? v : null; };

function retourErreur(message: string, f: FormData) {
  const q = new URLSearchParams({ erreur: message });
  for (const k of ["intitule", "precisions", "parentId", "cibleId"]) if (txt(f, k)) q.set(k, txt(f, k));
  redirect(`/admin/recettes/ia?${q}`);
}

async function produire(intitule: string, precisions: string | null, parentId: number | null) {
  const parent = parentId ? await db.recette.findUnique({ where: { id: parentId }, select: { nom: true } }) : null;
  return genererFicheIA(intitule, precisions, parent?.nom ?? null);
}

/** Demande une fiche à l'IA et la garde en brouillon pour relecture. */
export async function genererFiche(f: FormData) {
  await modifierDroit("referentiels");
  const intitule = txt(f, "intitule");
  if (!intitule) retourErreur("Indiquez l'intitulé de la fiche.", f);
  const precisions = txt(f, "precisions") || null;
  const parentId = id(f, "parentId"), cibleId = id(f, "cibleId");
  let brouillonId = 0;
  try {
    const { fiche, coutUsd } = await produire(intitule, precisions, parentId);
    const b = await db.brouillonRecetteIA.create({ data: { intitule, precisions, parentId, cibleId, donnees: fiche as unknown as Prisma.InputJsonValue, coutUsd } });
    brouillonId = b.id;
  } catch (e) {
    console.error("[IA recettes]", e);
    retourErreur(e instanceof ErreurIA ? e.message : "La génération a échoué. Réessayez.", f);
  }
  redirect(`/admin/recettes/ia/${brouillonId}`);
}

export async function regenererFiche(f: FormData) {
  await modifierDroit("referentiels");
  const b = await db.brouillonRecetteIA.findUnique({ where: { id: id(f, "brouillonId") ?? 0 } });
  if (!b) redirect("/admin/recettes/ia");
  const precisions = txt(f, "precisions") || b.precisions;
  try {
    const { fiche, coutUsd } = await produire(b.intitule, precisions, b.parentId);
    await db.brouillonRecetteIA.update({ where: { id: b.id }, data: { precisions, donnees: fiche as unknown as Prisma.InputJsonValue, coutUsd: { increment: coutUsd } } });
  } catch (e) {
    console.error("[IA recettes]", e);
    redirect(`/admin/recettes/ia/${b.id}?erreur=${encodeURIComponent(e instanceof ErreurIA ? e.message : "La génération a échoué. Réessayez.")}`);
  }
  redirect(`/admin/recettes/ia/${b.id}`);
}

export async function abandonnerFiche(f: FormData) {
  await modifierDroit("referentiels");
  await db.brouillonRecetteIA.deleteMany({ where: { id: id(f, "brouillonId") ?? 0 } });
  redirect("/admin/recettes");
}

/** Enregistre la fiche relue (et éventuellement corrigée) : produits manquants, ingrédients, grammages, fiches associées. */
export async function enregistrerFicheIA(f: FormData) {
  await modifierDroit("referentiels");
  const b = await db.brouillonRecetteIA.findUnique({ where: { id: id(f, "brouillonId") ?? 0 } });
  if (!b) redirect("/admin/recettes");
  const fiche = b.donnees as unknown as FicheIA;
  const convives = await db.typeConvive.findMany({ where: { actif: true } });
  const nom = txt(f, "nom") || fiche.nom || b.intitule;
  const composante = COMPOSANTES.includes(txt(f, "composante")) ? txt(f, "composante") : "Plat";
  const regimes = f.getAll("regimes").map(String).filter((x) => REGIMES.includes(x));
  const textures = f.getAll("textures").map(String).filter((x) => TEXTURES.includes(x));
  const etapes = txt(f, "etapes") || null;
  const cuisson = txt(f, "cuisson") || null;

  // Ingrédients retenus
  type Ligne = { produitId: number | null; nouveau: { nom: string; unite: string; famille: string | null; allergenes: string[] } | null; tauxPerte: number; grammages: Map<number, number> };
  const lignes: Ligne[] = [];
  const n = Number(txt(f, "nbIngredients")) || 0;
  for (let k = 0; k < n; k++) {
    if (f.get(`garder_${k}`) !== "on") continue;
    const choix = txt(f, `produit_${k}`);
    const ia = fiche.ingredients[k];
    const grammages = new Map<number, number>();
    for (const c of convives) {
      const v = num(f, `g_${k}_${c.id}`, NaN);
      if (Number.isFinite(v) && v > 0) grammages.set(c.id, v);
    }
    const produitId = choix.startsWith("p:") ? Number(choix.slice(2)) : null;
    const nomNouveau = txt(f, `nomNouveau_${k}`) || ia?.nom;
    if (!produitId && !nomNouveau) continue;
    lignes.push({
      produitId,
      nouveau: produitId ? null : { nom: nomNouveau!, unite: UNITES.includes(txt(f, `unite_${k}`)) ? txt(f, `unite_${k}`) : ia?.unite ?? "g", famille: ia?.famille || null, allergenes: ia?.allergenes ?? [] },
      tauxPerte: Math.max(0, num(f, `perte_${k}`)),
      grammages,
    });
  }

  // Fiches associées
  const liens: number[] = [];
  const suggestions: { nom: string; composante: string; raison: string }[] = [];
  const m = Number(txt(f, "nbAssociees")) || 0;
  for (let k = 0; k < m; k++) {
    const choix = txt(f, `asso_${k}`);
    const proposee = fiche.recettesAssociees[k];
    if (choix.startsWith("r:")) liens.push(Number(choix.slice(2)));
    else if (choix === "creer" && proposee) suggestions.push({ nom: proposee.nom, composante: proposee.composante, raison: proposee.raison });
  }

  const recetteId = await db.$transaction(async (tx) => {
    // Produits : réutilise un produit du même nom, sinon le crée (prix à compléter dans le catalogue)
    const produitIds: number[] = [];
    for (const l of lignes) {
      if (l.produitId) { produitIds.push(l.produitId); continue; }
      const existant = await tx.produit.findFirst({ where: { nom: { equals: l.nouveau!.nom, mode: "insensitive" } } });
      const p = existant ?? await tx.produit.create({ data: { nom: l.nouveau!.nom, uniteBase: l.nouveau!.unite, famille: l.nouveau!.famille, allergenes: l.nouveau!.allergenes, qteParCond: 1000, prixCond: 0 } });
      produitIds.push(p.id);
    }
    const donnees = {
      nom, composante, tauxPerte: Math.max(0, num(f, "tauxPerte")), dlcJours: Math.max(1, Math.round(num(f, "dlcJours", 3))),
      regimes, textures: textures.length ? textures : ["Normale"], etapes, cuisson, generePar: fiche.remarques?.startsWith("Fiche modèle") ? "BIBLIOTHEQUE" : "IA",
      suggestions: suggestions.length ? suggestions : Prisma.DbNull,
    };
    let rid: number;
    if (b.cibleId && await tx.recette.findUnique({ where: { id: b.cibleId } })) {
      rid = b.cibleId;
      await tx.ingredientRecette.deleteMany({ where: { recetteId: rid } });
      await tx.recette.update({ where: { id: rid }, data: { ...donnees, version: { increment: 1 } } });
    } else {
      rid = (await tx.recette.create({ data: donnees })).id;
    }
    // Un même produit cité deux fois : on additionne
    const parProduit = new Map<number, { tauxPerte: number; grammages: Map<number, number> }>();
    lignes.forEach((l, i) => {
      const pid = produitIds[i];
      const cumul = parProduit.get(pid);
      if (!cumul) { parProduit.set(pid, { tauxPerte: l.tauxPerte, grammages: new Map(l.grammages) }); return; }
      for (const [c, q] of l.grammages) cumul.grammages.set(c, (cumul.grammages.get(c) ?? 0) + q);
    });
    for (const [produitId, v] of parProduit) {
      await tx.ingredientRecette.create({
        data: {
          recetteId: rid, produitId, tauxPerte: v.tauxPerte,
          grammages: { create: [...v.grammages].map(([typeConviveId, quantite]) => ({ typeConviveId, quantite })) },
        },
      });
    }
    for (const enfantId of liens) {
      if (enfantId !== rid) await tx.recetteLiee.upsert({ where: { parentId_enfantId: { parentId: rid, enfantId } }, create: { parentId: rid, enfantId }, update: {} });
    }
    // Fiche créée depuis une autre fiche : on l'y associe et on retire la suggestion correspondante
    if (b.parentId && b.parentId !== rid) {
      const parent = await tx.recette.findUnique({ where: { id: b.parentId } });
      if (parent) {
        await tx.recetteLiee.upsert({ where: { parentId_enfantId: { parentId: parent.id, enfantId: rid } }, create: { parentId: parent.id, enfantId: rid }, update: {} });
        const reste = ((parent.suggestions as { nom: string }[] | null) ?? []).filter((s) => s.nom.toLowerCase() !== b.intitule.toLowerCase());
        await tx.recette.update({ where: { id: parent.id }, data: { suggestions: reste.length ? reste : Prisma.DbNull } });
      }
    }
    await tx.brouillonRecetteIA.delete({ where: { id: b.id } });
    return rid;
  });
  revalidatePath("/admin/recettes");
  redirect(`/admin/recettes/${b.parentId ?? recetteId}?ia=${recetteId}`);
}

// ---------- Fiches associées (saisie manuelle) ----------
export async function lierRecette(f: FormData) {
  await modifierDroit("referentiels");
  const parentId = id(f, "parentId"), enfantId = id(f, "enfantId");
  if (parentId && enfantId && parentId !== enfantId) {
    await db.recetteLiee.upsert({ where: { parentId_enfantId: { parentId, enfantId } }, create: { parentId, enfantId }, update: {} });
  }
  revalidatePath(`/admin/recettes/${parentId}`);
}
export async function delierRecette(f: FormData) {
  await modifierDroit("referentiels");
  const parentId = id(f, "parentId");
  await db.recetteLiee.deleteMany({ where: { parentId: parentId ?? 0, enfantId: id(f, "enfantId") ?? 0 } });
  revalidatePath(`/admin/recettes/${parentId}`);
}
export async function oublierSuggestion(f: FormData) {
  await modifierDroit("referentiels");
  const r = await db.recette.findUnique({ where: { id: id(f, "recetteId") ?? 0 } });
  if (!r) return;
  const reste = ((r.suggestions as { nom: string }[] | null) ?? []).filter((s) => s.nom !== txt(f, "nom"));
  await db.recette.update({ where: { id: r.id }, data: { suggestions: reste.length ? reste : Prisma.DbNull } });
  revalidatePath(`/admin/recettes/${r.id}`);
}
