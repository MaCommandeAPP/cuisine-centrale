// Dates du prévisionnel (sans accès à la base : testé par tests/previsionnel.test.ts)
import { ajouterJours, jourSemaine, lundiDe, versDate, versISO } from "./dates";

export const estDateISO = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(versDate(s).getTime()) && versISO(versDate(s)) === s;

/** Jours à prévoir : le jour affiché, ou les sept jours de sa semaine. */
export function joursAPrevoir(date: Date, cible: "jour" | "semaine"): Date[] {
  return cible === "jour" ? [date] : Array.from({ length: 7 }, (_, i) => ajouterJours(lundiDe(date), i));
}

/**
 * Jour de référence de chaque jour à prévoir.
 * base « jour » : toujours le même jour ; base « semaine » : le même jour de la semaine choisie (lundi d'après lundi…).
 * Un jour qui ne suit pas sa référence est écarté : on ne prévoit qu'à partir du passé.
 */
export function associerReferences(jours: Date[], base: "jour" | "semaine", reference: Date): { date: Date; reference: Date }[] {
  return jours
    .map((date) => ({ date, reference: base === "jour" ? reference : ajouterJours(lundiDe(reference), jourSemaine(date) - 1) }))
    .filter((c) => c.reference < c.date);
}
