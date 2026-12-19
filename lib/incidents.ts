// Incidents de route signalés par les chauffeurs et estimation du retard.
// L'estimation combine : la position GPS du camion (temps de route restant jusqu'au prochain arrêt),
// la nature du problème, l'avis du chauffeur, et ce que l'application a appris des incidents passés
// du même type (retard réellement constaté à l'arrivée au prochain arrêt).
import { db } from "./db";
import { FUSEAU } from "./dates";
import { matriceTrajets, type Point } from "./geo";
import { horairesTournee, heureAjoutee, attenteReception } from "./livraisons";

export const TYPES_INCIDENT: Record<string, { libelle: string; impact: number; conseil: string }> = {
  BOUCHON: { libelle: "Bouchon, ralentissement", impact: 20, conseil: "" },
  ACCIDENT: { libelle: "Accident sur la route", impact: 35, conseil: "" },
  ROUTE_BARREE: { libelle: "Route barrée, déviation", impact: 15, conseil: "" },
  METEO: { libelle: "Neige, verglas, intempéries", impact: 25, conseil: "" },
  PANNE: { libelle: "Panne du véhicule", impact: 75, conseil: "Véhicule immobilisé : envisagez un véhicule de relais pour transférer la marchandise (liaison froide)." },
  FROID: { libelle: "Problème de groupe froid", impact: 30, conseil: "Contrôlez la température des produits à chaque arrêt ; au-delà de 3 °C, la marchandise ne doit pas être livrée." },
  CLIENT: { libelle: "Attente ou absence chez un client", impact: 15, conseil: "" },
  AUTRE: { libelle: "Autre problème", impact: 15, conseil: "" },
};
export const libelleIncident = (t: string) => TYPES_INCIDENT[t]?.libelle ?? t;

const minutesDe = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
export const minutesMaintenant = (d = new Date()) => {
  const [h, m] = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: FUSEAU }).format(d).split(":").map(Number);
  return h * 60 + m;
};
const hh = (min: number) => heureAjoutee("00:00", Math.round(min));
const mediane = (v: number[]) => { const s = v.slice().sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

// Impact moyen constaté pour ce type d'incident (au moins 3 incidents passés), sinon valeur de départ
async function impactAppris(type: string) {
  const passes = await db.incidentTournee.findMany({ where: { type, retardReel: { not: null } }, orderBy: { creeLe: "desc" }, take: 30, select: { retardReel: true } });
  if (passes.length < 3) return { minutes: TYPES_INCIDENT[type]?.impact ?? 15, appris: 0 };
  return { minutes: Math.round(mediane(passes.map((p) => p.retardReel!))), appris: passes.length };
}

export async function estimerRetard(tourneeJourId: number, type: string, retardDeclare: number | null, position: Point | null, maintenant = new Date()) {
  const tj = await db.tourneeJour.findUniqueOrThrow({ where: { id: tourneeJourId }, include: { tournee: true, arrets: { include: { etablissement: true }, orderBy: [{ ordre: "asc" }, { id: "asc" }] } } });
  const prm = await db.parametres.findUnique({ where: { id: 1 } });
  const h = await horairesTournee(tj.heureDepart, tj.arrets.map((a) => a.etablissement), tj.tournee);
  const now = minutesMaintenant(maintenant);
  const idx = tj.arrets.findIndex((a) => !a.livreLe);
  const prochain = idx >= 0 ? tj.arrets[idx] : null;
  const cuisine: Point | null = prm?.latitude != null && prm?.longitude != null ? { lat: prm.latitude, lon: prm.longitude } : null;
  const cible: Point | null = prochain ? (prochain.etablissement.latitude !== null && prochain.etablissement.longitude !== null ? { lat: prochain.etablissement.latitude, lon: prochain.etablissement.longitude! } : null) : cuisine;
  const heurePrevue = prochain ? h.heures[idx] : h.retour;
  const explications: string[] = [];

  // 1. Temps de route restant jusqu'au prochain point
  let trajet: number;
  if (position && cible) {
    const m = await matriceTrajets([position, cible], prm?.routage ?? "ESTIMATION", prm?.vitesseMoyenne ?? 45, tj.tournee.sansPeage);
    trajet = m.minutes[0][1];
    explications.push(`position GPS du camion : environ ${trajet} min de route jusqu'à ${prochain ? prochain.etablissement.nom : "la cuisine"}`);
  } else {
    trajet = Math.max(5, minutesDe(heurePrevue) - now);
    explications.push(`sans position GPS : temps de route restant d'après le planning (${trajet} min)`);
  }
  // 2. Impact du problème : avis du chauffeur et incidents passés
  const appris = await impactAppris(type);
  let impact = appris.minutes;
  if (retardDeclare !== null) impact = appris.appris ? Math.round((retardDeclare + appris.minutes) / 2) : retardDeclare;
  explications.push(`impact « ${libelleIncident(type)} » : ${impact} min (${retardDeclare !== null ? `estimation du chauffeur ${retardDeclare} min` : "valeur habituelle"}${appris.appris ? `, ajustée sur ${appris.appris} incidents passés du même type` : ""})`);
  // 3. Heure d'arrivée estimée (en tenant compte des horaires de réception du client)
  let arrivee = now + trajet + impact;
  if (prochain) arrivee += attenteReception(arrivee, prochain.etablissement);
  const retard = Math.max(0, Math.round(arrivee - minutesDe(heurePrevue)));
  // 4. Répercussion sur les arrêts suivants (le retard peut être absorbé par une attente prévue)
  const clientsEnRetard: string[] = [];
  if (prochain) {
    let reste = retard;
    for (let i = idx; i < tj.arrets.length; i++) {
      if (i > idx) reste = Math.max(0, reste - (h.attentes[i] ?? 0));
      const e = tj.arrets[i].etablissement;
      const eta = minutesDe(h.heures[i]) + reste;
      if (e.livrerAvant && eta > minutesDe(e.livrerAvant)) clientsEnRetard.push(`${e.nom} : vers ${hh(eta)} au lieu d'avant ${e.livrerAvant}`);
    }
  }
  return {
    prochainArretId: prochain?.id ?? null, prochainNom: prochain ? prochain.etablissement.nom : "Retour à la cuisine",
    heurePrevue, heureEstimee: hh(arrivee), trajetRestant: trajet, retardEstime: retard, clientsEnRetard,
    methode: explications.join(" ; ") + ".",
  };
}

// Apprentissage : à l'arrivée au prochain arrêt, on mesure l'impact réel du problème
export async function mesurerImpactReel(arretId: number, arrivee = new Date()) {
  const ouverts = await db.incidentTournee.findMany({ where: { prochainArretId: arretId, retardReel: null } });
  for (const i of ouverts) {
    const ecoule = Math.round((arrivee.getTime() - i.creeLe.getTime()) / 60000);
    const impact = Math.max(0, Math.min(600, ecoule - (i.trajetRestant ?? 0)));
    await db.incidentTournee.update({ where: { id: i.id }, data: { retardReel: impact } });
  }
}

// Incidents en cours (non réglés) des tournées du jour, pour le tableau de bord et le plan de livraison
export async function incidentsEnCours(date?: Date) {
  return db.incidentTournee.findMany({
    where: { resoluLe: null, tourneeJour: { statut: { not: "TERMINEE" }, ...(date ? { date } : {}) } },
    include: { tourneeJour: { include: { tournee: true, chauffeur: true, vehicule: true } } },
    orderBy: { creeLe: "desc" },
  });
}
