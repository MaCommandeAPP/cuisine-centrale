import { db } from "./db";
import { versDate, ajouterJours } from "./dates";
import { matriceTrajets, type Point } from "./geo";
import { parametresCuisine } from "./parametres";

/** Filtre des tournées, véhicules et chauffeurs d'une cuisine (vide : toutes). */
export type FiltreCuisine = { cuisineId?: number | null };

/** Paramètres et point de départ (position) d'une cuisine centrale. */
export async function depotCuisine(cuisineId: number | null | undefined) {
  const prm = await parametresCuisine(cuisineId ?? null);
  const point: Point | null = prm.latitude != null && prm.longitude != null ? { lat: prm.latitude, lon: prm.longitude } : null;
  return { prm, point };
}

// Statuts de commande qui donnent lieu à une livraison
export const STATUTS_A_LIVRER = ["ENVOYEE", "VERROUILLEE", "EN_PRODUCTION", "PREPAREE", "EN_LIVRAISON", "LIVREE", "FACTUREE"] as const;

// Seuil réglementaire liaison froide : produits à +3 °C maximum à la livraison
export const TEMPERATURE_MAX = 3;

export function heureAjoutee(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const t = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

// Heure de passage prévue au n-ième arrêt (0 = premier)
export function heurePrevue(depart: string, index: number, dureeTrajet: number, dureeArret: number): string {
  return heureAjoutee(depart, dureeTrajet * (index + 1) + dureeArret * index);
}

// Livraison la veille de la consommation (J-1) : la tournée du lundi soir apporte les repas du mardi.
// Si l'on ne livre pas tous les jours, une livraison couvre aussi les jours de consommation jusqu'à la livraison suivante
// (ex. livraisons du lundi au vendredi : le vendredi apporte samedi, dimanche et lundi).
export function joursConsommesSelon(dateLivraison: Date, jours: number[]): Date[] {
  if (!jours.includes(dateLivraison.getUTCDay())) return [];
  const l = [ajouterJours(dateLivraison, 1)];
  for (let k = 1; k < 7 && !jours.includes(ajouterJours(dateLivraison, k).getUTCDay()); k++) l.push(ajouterJours(dateLivraison, k + 1));
  return l;
}

/** Jours de livraison réglés (0 = dimanche … 6 = samedi), tous les jours par défaut. */
async function joursLivraison(): Promise<number[]> {
  const prm = await db.parametres.findUnique({ where: { id: 1 }, select: { joursLivraison: true } });
  return prm?.joursLivraison?.length ? prm.joursLivraison : [0, 1, 2, 3, 4, 5, 6];
}

export async function joursConsommes(dateLivraison: Date): Promise<Date[]> {
  return joursConsommesSelon(dateLivraison, await joursLivraison());
}

/** Jours de consommation apportés par une tournée : ceux de la date de livraison, ou à défaut le lendemain. */
export async function joursConsommesTournee(dateLivraison: Date): Promise<Date[]> {
  const l = await joursConsommes(dateLivraison);
  return l.length ? l : [ajouterJours(dateLivraison, 1)];
}

/** Date de la livraison qui apporte les repas d'un jour de consommation (dernier jour de livraison avant ce jour). */
export function dateLivraisonSelon(consommation: Date, jours: number[]): Date {
  for (let k = 1; k <= 7; k++) { const d = ajouterJours(consommation, -k); if (jours.includes(d.getUTCDay())) return d; }
  return ajouterJours(consommation, -1);
}

export async function dateLivraisonPour(consommation: Date): Promise<Date> {
  return dateLivraisonSelon(consommation, await joursLivraison());
}

// Établissements à livrer à une date de livraison : au moins une commande reçue avec des portions pour les jours couverts
export async function etablissementsALivrer(date: Date) {
  const dates = await joursConsommes(date);
  const cmds = await db.commande.findMany({
    where: { date: { in: dates }, statut: { in: [...STATUTS_A_LIVRER] }, lignes: { some: { quantite: { gt: 0 } } } },
    select: { etablissementId: true },
  });
  return new Set(cmds.map((c) => c.etablissementId));
}

// Prépare (ou met à jour) le plan de livraison d'une date à partir des tournées types.
// Idempotent : n'écrase ni les déplacements faits à la main ni les arrêts déjà livrés.
// Plusieurs personnes peuvent ouvrir la journée au même instant : ce qu'une autre vient de créer est gardé tel quel (skipDuplicates).
export async function preparerLivraisons(date: Date) {
  const tournees = await db.tournee.findMany({ where: { actif: true } });
  await db.tourneeJour.createMany({
    data: tournees.map((t) => ({ date, tourneeId: t.id, chauffeurId: t.chauffeurId, vehiculeId: t.vehiculeId, heureDepart: t.heureDepart })),
    skipDuplicates: true,
  });
  const aLivrer = await etablissementsALivrer(date);
  const jours = await db.tourneeJour.findMany({ where: { date }, include: { arrets: true } });
  const dejaPlaces = new Set(jours.flatMap((j) => j.arrets.map((a) => a.etablissementId)));
  // Arrêts devenus sans objet (commande annulée) et pas encore livrés
  const obsoletes = jours.flatMap((j) => j.arrets).filter((a) => !aLivrer.has(a.etablissementId) && !a.livreLe).map((a) => a.id);
  if (obsoletes.length) await db.arretLivraison.deleteMany({ where: { id: { in: obsoletes } } });
  // Nouveaux établissements : dans leur tournée type, à leur rang habituel
  const nouveaux = await db.etablissement.findMany({ where: { id: { in: [...aLivrer].filter((id) => !dejaPlaces.has(id)) }, tourneeId: { not: null } } });
  const arrets = nouveaux.flatMap((e) => {
    const jour = jours.find((j) => j.tourneeId === e.tourneeId);
    return jour && jour.statut !== "TERMINEE" ? [{ tourneeJourId: jour.id, etablissementId: e.id, ordre: e.ordreTournee * 10 }] : [];
  });
  if (arrets.length) await db.arretLivraison.createMany({ data: arrets, skipDuplicates: true });
}

const minutesDe = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
export const dureeLisible = (min: number) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, "0")}`;

// Horaires d'une tournée : avec les positions GPS (cuisine et arrêts), temps de trajet calculés ; sinon estimation fixe de la tournée type
type ArretHoraire = { latitude: number | null; longitude: number | null; dureeArret: number; livrerApres?: string | null; fermeDebut?: string | null; fermeFin?: string | null };

// Attente imposée par les horaires de réception du client : ouverture, puis fermeture (pause)
export function attenteReception(minuteDuJour: number, e: ArretHoraire) {
  let t = minuteDuJour;
  if (e.livrerApres && t < minutesDe(e.livrerApres)) t = minutesDe(e.livrerApres);
  if (e.fermeDebut && e.fermeFin && t >= minutesDe(e.fermeDebut) && t < minutesDe(e.fermeFin)) t = minutesDe(e.fermeFin);
  return t - minuteDuJour;
}

export async function horairesTournee(depart: string, arrets: ArretHoraire[], repli: { dureeTrajet: number; dureeArret: number; sansPeage?: boolean; cuisineId?: number | null }) {
  // Départ et retour : la cuisine centrale de la tournée
  const { prm, point: cuisine } = await depotCuisine(repli.cuisineId);
  const geo = cuisine && arrets.every((a) => a.latitude !== null && a.longitude !== null);
  if (!arrets.length) return { heures: [] as string[], attentes: [] as number[], retour: depart, duree: 0, km: null as number | null, calcule: !!geo };
  const m = geo ? await matriceTrajets([cuisine!, ...arrets.map((a) => ({ lat: a.latitude!, lon: a.longitude! }))], prm!.routage, prm!.vitesseMoyenne, !!repli.sansPeage) : null;
  const d0 = minutesDe(depart);
  let t = 0, km = 0, prec = 0;
  const heures: string[] = [], attentes: number[] = [];
  arrets.forEach((a, i) => {
    t += m ? m.minutes[prec][i + 1] : repli.dureeTrajet; km += m ? m.km[prec][i + 1] : 0;
    const w = attenteReception(d0 + t, a);
    t += w; attentes.push(w);
    heures.push(heureAjoutee(depart, t)); t += m ? a.dureeArret : repli.dureeArret; prec = i + 1;
  });
  t += m ? m.minutes[prec][0] : repli.dureeTrajet; km += m ? m.km[prec][0] : 0;
  return { heures, attentes, retour: heureAjoutee(depart, t), duree: t, km: m ? km : null, calcule: !!m };
}

export type PortionsArret = { midi: number; soir: number; total: number };

// Plan complet d'une date : tournées du jour, arrêts ordonnés avec portions et horaires, établissements à affecter.
// visibles : clients de la personne (codes de gestion) ; les horaires restent calculés sur la tournée entière,
// mais seuls ses arrêts, ses tournées et ses clients à affecter sont renvoyés.
export async function planLivraisons(date: Date, visibles: Set<number> | null = null, filtre: FiltreCuisine = {}) {
  await preparerLivraisons(date);
  const consommation = await joursConsommes(date);
  const [jours, commandes, chauffeurs, vehicules] = await Promise.all([
    db.tourneeJour.findMany({
      where: { date, tournee: { actif: true, ...filtre } },
      include: { tournee: true, chauffeur: true, vehicule: true, arrets: { include: { etablissement: true }, orderBy: [{ ordre: "asc" }, { id: "asc" }] } },
      orderBy: { tournee: { nom: "asc" } },
    }),
    db.commande.findMany({ where: { date: { in: consommation }, statut: { in: [...STATUTS_A_LIVRER] }, ...("cuisineId" in filtre ? { etablissement: { cuisineId: filtre.cuisineId } } : {}) }, include: { lignes: true, etablissement: true } }),
    db.chauffeur.findMany({ where: { actif: true, ...filtre }, orderBy: { nom: "asc" } }),
    db.vehicule.findMany({ where: { actif: true, ...filtre }, orderBy: { nom: "asc" } }),
  ]);
  const portions = new Map<number, PortionsArret>();
  for (const c of commandes) {
    const p = portions.get(c.etablissementId) ?? { midi: 0, soir: 0, total: 0 };
    const n = c.lignes.reduce((s, l) => s + l.quantite, 0);
    if (c.repas === "MIDI") p.midi += n; else p.soir += n;
    p.total += n;
    portions.set(c.etablissementId, p);
  }
  const places = new Set(jours.flatMap((j) => j.arrets.map((a) => a.etablissementId)));
  const vus = new Set<number>();
  const aAffecter = commandes
    .filter((c) => (!visibles || visibles.has(c.etablissementId)) && (portions.get(c.etablissementId)?.total ?? 0) > 0 && !places.has(c.etablissementId) && !vus.has(c.etablissementId) && vus.add(c.etablissementId))
    .map((c) => ({ etablissement: c.etablissement, portions: portions.get(c.etablissementId)! }));

  const prm = await db.parametres.findUnique({ where: { id: 1 } });
  const dureeMax = prm?.dureeMaxTournee ?? 420;
  const toutes = await Promise.all(jours.map(async (j) => {
    const h = await horairesTournee(j.heureDepart, j.arrets.map((a) => a.etablissement), j.tournee);
    const arrets = j.arrets.map((a, i) => ({
      ...a,
      portions: portions.get(a.etablissementId) ?? { midi: 0, soir: 0, total: 0 },
      heurePrevue: h.heures[i], attente: h.attentes[i] ?? 0,
      enRetard: !!a.etablissement.livrerAvant && minutesDe(h.heures[i]) > minutesDe(a.etablissement.livrerAvant),
      alerteTemperature: a.temperature !== null && a.temperature > TEMPERATURE_MAX,
    }));
    return {
      capacitePortions: j.vehicule?.capacite ? j.vehicule.capacite * (prm?.portionsParConteneur ?? 50) : null,
      ...j, arrets, retourPrevu: h.retour, dureePrevue: h.duree, kmPrevus: h.km, horairesCalcules: h.calcule, depasse: h.duree > dureeMax,
      livres: arrets.filter((a) => a.livreLe).length,
      portions: arrets.reduce((s, a) => s + a.portions.total, 0),
      reserves: arrets.filter((a) => a.reserves || a.alerteTemperature).length,
    };
  }));

  const tournees = !visibles ? toutes : toutes
    .map((t) => { const arrets = t.arrets.filter((a) => visibles.has(a.etablissementId)); return { ...t, arrets, livres: arrets.filter((a) => a.livreLe).length, reserves: arrets.filter((a) => a.reserves || a.alerteTemperature).length }; });
  // Conflits : même chauffeur ou même véhicule sur deux tournées dont les créneaux se chevauchent
  const conflits: string[] = [];
  const actives = tournees.filter((t) => t.arrets.length);
  if (!visibles) for (let i = 0; i < actives.length; i++) for (let k = i + 1; k < actives.length; k++) {
    const a = actives[i], b = actives[k];
    const chevauche = a.heureDepart < b.retourPrevu && b.heureDepart < a.retourPrevu;
    if (!chevauche) continue;
    if (a.chauffeurId && a.chauffeurId === b.chauffeurId) conflits.push(`${a.chauffeur?.nom} est affecté à « ${a.tournee.nom} » et « ${b.tournee.nom} » sur des horaires qui se chevauchent.`);
    if (a.vehiculeId && a.vehiculeId === b.vehiculeId) conflits.push(`Le véhicule ${a.vehicule?.nom} est affecté à « ${a.tournee.nom} » et « ${b.tournee.nom} » sur des horaires qui se chevauchent.`);
  }
  for (const t of actives) {
    for (const a of t.arrets) if (a.enRetard) conflits.push(`${a.etablissement.nom} serait livré à ${a.heurePrevue}, après son heure limite (${a.etablissement.livrerAvant}) : changez l'ordre de passage, l'heure de départ ou utilisez l'assistant sur cette tournée.`);
    if (visibles) continue; // charge, durée, chauffeur et véhicule : tournée commune, gérée par la cuisine centrale
    if (t.capacitePortions && t.portions > t.capacitePortions) conflits.push(`« ${t.tournee.nom} » transporte ${t.portions} portions pour une capacité d'environ ${t.capacitePortions} dans ${t.vehicule?.nom} : répartissez la charge ou changez de véhicule.`);
    if (t.vehicule?.energie === "ELECTRIQUE" && t.vehicule.autonomieKm && t.kmPrevus !== null && t.kmPrevus > t.vehicule.autonomieKm * 0.9)
      conflits.push(`« ${t.tournee.nom} » fait environ ${Math.round(t.kmPrevus)} km pour une autonomie de ${t.vehicule.autonomieKm} km (${t.vehicule.nom}) : prévoyez une recharge (bornes affichées sur la carte) ou un véhicule thermique.`);
    if (t.depasse) conflits.push(`« ${t.tournee.nom} » dure ${dureeLisible(t.dureePrevue)}, au-delà du maximum de ${dureeLisible(dureeMax)} : utilisez l'assistant de tournées ou déplacez des arrêts.`);
    if (!t.chauffeurId) conflits.push(`« ${t.tournee.nom} » n'a pas de chauffeur.`);
    if (!t.vehiculeId) conflits.push(`« ${t.tournee.nom} » n'a pas de véhicule.`);
  }
  return { tournees, aAffecter, chauffeurs, vehicules, conflits, consommation, dureeMax };
}

// Lignes du bon de livraison d'un établissement pour une date de livraison (repas du ou des jours suivants, midi et soir).
// Les plats sont fabriqués le jour de la livraison.
export async function lignesBonLivraison(date: Date, etablissementId: number) {
  const cmds = await db.commande.findMany({
    where: { date: { in: await joursConsommes(date) }, etablissementId, statut: { in: [...STATUTS_A_LIVRER] } },
    include: { lignes: { where: { quantite: { gt: 0 } }, include: { recette: true, typeConvive: true } } },
    orderBy: [{ date: "asc" }, { repas: "asc" }],
  });
  const fab = date;
  return cmds.map((c) => ({
    repas: c.repas, date: c.date,
    lignes: c.lignes
      .sort((a, b) => a.recette.composante.localeCompare(b.recette.composante) || a.recette.nom.localeCompare(b.recette.nom))
      .map((l) => ({
        plat: l.recette.nom, composante: l.recette.composante, convive: l.typeConvive.nom, texture: l.texture, quantite: l.quantite,
        lot: `L${fab.toISOString().slice(2, 10).replace(/-/g, "")}-${String(l.recetteId).padStart(3, "0")}`,
        dlc: ajouterJours(fab, l.recette.dlcJours),
      })),
  }));
}

export { versDate };
