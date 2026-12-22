// Comptage des repas d'une commande (sans accès à la base : testé par tests/repas.test.ts)

import { COMPOSANTES } from "./constantes";
import { COMPOSANTES_PARTAGEES } from "./grammage-partage";

/** Service de gestion correspondant au repas d'une commande. */
export const SERVICE_DU_REPAS: Record<string, string> = { MIDI: "Déjeuner", SOIR: "Dîner" };

type LigneRepas = { recetteId: number; texture: string; quantite: number; option?: string | null; recette: { composante: string }; typeConvive: { nom: string } };

/**
 * Convives servis dans une composante. Plusieurs plats au choix s'additionnent (30 + 20 = 50 convives).
 * Plusieurs garnitures sont servies ensemble aux mêmes convives (30 purées + 30 haricots = 30 convives) : on ramène
 * le total au nombre de garnitures, comme pour le partage du grammage, sans descendre sous la plus commandée.
 */
function convivesServis(lignes: LigneRepas[]): number {
  const total = (l: LigneRepas[]) => l.reduce((s, x) => s + x.quantite, 0);
  if (!COMPOSANTES_PARTAGEES.includes(lignes[0].recette.composante)) return total(lignes);
  return [...new Set(lignes.map((l) => l.texture))].reduce((somme, texture) => {
    const ls = lignes.filter((l) => l.texture === texture);
    const garnitures = [...new Set(ls.filter((l) => !l.option).map((l) => l.recetteId))];
    const plusCommandee = Math.max(0, ...garnitures.map((id) => total(ls.filter((l) => l.recetteId === id))));
    return somme + Math.max(plusCommandee, Math.round(total(ls) / (garnitures.length || 1)));
  }, 0);
}

function parConviveEtComposante(lignes: LigneRepas[]) {
  const parConvive = new Map<string, Map<string, LigneRepas[]>>();
  for (const l of lignes) {
    const m = parConvive.get(l.typeConvive.nom) ?? new Map<string, LigneRepas[]>();
    m.set(l.recette.composante, [...(m.get(l.recette.composante) ?? []), l]);
    parConvive.set(l.typeConvive.nom, m);
  }
  return parConvive;
}

/** Repas d'une commande par type de convive : la composante la plus commandée (entrée + plat + dessert = 1 repas). */
export function repasDeCommande(lignes: LigneRepas[]): Map<string, number> {
  return new Map([...parConviveEtComposante(lignes)].map(([c, comp]) => [c, Math.max(0, ...[...comp.values()].map(convivesServis))]));
}

/** Services vendus en un seul élément (pas d'entrée, plat, dessert…). */
export const SERVICES_SIMPLES = ["Petit-déjeuner", "Collation", "Goûter"];
/** Clé d'un élément vendu : « Déjeuner · Entrée », « Dîner · Plat », ou le service seul s'il est simple (« Goûter »). */
export const cleElement = (service: string, composante: string) => `${service} · ${composante}`;
/** Éléments que l'on peut vendre pour un service. */
export const elementsDuService = (service: string) => (SERVICES_SIMPLES.includes(service) ? [service] : COMPOSANTES.filter((c) => c !== "Goûter").map((c) => cleElement(service, c)));

/**
 * Quantités à facturer d'une commande, par « élément|type de convive ».
 * Au repas : le service (« Déjeuner »), et le goûter à part s'il a son prix. À l'élément : chaque composante du
 * service, deux garnitures servies ensemble comptant une fois ; le goûter est toujours un élément à lui seul.
 */
export function quantitesAFacturer(repas: string, lignes: LigneRepas[], mode: string, gouterAPart: boolean): Map<string, number> {
  const service = SERVICE_DU_REPAS[repas];
  const estGouter = (l: LigneRepas) => l.recette.composante === "Goûter";
  if (mode === "ELEMENT") return new Map([...parConviveEtComposante(lignes)].flatMap(([c, comp]) => [...comp].map(([composante, l]) => [`${composante === "Goûter" ? "Goûter" : cleElement(service, composante)}|${c}`, convivesServis(l)] as [string, number])));
  const compter = (nom: string, ls: LigneRepas[]) => [...repasDeCommande(ls)].map(([c, n]) => [`${nom}|${c}`, n] as [string, number]);
  if (!gouterAPart) return new Map(compter(service, lignes));
  return new Map([...compter(service, lignes.filter((l) => !estGouter(l))), ...compter("Goûter", lignes.filter(estGouter))]);
}

type PrixClient = { mode: string; element: string; convive: string; prixHT: number | null; tauxTva: number };
/**
 * Prix de vente d'un repas (element = service) ou d'un élément (« Déjeuner · Entrée ») pour un client.
 * Au repas, un prix laissé vide reprend le tarif général de la cuisine ; à l'élément il n'y a pas de tarif général.
 */
export function prixClient(mode: string, element: string, convive: string, propres: PrixClient[], generaux: { service: string; convive: string; prixHT: number; tauxTva: number }[]) {
  const p = propres.find((x) => x.mode === mode && x.element === element && x.convive === convive);
  const g = mode === "ELEMENT" ? undefined : generaux.find((x) => x.service === element && x.convive === convive);
  return { prixHT: p?.prixHT ?? g?.prixHT ?? null, tauxTva: p?.tauxTva ?? g?.tauxTva ?? 10 };
}
