"use server";
// Bibliothèque : import des fiches modèles, grossistes nationaux, fiche depuis un modèle (sans clé d'IA)

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { modifierDroit } from "./auth";
import { importerBibliotheque, installerFournisseurs, brouillonDepuisModele } from "./bibliotheque";
import { bibliothequeFiches } from "./bibliotheque-recettes";

export async function importerFichesModeles() {
  await modifierDroit("referentiels");
  const r = await importerBibliotheque();
  revalidatePath("/admin/recettes");
  redirect(`/admin/recettes?bibliotheque=${r.fiches}&produits=${r.produits}`);
}

export async function ajouterGrossistes() {
  await modifierDroit("referentiels");
  const r = await installerFournisseurs();
  revalidatePath("/admin/fournisseurs");
  redirect(`/admin/fournisseurs?grossistes=${r.fournisseurs}&produits=${r.produits}&rattaches=${r.rattaches}`);
}

/** Assistant sans clé : la fiche modèle choisie devient un brouillon, relu sur la même page que l'IA. */
export async function ficheDepuisModele(f: FormData) {
  await modifierDroit("referentiels");
  const nom = String(f.get("modele") ?? "");
  const modele = bibliothequeFiches().find((x) => x.nom === nom);
  if (!modele) redirect("/admin/recettes/ia?erreur=" + encodeURIComponent("Fiche modèle introuvable."));
  const parentId = Number(f.get("parentId")) || null, cibleId = Number(f.get("cibleId")) || null;
  const fiche = await brouillonDepuisModele(modele);
  const b = await db.brouillonRecetteIA.create({ data: { intitule: modele.nom, precisions: null, parentId, cibleId, donnees: fiche as unknown as Prisma.InputJsonValue, coutUsd: 0 } });
  redirect(`/admin/recettes/ia/${b.id}`);
}
