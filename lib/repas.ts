// Comptage des repas d'une commande (sans accès à la base : testé par tests/repas.test.ts)

import { COMPOSANTES } from "./constantes";
import { COMPOSANTES_PARTAGEES } from "./grammage-partage";

/** Service de gestion correspondant au repas d'une commande. */
export const SERVICE_DU_REPAS: Record<string, string> = { MIDI: "Déjeuner", SOIR: "Dîner" };

type LigneRepas = { recetteId: number; texture: string; quantite: number; option?: string | null; recette: { composante: string }; typeConvive: { nom: string } };

const total = (lignes: LigneRepas[]) => lignes.reduce((s, l) => s + l.quantite, 0);
/** Portions de la recette la plus commandée, toutes textures confondues. */
const plusCommandee = (lignes: LigneRepas[]) => Math.max(0, ...[...new Set(lignes.map((l) => l.recetteId))].map((id) => total(lignes.filter((l) => l.recetteId === id))));

/**
 * Convives servis dans une composante. Plusieurs plats au choix s'additionnent (30 + 20 = 50 convives).
 * Plusieurs garnitures sont servies ensemble aux mêmes convives (30 purées + 30 haricots = 30 convives) : on ramène
 * le total au nombre de garnitures, comme pour le partage du grammage, sans descendre sous la plus commandée.
 */
function convivesServis(lignes: LigneRepas[]): number {
  if (!COMPOSANTES_PARTAGEES.includes(lignes[0].recette.composante)) return total(lignes);
  return [...new Set(lignes.map((l) => l.texture))].reduce((somme, texture) => {
    const ls = lignes.filter((l) => l.texture === texture);
    const garnitures = [...new Set(ls.filter((l) => !l.option).map((l) => l.recetteId))];
    const laPlus = Math.max(0, ...garnitures.map((id) => total(ls.filter((l) => l.recetteId === id))));
    return somme + Math.max(laPlus, Math.round(total(ls) / (garnitures.length || 1)));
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

/**
 * Convives servis par composante. Une garniture commandée en une seule texture et l'autre en trois (32 riz ; 13 + 11 + 8 épinards)
 * reste servie aux mêmes 32 convives : pas plus que dans les autres composantes, ni que sa garniture la plus commandée.
 */
function convivesParComposante(composantes: Map<string, LigneRepas[]>): Map<string, number> {
  const servis = new Map([...composantes].map(([c, ls]) => [c, convivesServis(ls)]));
  const autres = Math.max(0, ...[...servis].filter(([c]) => !COMPOSANTES_PARTAGEES.includes(c) && c !== "Pain" && c !== "Goûter").map(([, n]) => n));
  if (autres) for (const c of COMPOSANTES_PARTAGEES) if (servis.has(c)) servis.set(c, Math.min(servis.get(c)!, Math.max(autres, plusCommandee(composantes.get(c)!))));
  return servis;
}

/** Repas d'une commande par type de convive : la composante la plus commandée (entrée + plat + dessert = 1 repas). */
export function repasDeCommande(lignes: LigneRepas[]): Map<string, number> {
  return new Map([...parConviveEtComposante(lignes)].map(([c, comp]) => [c, Math.max(0, ...convivesParComposante(comp).values())]));
}

/** Services vendus en un seul élément (pas d'entrée, plat, dessert…). */
export const SERVICES_SIMPLES = ["Petit-déjeuner", "Collation", "Goûter"];
/** Clé d'un élément vendu : « Déjeuner · Entrée », « Dîner · Plat », ou le service seul s'il est simple (« Goûter »). */
export const cleElement = (service: string, composante: string) => `${service} · ${composante}`;
/** Éléments que l'on peut vendre pour un service. */
export const elementsDuService = (service: string) => (SERVICES_SIMPLES.includes(service) ? [service] : COMPOSANTES.filter((c) => c !== "Goûter").map((c) => cleElement(service, c)));

/** Façons de facturer un client : au repas, au nombre d'éléments du repas, ou chaque élément à son prix. */
export const MODES_FACTURATION = [
  { code: "REPAS", libelle: "Au repas", detail: "un prix par repas" },
  { code: "NOMBRE", libelle: "Au nombre d'éléments", detail: "un prix pour 1, 2, 3 éléments…, par exemple en petite enfance" },
  { code: "ELEMENT", libelle: "À l'élément", detail: "un prix pour l'entrée, le plat, le dessert…" },
];
const libelleNombre = (n: number) => `${n} élément${n > 1 ? "s" : ""}`;
/** Nombre d'éléments de la plus grande formule d'un service : au-delà, c'est elle qui s'applique. */
const formuleMax = (service: string) => (SERVICES_SIMPLES.includes(service) ? 3 : 6);
/** Formules d'un service au nombre d'éléments : « Déjeuner · 2 éléments ». Trois au plus hors déjeuner et dîner. */
export const formulesDuService = (service: string) => Array.from({ length: formuleMax(service) }, (_, i) => cleElement(service, libelleNombre(i + 1)));
/** Lignes de prix d'un service selon la façon de facturer. */
export const lignesDuService = (mode: string, service: string) => (mode === "NOMBRE" ? formulesDuService(service) : mode === "ELEMENT" ? elementsDuService(service) : [service]);

/**
 * Repas d'un type de convive selon leur nombre d'éléments : 10 purées et 6 compotes = 6 repas à 2 éléments et 4 à 1.
 * Les plats au choix d'une composante font un élément ; un légume et un féculent servis ensemble en font deux. Le pain ne compte pas.
 */
function repasParNombre(composantes: Map<string, LigneRepas[]>, max: number): Map<number, number> {
  const comptees = [...composantes].filter(([c]) => c !== "Pain");
  const servisEnsemble = (c: string) => c === "Goûter" || COMPOSANTES_PARTAGEES.includes(c);
  const convives = Math.max(0, ...comptees.map(([c, ls]) => (servisEnsemble(c) ? plusCommandee(ls) : total(ls))));
  // Chaque élément sert un certain nombre de convives ; plusieurs garnitures (ou éléments du goûter) se répartissent entre eux
  const elements = comptees.flatMap(([c, ls]) => {
    if (!servisEnsemble(c)) return [total(ls)];
    const r: number[] = [];
    for (let reste = total(ls); reste > 0; reste -= convives) r.push(Math.min(reste, convives));
    return r;
  }).filter((n) => n > 0).sort((a, b) => b - a);
  const repas = new Map<number, number>();
  elements.forEach((n, i) => { const exact = n - (elements[i + 1] ?? 0); if (exact > 0) { const k = Math.min(i + 1, max); repas.set(k, (repas.get(k) ?? 0) + exact); } });
  return repas;
}

/**
 * Quantités à facturer d'une commande, par « élément|type de convive ».
 * Au repas : le service (« Déjeuner »), et le goûter à part s'il a son prix. À l'élément : chaque composante du
 * service, deux garnitures servies ensemble comptant une fois ; le goûter est toujours un élément à lui seul.
 * Au nombre d'éléments : les repas à 1, 2, 3 éléments…, le goûter à part.
 */
export function quantitesAFacturer(repas: string, lignes: LigneRepas[], mode: string, gouterAPart: boolean): Map<string, number> {
  const service = SERVICE_DU_REPAS[repas];
  const estGouter = (l: LigneRepas) => l.recette.composante === "Goûter";
  if (mode === "ELEMENT") return new Map([...parConviveEtComposante(lignes)].flatMap(([c, comp]) => [...convivesParComposante(comp)].map(([composante, n]) => [`${composante === "Goûter" ? "Goûter" : cleElement(service, composante)}|${c}`, n] as [string, number])));
  if (mode === "NOMBRE") return new Map([[service, lignes.filter((l) => !estGouter(l))], ["Goûter", lignes.filter(estGouter)]].flatMap(([nom, ls]) =>
    [...parConviveEtComposante(ls as LigneRepas[])].flatMap(([c, comp]) => [...repasParNombre(comp, formuleMax(nom as string))].map(([n, nb]) => [`${cleElement(nom as string, libelleNombre(n))}|${c}`, nb] as [string, number]))));
  const compter = (nom: string, ls: LigneRepas[]) => [...repasDeCommande(ls)].map(([c, n]) => [`${nom}|${c}`, n] as [string, number]);
  if (!gouterAPart) return new Map(compter(service, lignes));
  return new Map([...compter(service, lignes.filter((l) => !estGouter(l))), ...compter("Goûter", lignes.filter(estGouter))]);
}

type PrixClient = { mode: string; element: string; convive: string; prixHT: number | null; tauxTva: number };
/**
 * Prix de vente d'un repas (element = service) ou d'un élément (« Déjeuner · Entrée ») pour un client.
 * Au repas, un prix laissé vide reprend le tarif général de la cuisine ; sinon il n'y a pas de tarif général.
 */
export function prixClient(mode: string, element: string, convive: string, propres: PrixClient[], generaux: { service: string; convive: string; prixHT: number; tauxTva: number }[]) {
  const p = propres.find((x) => x.mode === mode && x.element === element && x.convive === convive);
  const g = mode !== "REPAS" ? undefined : generaux.find((x) => x.service === element && x.convive === convive);
  return { prixHT: p?.prixHT ?? g?.prixHT ?? null, tauxTva: p?.tauxTva ?? g?.tauxTva ?? 10 };
}
