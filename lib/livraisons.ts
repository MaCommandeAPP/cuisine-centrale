import { db } from "./db";
import { versDate, ajouterJours } from "./dates";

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

// Établissements à livrer à une date : au moins une commande reçue avec des portions
async function etablissementsALivrer(date: Date) {
  const cmds = await db.commande.findMany({
    where: { date, statut: { in: [...STATUTS_A_LIVRER] }, lignes: { some: { quantite: { gt: 0 } } } },
    select: { etablissementId: true },
  });
  return new Set(cmds.map((c) => c.etablissementId));
}

// Prépare (ou met à jour) le plan de livraison d'une date à partir des tournées types.
// Idempotent : n'écrase ni les déplacements faits à la main ni les arrêts déjà livrés.
export async function preparerLivraisons(date: Date) {
  const tournees = await db.tournee.findMany({ where: { actif: true } });
  for (const t of tournees) {
    await db.tourneeJour.upsert({
      where: { date_tourneeId: { date, tourneeId: t.id } },
      update: {},
      create: { date, tourneeId: t.id, chauffeurId: t.chauffeurId, vehiculeId: t.vehiculeId, heureDepart: t.heureDepart },
    });
  }
  const aLivrer = await etablissementsALivrer(date);
  const jours = await db.tourneeJour.findMany({ where: { date }, include: { arrets: true } });
  const dejaPlaces = new Set(jours.flatMap((j) => j.arrets.map((a) => a.etablissementId)));
  // Arrêts devenus sans objet (commande annulée) et pas encore livrés
  const obsoletes = jours.flatMap((j) => j.arrets).filter((a) => !aLivrer.has(a.etablissementId) && !a.livreLe).map((a) => a.id);
  if (obsoletes.length) await db.arretLivraison.deleteMany({ where: { id: { in: obsoletes } } });
  // Nouveaux établissements : dans leur tournée type, à leur rang habituel
  const nouveaux = await db.etablissement.findMany({ where: { id: { in: [...aLivrer].filter((id) => !dejaPlaces.has(id)) }, tourneeId: { not: null } } });
  for (const e of nouveaux) {
    const jour = jours.find((j) => j.tourneeId === e.tourneeId);
    if (!jour || jour.statut === "TERMINEE") continue;
    await db.arretLivraison.create({ data: { tourneeJourId: jour.id, etablissementId: e.id, ordre: e.ordreTournee * 10 } });
  }
}

export type PortionsArret = { midi: number; soir: number; total: number };

// Plan complet d'une date : tournées du jour, arrêts ordonnés avec portions et horaires, établissements à affecter
export async function planLivraisons(date: Date) {
  await preparerLivraisons(date);
  const [jours, commandes, chauffeurs, vehicules] = await Promise.all([
    db.tourneeJour.findMany({
      where: { date, tournee: { actif: true } },
      include: { tournee: true, chauffeur: true, vehicule: true, arrets: { include: { etablissement: true }, orderBy: [{ ordre: "asc" }, { id: "asc" }] } },
      orderBy: { tournee: { nom: "asc" } },
    }),
    db.commande.findMany({ where: { date, statut: { in: [...STATUTS_A_LIVRER] } }, include: { lignes: true, etablissement: true } }),
    db.chauffeur.findMany({ where: { actif: true }, orderBy: { nom: "asc" } }),
    db.vehicule.findMany({ where: { actif: true }, orderBy: { nom: "asc" } }),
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
    .filter((c) => (portions.get(c.etablissementId)?.total ?? 0) > 0 && !places.has(c.etablissementId) && !vus.has(c.etablissementId) && vus.add(c.etablissementId))
    .map((c) => ({ etablissement: c.etablissement, portions: portions.get(c.etablissementId)! }));

  const tournees = jours.map((j) => {
    const arrets = j.arrets.map((a, i) => ({
      ...a,
      portions: portions.get(a.etablissementId) ?? { midi: 0, soir: 0, total: 0 },
      heurePrevue: heurePrevue(j.heureDepart, i, j.tournee.dureeTrajet, j.tournee.dureeArret),
      alerteTemperature: a.temperature !== null && a.temperature > TEMPERATURE_MAX,
    }));
    const fin = arrets.length ? heureAjoutee(arrets[arrets.length - 1].heurePrevue, j.tournee.dureeArret + j.tournee.dureeTrajet) : j.heureDepart;
    return {
      ...j, arrets, retourPrevu: fin,
      livres: arrets.filter((a) => a.livreLe).length,
      portions: arrets.reduce((s, a) => s + a.portions.total, 0),
      reserves: arrets.filter((a) => a.reserves || a.alerteTemperature).length,
    };
  });

  // Conflits : même chauffeur ou même véhicule sur deux tournées dont les créneaux se chevauchent
  const conflits: string[] = [];
  const actives = tournees.filter((t) => t.arrets.length);
  for (let i = 0; i < actives.length; i++) for (let k = i + 1; k < actives.length; k++) {
    const a = actives[i], b = actives[k];
    const chevauche = a.heureDepart < b.retourPrevu && b.heureDepart < a.retourPrevu;
    if (!chevauche) continue;
    if (a.chauffeurId && a.chauffeurId === b.chauffeurId) conflits.push(`${a.chauffeur?.nom} est affecté à « ${a.tournee.nom} » et « ${b.tournee.nom} » sur des horaires qui se chevauchent.`);
    if (a.vehiculeId && a.vehiculeId === b.vehiculeId) conflits.push(`Le véhicule ${a.vehicule?.nom} est affecté à « ${a.tournee.nom} » et « ${b.tournee.nom} » sur des horaires qui se chevauchent.`);
  }
  for (const t of actives) {
    if (!t.chauffeurId) conflits.push(`« ${t.tournee.nom} » n'a pas de chauffeur.`);
    if (!t.vehiculeId) conflits.push(`« ${t.tournee.nom} » n'a pas de véhicule.`);
  }
  return { tournees, aAffecter, chauffeurs, vehicules, conflits };
}

// Lignes du bon de livraison d'un établissement pour une date (midi et soir)
export async function lignesBonLivraison(date: Date, etablissementId: number) {
  const cmds = await db.commande.findMany({
    where: { date, etablissementId, statut: { in: [...STATUTS_A_LIVRER] } },
    include: { lignes: { where: { quantite: { gt: 0 } }, include: { recette: true, typeConvive: true } } },
    orderBy: { repas: "asc" },
  });
  const fab = ajouterJours(date, -1);
  return cmds.map((c) => ({
    repas: c.repas,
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
