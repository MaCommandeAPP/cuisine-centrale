"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { modifierDroit } from "./auth";
import { detecterColonnes, extraireLignes, ligneEntete, lireTableau, norm, type Correspondance } from "./import-mercuriale";

export type FichierLu = { erreur?: string; nom?: string; entetes?: string[]; lignes?: string[][]; correspondance?: Correspondance };

/** Étape 1 : lecture du fichier (Excel ou CSV) et reconnaissance des colonnes */
export async function lireMercuriale(_: FichierLu, f: FormData): Promise<FichierLu> {
  await modifierDroit("referentiels");
  const fichier = f.get("fichier");
  if (!(fichier instanceof File) || fichier.size === 0) return { erreur: "Choisissez un fichier Excel (.xlsx) ou CSV." };
  if (fichier.size > 4_000_000) return { erreur: "Fichier trop lourd (4 Mo maximum)." };
  try {
    const tableau = await lireTableau(fichier.name, await fichier.arrayBuffer());
    if (tableau.length < 2) return { erreur: "Le fichier ne contient pas de lignes de produits." };
    const h = ligneEntete(tableau);
    const entetes = tableau[h].map((e, i) => e || `Colonne ${i + 1}`);
    const lignes = tableau.slice(h + 1).slice(0, 5000);
    return { nom: fichier.name, entetes, lignes, correspondance: detecterColonnes(entetes) };
  } catch (e) {
    return { erreur: e instanceof Error && e.message.includes(".xls") ? e.message : "Fichier illisible : enregistrez-le au format Excel (.xlsx) ou CSV." };
  }
}

export type LigneResultat = {
  n: number; nom: string; reference?: string; fournisseur?: string; conditionnement?: string;
  statut: "MAJ" | "IDENTIQUE" | "NOUVEAU" | "IGNOREE"; motif?: string; produitId?: number; ancien?: number; prix?: number | null;
};
export type ResultatImport = { erreur?: string; lignes: LigneResultat[]; applique?: boolean; resume?: Record<LigneResultat["statut"], number> };

/** Étape 2 : aperçu (sans rien modifier) puis application de l'import au catalogue produits */
export async function importerMercuriale(p: {
  lignes: string[][]; correspondance: Correspondance; fournisseurId: number | null;
  creerProduits: boolean; creerFournisseurs: boolean; appliquer: boolean;
}): Promise<ResultatImport> {
  await modifierDroit("referentiels");
  if (p.correspondance.prix === undefined && p.correspondance.prixUnitaire === undefined) return { erreur: "Indiquez la colonne du prix.", lignes: [] };
  if (p.correspondance.nom === undefined && p.correspondance.reference === undefined && p.correspondance.ean === undefined) return { erreur: "Indiquez la colonne de la désignation, de la référence ou de l'EAN.", lignes: [] };
  const lignes = extraireLignes(p.lignes, 0, p.correspondance);
  const [produits, fournisseurs] = await Promise.all([db.produit.findMany(), db.fournisseur.findMany()]);
  const fParNom = new Map(fournisseurs.map((f) => [norm(f.nom), f]));
  const nouveauxFournisseurs = new Map<string, string>(); // nom normalisé -> nom
  const res: LigneResultat[] = [];
  const vus = new Set<number>();
  for (const l of lignes) {
    const r: LigneResultat = { n: l.n + 1, nom: l.nom, reference: l.reference, conditionnement: l.conditionnement, statut: "IGNOREE", prix: l.prix };
    res.push(r);
    // Fournisseur : colonne du fichier, sinon celui choisi pour tout le fichier
    let fournisseurId = p.fournisseurId;
    if (l.fournisseur) {
      const f = fParNom.get(norm(l.fournisseur));
      r.fournisseur = f?.nom ?? l.fournisseur;
      if (f) fournisseurId = f.id;
      else if (p.creerFournisseurs) fournisseurId = null;
      else { r.motif = "fournisseur inconnu"; continue; }
    } else r.fournisseur = fournisseurs.find((f) => f.id === fournisseurId)?.nom;
    if (l.prix === null || l.prix === undefined || l.prix < 0) { r.motif = "prix absent"; continue; }
    if (!l.nom && !l.reference && !l.ean) { r.motif = "ligne sans désignation"; continue; }
    // Rapprochement : référence chez ce fournisseur, puis EAN, puis désignation
    const pr = (l.reference && produits.find((x) => x.reference && norm(x.reference) === norm(l.reference!) && (!fournisseurId || x.fournisseurId === fournisseurId)))
      || (l.ean && produits.find((x) => x.ean === l.ean))
      || (l.nom && produits.find((x) => norm(x.nom) === norm(l.nom)));
    if (pr) {
      if (vus.has(pr.id)) { r.motif = "produit déjà présent plus haut dans le fichier"; continue; }
      vus.add(pr.id);
      r.produitId = pr.id; r.nom = pr.nom; r.ancien = pr.prixCond;
      r.statut = Math.abs(pr.prixCond - l.prix) < 0.005 ? "IDENTIQUE" : "MAJ";
    } else if (!l.nom) { r.motif = "produit introuvable (sans désignation pour le créer)"; }
    else if (!p.creerProduits) { r.motif = "produit absent du catalogue"; }
    else r.statut = "NOUVEAU";
    // Fournisseur inconnu créé seulement pour une ligne réellement importée
    if (r.statut !== "IGNOREE" && l.fournisseur && !fParNom.has(norm(l.fournisseur))) nouveauxFournisseurs.set(norm(l.fournisseur), l.fournisseur);
  }
  const resume = { MAJ: 0, IDENTIQUE: 0, NOUVEAU: 0, IGNOREE: 0 };
  res.forEach((r) => resume[r.statut]++);
  if (!p.appliquer) return { lignes: res, resume };

  // Application
  for (const [cle, nom] of nouveauxFournisseurs) {
    const f = await db.fournisseur.upsert({ where: { nom }, create: { nom }, update: {} });
    fParNom.set(cle, f);
  }
  for (const [i, l] of lignes.entries()) {
    const r = res[i];
    if (r.statut === "IGNOREE" || r.statut === "IDENTIQUE" && !l.reference && !l.ean) continue;
    const fournisseurId = l.fournisseur ? fParNom.get(norm(l.fournisseur))?.id ?? p.fournisseurId : p.fournisseurId;
    const commun = {
      ...(l.reference ? { reference: l.reference } : {}), ...(l.ean ? { ean: l.ean } : {}), ...(l.famille ? { famille: l.famille } : {}),
      ...(l.origine ? { origine: l.origine } : {}), ...(l.tva !== null && l.tva !== undefined ? { tauxTva: l.tva } : {}),
    };
    if (r.statut === "NOUVEAU") {
      if (await db.produit.findUnique({ where: { nom: l.nom } })) continue;
      const pr = await db.produit.create({ data: {
        nom: l.nom, fournisseurId, prixCond: l.prix!, conditionnement: l.conditionnement ?? null,
        uniteBase: l.quantite?.uniteBase ?? "g", qteParCond: l.quantite?.qte ?? 1000, ...commun,
      } });
      await db.prixProduit.create({ data: { produitId: pr.id, prixCond: pr.prixCond, source: "IMPORT" } });
      r.produitId = pr.id;
    } else {
      const avant = produits.find((x) => x.id === r.produitId)!;
      // Conditionnement mis à jour seulement s'il reste dans la même unité (les grammages des recettes en dépendent)
      const cond = l.quantite && l.quantite.uniteBase === avant.uniteBase ? { qteParCond: l.quantite.qte, ...(l.conditionnement ? { conditionnement: l.conditionnement } : {}) } : {};
      await db.produit.update({ where: { id: avant.id }, data: { prixCond: l.prix!, ...commun, ...cond, ...(avant.fournisseurId ? {} : { fournisseurId }) } });
      if (r.statut === "MAJ") await db.prixProduit.create({ data: { produitId: avant.id, prixCond: l.prix!, source: "IMPORT" } });
    }
  }
  revalidatePath("/commandes-fournisseurs/mercuriale");
  revalidatePath("/admin/produits");
  return { lignes: res, resume, applique: true };
}
