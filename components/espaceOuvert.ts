"use client";

import { useSyncExternalStore } from "react";
import type { EspaceApps } from "@/lib/apps";

// Espace affiché (ses apps et sa page d'accueil), partagé entre le menu de gauche et la barre du haut,
// qui sont rendus à deux endroits différents de la page.
let ouvert: EspaceApps | null = null;
const abonnes = new Set<() => void>();
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };

/** Publie l'espace affiché ; renvoie la fonction qui le retire quand le menu disparaît. */
export function publierEspace(e: EspaceApps) {
  ouvert = e;
  abonnes.forEach((f) => f());
  return () => { if (ouvert === e) { ouvert = null; abonnes.forEach((f) => f()); } };
}

export const useEspaceOuvert = () => useSyncExternalStore(abonner, () => ouvert, () => null);
