import { db } from "./db";
import { matriceTrajets, type Point } from "./geo";
import { optimiserTournees, optimiserOrdre, evaluer } from "./optimisation";
import { etablissementsALivrer, preparerLivraisons, heureAjoutee, joursConsommes, STATUTS_A_LIVRER, depotCuisine } from "./livraisons";

export const COULEURS_TOURNEES = ["#0f766e", "#2563eb", "#c2410c", "#7c3aed", "#be185d", "#4d7c0f", "#0369a1", "#b45309", "#475569", "#15803d"];
const minutesDe = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

export type EtapeProposee = { etablissementId: number; nom: string; adresse: string | null; lat: number; lon: number; arrivee: string; limite: string | null; dureeArret: number; fenetre: string | null };

// Horaires de réception d'un établissement, en clair : « 15:00 – 18:00, fermé 16:00 – 16:30 »
export function fenetreLisible(e: { livrerApres: string | null; livrerAvant: string | null; fermeDebut: string | null; fermeFin: string | null }) {
  const plage = e.livrerApres && e.livrerAvant ? `${e.livrerApres} – ${e.livrerAvant}` : e.livrerApres ? `à partir de ${e.livrerApres}` : e.livrerAvant ? `avant ${e.livrerAvant}` : "";
  const pause = e.fermeDebut && e.fermeFin ? `fermé ${e.fermeDebut} – ${e.fermeFin}` : "";
  return [plage, pause].filter(Boolean).join(", ") || null;
}
export type TourneeProposee = { tourneeId: number | null; nom: string; couleur: string; etapes: EtapeProposee[]; duree: number; km: number; retour: string; faisable: boolean; portions: number | null };

// Proposition de tournées optimisées.
// mode "jour" : établissements à livrer à cette date (tournées pas encore parties) ; mode "types" : tous les établissements actifs.
// tourneeId : optimise seulement l'ordre de passage de cette tournée (mêmes arrêts) ; sinon répartit tous les arrêts entre les tournées.
// visibles : limite aux clients de la personne (codes de gestion) ; null = tous
// cuisineId : tournées, véhicules et clients de cette cuisine centrale, au départ de son adresse (undefined : toutes)
export async function proposerTournees(mode: "jour" | "types", date: Date, heureDepart: string, sansPeage = false, tourneeId: number | null = null, visibles: Set<number> | null = null, cuisineId?: number | null) {
  const { prm, point: cuisine } = await depotCuisine(cuisineId);
  const parCuisine = cuisineId === undefined ? {} : { cuisineId };
  const dureeMax = prm?.dureeMaxTournee ?? 420;
  const tournees = await db.tournee.findMany({ where: { actif: true, ...parCuisine }, orderBy: { nom: "asc" } });
  let etabs: { id: number; nom: string; adresse: string | null; latitude: number | null; longitude: number | null; dureeArret: number; livrerAvant: string | null; livrerApres: string | null; fermeDebut: string | null; fermeFin: string | null; tourneeId: number | null }[] = [];
  let actuel = new Map<number, number>(); // établissement → tournée actuelle
  let bloques: string[] = [];
  if (mode === "types") {
    etabs = await db.etablissement.findMany({ where: { actif: true, ...parCuisine }, orderBy: { nom: "asc" } });
    actuel = new Map(etabs.filter((e) => e.tourneeId).map((e) => [e.id, e.tourneeId!]));
  } else {
    await preparerLivraisons(date);
    const ids = await etablissementsALivrer(date);
    const jours = await db.tourneeJour.findMany({ where: { date }, include: { arrets: true, tournee: true } });
    const partis = new Set(jours.filter((j) => j.statut !== "PREVUE").flatMap((j) => j.arrets.map((a) => a.etablissementId)));
    bloques = jours.filter((j) => j.statut !== "PREVUE" && j.arrets.length).map((j) => j.tournee.nom);
    for (const j of jours) for (const a of j.arrets) actuel.set(a.etablissementId, j.tourneeId);
    etabs = await db.etablissement.findMany({ where: { id: { in: [...ids].filter((i) => !partis.has(i)) }, ...parCuisine }, orderBy: { nom: "asc" } });
  }
  if (visibles) etabs = etabs.filter((e) => visibles.has(e.id));
  if (tourneeId) etabs = etabs.filter((e) => actuel.get(e.id) === tourneeId);
  const sansPosition = etabs.filter((e) => e.latitude === null || e.longitude === null);
  const clientsEtab = etabs.filter((e) => e.latitude !== null && e.longitude !== null);
  let capacitePortions: number | null = null;
  const vide = { cuisine, dureeMax, propositions: [] as TourneeProposee[], sansPosition, bloques, source: "ESTIMATION" as string, sansPeage, avant: null as null | { duree: number; km: number; nb: number }, tournees };
  if (!cuisine || !clientsEtab.length) return vide;
  const depart = minutesDe(heureDepart);
  const points = [cuisine, ...clientsEtab.map((e) => ({ lat: e.latitude!, lon: e.longitude! }))];
  const m = await matriceTrajets(points, prm!.routage, prm!.vitesseMoyenne, sansPeage);
  // Chargement (plan d'un jour) : portions commandées par établissement, capacité du plus grand véhicule actif
  let demandes: Map<number, number> | null = null, capacite: number | null = null;
  if (mode === "jour") {
    const cmds = await db.commande.findMany({ where: { date: { in: await joursConsommes(date) }, etablissementId: { in: clientsEtab.map((e) => e.id) }, statut: { in: [...STATUTS_A_LIVRER] } }, include: { lignes: { select: { quantite: true } } } });
    demandes = new Map();
    for (const c of cmds) demandes.set(c.etablissementId, (demandes.get(c.etablissementId) ?? 0) + c.lignes.reduce((s2, l) => s2 + l.quantite, 0));
    const v = await db.vehicule.aggregate({ where: { actif: true, ...parCuisine }, _max: { capacite: true } });
    capacite = v._max.capacite ? v._max.capacite * (prm!.portionsParConteneur ?? 50) : null;
  }
  const rel = (h: string | null) => (h ? minutesDe(h) - depart : null);
  const clients = clientsEtab.map((e) => ({
    id: e.id, arret: e.dureeArret, limite: rel(e.livrerAvant), demande: demandes?.get(e.id) ?? 0, ouverture: rel(e.livrerApres),
    pause: e.fermeDebut && e.fermeFin ? [rel(e.fermeDebut)!, rel(e.fermeFin)!] as [number, number] : null,
  }));
  // Ordre de passage actuel (pour l'optimisation d'une seule tournée et la comparaison)
  const ordreActuel = mode === "types"
    ? await db.etablissement.findMany({ where: { id: { in: clientsEtab.map((e) => e.id) } }, select: { id: true, ordreTournee: true } })
    : await db.arretLivraison.findMany({ where: { tourneeJour: { date }, etablissementId: { in: clientsEtab.map((e) => e.id) } }, select: { etablissementId: true, ordre: true } });
  const rg = new Map(ordreActuel.map((o) => ("id" in o ? [o.id, o.ordreTournee] : [o.etablissementId, o.ordre])));
  const parOrdre = (g: number[]) => g.slice().sort((a, b) => (rg.get(clientsEtab[a - 1].id) ?? 0) - (rg.get(clientsEtab[b - 1].id) ?? 0));
  const routes = tourneeId
    ? [optimiserOrdre(parOrdre(clientsEtab.map((_, i) => i + 1)), clients, m.minutes, m.km, dureeMax, mode === "jour" ? capacite : null)]
    : optimiserTournees(clients, m.minutes, m.km, dureeMax, capacite);

  // Rattache chaque tournée proposée à la tournée existante qui en contient le plus d'arrêts
  const prises = new Set<number>();
  const appariement = routes.map((r) => {
    const votes = new Map<number, number>();
    for (const i of r.clients) { const t = actuel.get(clientsEtab[i - 1].id); if (t) votes.set(t, (votes.get(t) ?? 0) + 1); }
    return [...votes.entries()].sort((a, b) => b[1] - a[1]);
  });
  const choix: (number | null)[] = routes.map(() => null);
  const ordre = routes.map((_, i) => i).sort((a, b) => (appariement[b][0]?.[1] ?? 0) - (appariement[a][0]?.[1] ?? 0));
  for (const i of ordre) { const t = appariement[i].find(([id]) => !prises.has(id) && tournees.some((x) => x.id === id)); if (t) { choix[i] = t[0]; prises.add(t[0]); } }
  for (let i = 0; i < routes.length; i++) if (choix[i] === null) { const t = tournees.find((x) => !prises.has(x.id)); if (t) { choix[i] = t.id; prises.add(t.id); } }
  let n = tournees.length;
  const propositions: TourneeProposee[] = routes.map((r, i) => {
    const t = tournees.find((x) => x.id === choix[i]);
    return {
      tourneeId: t?.id ?? null, nom: t?.nom ?? `Tournée ${++n}`, couleur: t?.couleur ?? COULEURS_TOURNEES[i % COULEURS_TOURNEES.length],
      etapes: r.clients.map((c, k) => { const e = clientsEtab[c - 1]; return { etablissementId: e.id, nom: e.nom, adresse: e.adresse, lat: e.latitude!, lon: e.longitude!, arrivee: heureAjoutee(heureDepart, r.eval.arrivees[k]), limite: e.livrerAvant, dureeArret: e.dureeArret, fenetre: fenetreLisible(e) }; }),
      duree: r.eval.duree, km: r.eval.km, retour: heureAjoutee(heureDepart, r.eval.duree), faisable: r.eval.faisable, portions: demandes ? r.eval.charge : null,
    };
  }).sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true }));

  // Situation actuelle, pour comparer (mêmes temps de trajet, ordre actuel)
  let avant: { duree: number; km: number; nb: number } | null = null;
  const groupes = new Map<number, number[]>();
  for (const [i, e] of clientsEtab.entries()) { const t = actuel.get(e.id); if (t) groupes.set(t, [...(groupes.get(t) ?? []), i + 1]); }
  if (groupes.size && [...groupes.values()].reduce((s, g) => s + g.length, 0) === clientsEtab.length) {
    let duree = 0, km = 0;
    for (const g of groupes.values()) {
      const e = evaluer(parOrdre(g), clients, m.minutes, m.km, dureeMax);
      duree += e.duree; km += e.km;
    }
    avant = { duree, km, nb: groupes.size };
  }
  capacitePortions = capacite;
  return { ...vide, propositions, source: m.source, avant, capacitePortions, sansPeage };
}
