// Allotissement : lecture et enregistrement en base (le calcul lui-même est dans allotissement-calcul.ts).
import { cookies } from "next/headers";
import { db } from "./db";
import { cuisinesVisibles } from "./contexte";
import type { UtilisateurConnecte } from "./auth";
import { ajouterJours, versDate, aujourdhuiISO } from "./dates";
import {
  implanterEtageres, repartir, caissesPour, proposerPlacement, OUVERTURES,
  type ConfigLocal, type EtagerePlan, type Ouverture, type ClientAllot, type TourneeAllot, type Place, type Cellule,
} from "./allotissement-calcul";

export const TYPES_NC: Record<string, string> = {
  MANQUANT: "Caisse ou plat manquant",
  ERREUR_CLIENT: "Caisse d'un autre client",
  QUANTITE: "Erreur de quantité",
  ETIQUETAGE: "Étiquette absente ou fausse",
  TEMPERATURE: "Température / caisse non froide",
  CAISSE: "Caisse abîmée ou mal fermée",
  AUTRE: "Autre",
};

/** Cuisine centrale à laquelle s'appliquent l'allotissement (null : cuisine par défaut, sans code de gestion). */
export type CuisineAllot = number | null;

/** Cuisines centrales dont la personne peut voir l'allotissement (avec code et nom), et celle choisie. */
export async function cuisinesAllot(u: UtilisateurConnecte) {
  const ids = await cuisinesVisibles(u);
  const liste = ids && !ids.length ? [] : await db.siteGestion.findMany({
    where: { accesCuisineCentrale: true, ...(ids ? { id: { in: ids } } : { actif: true }) }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true },
  });
  const voulu = Number((await cookies()).get("allotCuisine")?.value);
  const choisie: CuisineAllot = liste.find((c) => c.id === voulu)?.id ?? liste[0]?.id ?? null;
  return { liste, choisie };
}
export const cuisineAllot = async (u: UtilisateurConnecte): Promise<CuisineAllot> => (await cuisinesAllot(u)).choisie;

/** Local d'allotissement de la cuisine (créé avec les valeurs par défaut au premier accès). */
export async function lireLocal(cuisine: CuisineAllot) {
  const l = await db.allotLocal.findFirst({ where: { cuisineId: cuisine } });
  return l ?? db.allotLocal.create({ data: { cuisineId: cuisine } });
}
export type LocalAllot = Awaited<ReturnType<typeof lireLocal>>;

export function ouverturesDe(l: LocalAllot): Ouverture[] {
  const brut = Array.isArray(l.ouvertures) ? (l.ouvertures as unknown[]) : [];
  return brut.flatMap((o) => {
    const x = o as Partial<Ouverture>;
    if (!x || !x.type || !(x.type in OUVERTURES) || !x.mur || !["N", "S", "E", "O"].includes(x.mur)) return [];
    return [{ type: x.type, mur: x.mur, position: Number(x.position) || 0, largeur: Number(x.largeur) || 1 }];
  });
}

export const configDe = (l: LocalAllot): ConfigLocal => ({
  longueur: l.longueur, largeur: l.largeur, hauteur: l.hauteur, ouvertures: ouverturesDe(l),
  etagereLongueur: l.etagereLongueur, etagereProfondeur: l.etagereProfondeur, etagereNiveaux: l.etagereNiveaux, etagereHauteur: l.etagereHauteur,
  largeurAllee: l.largeurAllee, caisseLongueur: l.caisseLongueur,
});

const hm = (m: number) => `${String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, "0")}:${String((((m % 1440) + 1440) % 1440) % 60).padStart(2, "0")}`;
const enMinutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
/** Heure d'arrivée du chauffeur à l'allotissement : saisie, sinon 30 min avant le départ. */
export const heureChargement = (t: { heureChargement: string | null; heureDepart: string }) => t.heureChargement ?? hm(enMinutes(t.heureDepart) - 30);

/** Convives moyens par livraison sur 4 semaines (quand l'agrément n'est pas saisi). */
async function convivesMoyens(cuisine: CuisineAllot): Promise<Map<number, number>> {
  const depuis = ajouterJours(versDate(aujourdhuiISO()), -28);
  const cmds = await db.commande.findMany({ where: { date: { gte: depuis }, etablissement: { cuisineId: cuisine } }, select: { etablissementId: true, date: true, repas: true, lignes: { select: { quantite: true } } } });
  const tot = new Map<number, { s: number; n: number }>();
  for (const c of cmds) {
    const q = c.lignes.reduce((s, l) => s + l.quantite, 0);
    if (!q) continue;
    const t = tot.get(c.etablissementId) ?? { s: 0, n: 0 };
    t.s += q; t.n += 1; tot.set(c.etablissementId, t);
  }
  // Une commande compte une portion par composante : on ramène à un nombre de convives (≈ 4 composantes)
  return new Map([...tot].map(([id, t]) => [id, Math.round(t.s / t.n / 4)]));
}

/** Clients actifs livrés par la cuisine du local, avec leur taille en caisses. */
export async function clientsAllot(l: LocalAllot) {
  const [etabs, moyens] = await Promise.all([
    db.etablissement.findMany({ where: { actif: true, cuisineId: l.cuisineId }, orderBy: { nom: "asc" }, include: { tournee: true } }),
    convivesMoyens(l.cuisineId),
  ]);
  return etabs.map((e) => {
    const convives = e.berceaux ?? moyens.get(e.id) ?? 0;
    return {
      etab: e, convives, estime: e.berceaux === null,
      allot: { id: e.id, nom: e.nom, caisses: caissesPour(convives, l.couvertsParCaisse), tourneeId: e.tourneeId, ordreTournee: e.ordreTournee } satisfies ClientAllot,
    };
  });
}

export async function tourneesAllot(cuisine: CuisineAllot): Promise<(TourneeAllot & { couleur: string; heureDepart: string; saisie: boolean })[]> {
  const ts = await db.tournee.findMany({ where: { actif: true, cuisineId: cuisine }, orderBy: { nom: "asc" } });
  return ts.map((t) => ({ id: t.id, nom: t.nom, couleur: t.couleur, heureDepart: t.heureDepart, heureArrivee: heureChargement(t), saisie: !!t.heureChargement }));
}

/** État enregistré : étagères (avec id) et places par client. */
export async function etatAllot(cuisine: CuisineAllot) {
  const [etageres, places] = await Promise.all([
    db.allotEtagere.findMany({ where: { cuisineId: cuisine }, orderBy: { numero: "asc" } }),
    db.allotEmplacement.findMany({ where: { etagere: { cuisineId: cuisine } }, include: { etagere: true } }),
  ]);
  const plans: (EtagerePlan & { id: number; tourneeId: number | null })[] = etageres.map((e) => ({ ...e, orientation: e.orientation as "H" | "V", face: e.face as EtagerePlan["face"] }));
  const map = new Map<number, Place>(places.map((p) => [p.etablissementId, { etagere: p.etagere.numero, cellules: p.cellules as Cellule[] }]));
  const zones = new Map<number, number[]>();
  for (const e of etageres) if (e.tourneeId) zones.set(e.tourneeId, [...(zones.get(e.tourneeId) ?? []), e.numero]);
  return { etageres: plans, places: map, emplacements: places, zones };
}

/** Enregistre les places (et renumérote les clients : étagère, niveau, position). */
export async function enregistrerPlaces(cuisine: CuisineAllot, places: Map<number, Place>, caisses: Map<number, number>, zones?: Map<number, number[]>) {
  const etageres = await db.allotEtagere.findMany({ where: { cuisineId: cuisine } });
  const idDe = new Map(etageres.map((e) => [e.numero, e.id]));
  const tri = [...places.entries()].sort(([, a], [, b]) => a.etagere - b.etagere || Math.min(...a.cellules.map((c) => c.niveau)) - Math.min(...b.cellules.map((c) => c.niveau)) || a.cellules[0].debut - b.cellules[0].debut);
  await db.$transaction([
    db.allotEmplacement.deleteMany({ where: { OR: [{ etagere: { cuisineId: cuisine } }, { etablissementId: { in: [...places.keys()] } }] } }),
    ...tri.map(([etablissementId, p], i) => db.allotEmplacement.create({
      data: { etablissementId, etagereId: idDe.get(p.etagere)!, numero: i + 1, niveau: Math.min(...p.cellules.map((c) => c.niveau)), cellules: p.cellules, caisses: caisses.get(etablissementId) ?? p.cellules.reduce((s, c) => s + c.nb, 0) },
    })),
    ...(zones ? [db.allotEtagere.updateMany({ where: { cuisineId: cuisine }, data: { tourneeId: null } }), ...[...zones].map(([t, nums]) => db.allotEtagere.updateMany({ where: { cuisineId: cuisine, numero: { in: nums } }, data: { tourneeId: t } }))] : []),
  ]);
}

/** Recalcule la répartition de tous les clients sur les étagères existantes. */
export async function recalculerRepartition(cuisine: CuisineAllot) {
  const l = await lireLocal(cuisine);
  const [{ etageres }, clients, tournees] = await Promise.all([etatAllot(cuisine), clientsAllot(l), tourneesAllot(cuisine)]);
  const r = repartir(etageres, clients.map((c) => c.allot), tournees, l.parTournee);
  await enregistrerPlaces(cuisine, r.places, new Map(clients.map((c) => [c.allot.id, c.allot.caisses])), r.zones);
  await db.allotLocal.update({ where: { id: l.id }, data: { calculeLe: new Date() } });
  return r;
}

/** Recalcule l'implantation des étagères dans le local, puis la répartition. */
export async function recalculerImplantation(cuisine: CuisineAllot) {
  const l = await lireLocal(cuisine);
  const { etageres, alertes } = implanterEtageres(configDe(l));
  await db.$transaction([
    db.allotEtagere.deleteMany({ where: { cuisineId: cuisine } }), // les places suivent (cascade)
    db.allotEtagere.createMany({ data: etageres.map((e) => ({ ...e, cuisineId: cuisine })) }),
    db.allotLocal.update({ where: { id: l.id }, data: { alertes } }),
  ]);
  return recalculerRepartition(cuisine);
}

/** NC au chargement non soldées par client. */
export async function ncOuvertes(cuisine: CuisineAllot): Promise<Map<number, number>> {
  const g = await db.allotNonConformite.groupBy({ by: ["etablissementId"], where: { soldeeLe: null, etablissement: { cuisineId: cuisine } }, _count: { _all: true } });
  return new Map(g.map((x) => [x.etablissementId, x._count._all]));
}

/** Clients à contrôler en fin d'allotissement : en rouge (seuil de NC atteint) ou cochés « à recontrôler ». */
export async function clientsAControler(l: LocalAllot) {
  const [nc, coches] = await Promise.all([ncOuvertes(l.cuisineId), l.controleClients ? db.etablissement.findMany({ where: { actif: true, allotRecontrole: true, cuisineId: l.cuisineId }, select: { id: true } }) : []]);
  const rouges = new Set([...nc].filter(([, n]) => n >= l.seuilNc).map(([id]) => id));
  return { nc, rouges, coches: new Set(coches.map((c) => c.id)) };
}

export const libellePlaceCourte = (etagere: number, niveau: number) => `E${etagere} · N${niveau}`;

/** Proposition de placement d'un client (nouvelle ouverture), recalculée côté serveur. */
export async function propositionPour(cuisine: CuisineAllot, clientId: number) {
  const l = await lireLocal(cuisine);
  const [etat, clients, tournees] = await Promise.all([etatAllot(cuisine), clientsAllot(l), tourneesAllot(cuisine)]);
  const nouveau = clients.find((c) => c.allot.id === clientId);
  if (!nouveau) return null;
  const p = proposerPlacement(etat.etageres, etat.places, clients.map((c) => c.allot), nouveau.allot, etat.zones, tournees, l.parTournee);
  return { proposition: p, nouveau, clients, etat, local: l, tournees };
}

