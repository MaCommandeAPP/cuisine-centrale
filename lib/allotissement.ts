// Allotissement : lecture et enregistrement en base (le calcul lui-même est dans allotissement-calcul.ts).
import { db } from "./db";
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

export async function lireLocal() {
  return db.allotLocal.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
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
async function convivesMoyens(): Promise<Map<number, number>> {
  const depuis = ajouterJours(versDate(aujourdhuiISO()), -28);
  const cmds = await db.commande.findMany({ where: { date: { gte: depuis } }, select: { etablissementId: true, date: true, repas: true, lignes: { select: { quantite: true } } } });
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

/** Clients actifs avec leur taille en caisses. */
export async function clientsAllot(l: LocalAllot) {
  const [etabs, moyens] = await Promise.all([
    db.etablissement.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, include: { tournee: true } }),
    convivesMoyens(),
  ]);
  return etabs.map((e) => {
    const convives = e.berceaux ?? moyens.get(e.id) ?? 0;
    return {
      etab: e, convives, estime: e.berceaux === null,
      allot: { id: e.id, nom: e.nom, caisses: caissesPour(convives, l.couvertsParCaisse), tourneeId: e.tourneeId, ordreTournee: e.ordreTournee } satisfies ClientAllot,
    };
  });
}

export async function tourneesAllot(): Promise<(TourneeAllot & { couleur: string; heureDepart: string; saisie: boolean })[]> {
  const ts = await db.tournee.findMany({ where: { actif: true }, orderBy: { nom: "asc" } });
  return ts.map((t) => ({ id: t.id, nom: t.nom, couleur: t.couleur, heureDepart: t.heureDepart, heureArrivee: heureChargement(t), saisie: !!t.heureChargement }));
}

/** État enregistré : étagères (avec id) et places par client. */
export async function etatAllot() {
  const [etageres, places] = await Promise.all([
    db.allotEtagere.findMany({ orderBy: { numero: "asc" } }),
    db.allotEmplacement.findMany({ include: { etagere: true } }),
  ]);
  const plans: (EtagerePlan & { id: number; tourneeId: number | null })[] = etageres.map((e) => ({ ...e, orientation: e.orientation as "H" | "V", face: e.face as EtagerePlan["face"] }));
  const map = new Map<number, Place>(places.map((p) => [p.etablissementId, { etagere: p.etagere.numero, cellules: p.cellules as Cellule[] }]));
  const zones = new Map<number, number[]>();
  for (const e of etageres) if (e.tourneeId) zones.set(e.tourneeId, [...(zones.get(e.tourneeId) ?? []), e.numero]);
  return { etageres: plans, places: map, emplacements: places, zones };
}

/** Enregistre les places (et renumérote les clients : étagère, niveau, position). */
export async function enregistrerPlaces(places: Map<number, Place>, caisses: Map<number, number>, zones?: Map<number, number[]>) {
  const etageres = await db.allotEtagere.findMany();
  const idDe = new Map(etageres.map((e) => [e.numero, e.id]));
  const tri = [...places.entries()].sort(([, a], [, b]) => a.etagere - b.etagere || Math.min(...a.cellules.map((c) => c.niveau)) - Math.min(...b.cellules.map((c) => c.niveau)) || a.cellules[0].debut - b.cellules[0].debut);
  await db.$transaction([
    db.allotEmplacement.deleteMany({}),
    ...tri.map(([etablissementId, p], i) => db.allotEmplacement.create({
      data: { etablissementId, etagereId: idDe.get(p.etagere)!, numero: i + 1, niveau: Math.min(...p.cellules.map((c) => c.niveau)), cellules: p.cellules, caisses: caisses.get(etablissementId) ?? p.cellules.reduce((s, c) => s + c.nb, 0) },
    })),
    ...(zones ? [db.allotEtagere.updateMany({ data: { tourneeId: null } }), ...[...zones].map(([t, nums]) => db.allotEtagere.updateMany({ where: { numero: { in: nums } }, data: { tourneeId: t } }))] : []),
  ]);
}

/** Recalcule la répartition de tous les clients sur les étagères existantes. */
export async function recalculerRepartition() {
  const l = await lireLocal();
  const [{ etageres }, clients, tournees] = await Promise.all([etatAllot(), clientsAllot(l), tourneesAllot()]);
  const r = repartir(etageres, clients.map((c) => c.allot), tournees, l.parTournee);
  await enregistrerPlaces(r.places, new Map(clients.map((c) => [c.allot.id, c.allot.caisses])), r.zones);
  await db.allotLocal.update({ where: { id: 1 }, data: { calculeLe: new Date() } });
  return r;
}

/** Recalcule l'implantation des étagères dans le local, puis la répartition. */
export async function recalculerImplantation() {
  const l = await lireLocal();
  const { etageres, alertes } = implanterEtageres(configDe(l));
  await db.$transaction([
    db.allotEmplacement.deleteMany({}),
    db.allotEtagere.deleteMany({}),
    db.allotEtagere.createMany({ data: etageres.map((e) => ({ ...e })) }),
    db.allotLocal.update({ where: { id: 1 }, data: { alertes } }),
  ]);
  return recalculerRepartition();
}

/** NC au chargement non soldées par client. */
export async function ncOuvertes(): Promise<Map<number, number>> {
  const g = await db.allotNonConformite.groupBy({ by: ["etablissementId"], where: { soldeeLe: null }, _count: { _all: true } });
  return new Map(g.map((x) => [x.etablissementId, x._count._all]));
}

/** Clients à contrôler en fin d'allotissement : en rouge (seuil de NC atteint) ou cochés « à recontrôler ». */
export async function clientsAControler(l: LocalAllot) {
  const [nc, coches] = await Promise.all([ncOuvertes(), l.controleClients ? db.etablissement.findMany({ where: { actif: true, allotRecontrole: true }, select: { id: true } }) : []]);
  const rouges = new Set([...nc].filter(([, n]) => n >= l.seuilNc).map(([id]) => id));
  return { nc, rouges, coches: new Set(coches.map((c) => c.id)) };
}

export const libellePlaceCourte = (etagere: number, niveau: number) => `E${etagere} · N${niveau}`;

/** Proposition de placement d'un client (nouvelle ouverture), recalculée côté serveur. */
export async function propositionPour(clientId: number) {
  const l = await lireLocal();
  const [etat, clients, tournees] = await Promise.all([etatAllot(), clientsAllot(l), tourneesAllot()]);
  const nouveau = clients.find((c) => c.allot.id === clientId);
  if (!nouveau) return null;
  const p = proposerPlacement(etat.etageres, etat.places, clients.map((c) => c.allot), nouveau.allot, etat.zones, tournees, l.parTournee);
  return { proposition: p, nouveau, clients, etat, local: l, tournees };
}

