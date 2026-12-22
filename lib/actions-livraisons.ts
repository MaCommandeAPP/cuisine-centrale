"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import { idsClientsVisibles, filtreCuisine, cuisinePourCreation, perimetreLivraisons } from "./contexte";
import { exigerRole, peutModifier, hacherMotDePasse, motDePasseValide, type UtilisateurConnecte, modifierDroit } from "./auth";
import { versDate } from "./dates";
import { randomBytes } from "node:crypto";
import { geocoder } from "./geo";
import { proposerTournees, COULEURS_TOURNEES } from "./assistant-tournees";
import { estimerRetard, mesurerImpactReel, TYPES_INCIDENT } from "./incidents";
import { solutionsTournees, appliquerSolutionTournees } from "./solutions-tournees";
import { parametresHaccp, ouvrirNonConformite } from "./haccp";
import { joursConsommesTournee } from "./livraisons";
import { espaceCuisine } from "./stock";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;
const ent = (f: FormData, k: string) => { const n = parseInt(txt(f, k), 10); return Number.isFinite(n) ? n : null; };
const dec = (f: FormData, k: string) => { const v = txt(f, k).replace(",", "."); if (!v) return null; const n = Number(v); return Number.isFinite(n) ? n : NaN; };
const heure = (v: string, def: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : def);
const err = (chemin: string, m: string): never => redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}erreur=${encodeURIComponent(m)}`);

function rafraichir() {
  revalidatePath("/livraisons");
  revalidatePath("/chauffeur", "layout");
  revalidatePath("/");
}

// ---------- Référentiels ----------
/** Vérifie qu'un véhicule, un chauffeur ou une tournée existant appartient à une cuisine visible par la personne. */
async function exigerDeMaCuisine(u: UtilisateurConnecte, modele: "vehicule" | "chauffeur" | "tournee", id: number, retour: string) {
  const where = { id, ...(await filtreCuisine(u)) };
  const ok = modele === "vehicule" ? await db.vehicule.findFirst({ where, select: { id: true } })
    : modele === "chauffeur" ? await db.chauffeur.findFirst({ where, select: { id: true } })
    : await db.tournee.findFirst({ where, select: { id: true } });
  if (!ok) err(retour, "Élément d'une autre cuisine centrale.");
}

export async function enregistrerVehicule(f: FormData) {
  const u = await modifierDroit("livraisons");
  const id = ent(f, "id");
  if (id) await exigerDeMaCuisine(u, "vehicule", id, "/admin/vehicules");
  const m = (k: string, max: number) => { const n = dec(f, k); return n !== null && Number.isFinite(n) && n > 0 && n <= max ? n : null; };
  const data = {
    nom: txt(f, "nom"), immatriculation: txt(f, "immatriculation").toUpperCase(), type: txt(f, "type") || "Frigorifique", capacite: ent(f, "capacite"), actif: !id || f.get("actif") === "on",
    marque: opt(f, "marque"), modele: opt(f, "modele"), configuration: opt(f, "configuration"),
    longueurUtile: m("longueurUtile", 15), largeurUtile: m("largeurUtile", 3), hauteurUtile: m("hauteurUtile", 4), chargeUtile: ent(f, "chargeUtile"),
    energie: ["GAZOLE", "ESSENCE", "GNV", "ELECTRIQUE"].includes(txt(f, "energie")) ? txt(f, "energie") : "GAZOLE",
    autonomieKm: txt(f, "energie") === "ELECTRIQUE" ? ent(f, "autonomieKm") : null,
  };
  if (!data.nom || !data.immatriculation) err("/admin/vehicules", "Nom et immatriculation obligatoires.");
  try {
    if (id) await db.vehicule.update({ where: { id }, data }); else await db.vehicule.create({ data: { ...data, cuisineId: await cuisinePourCreation(u, ent(f, "cuisineId")) } });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") err("/admin/vehicules", "Cette immatriculation existe déjà.");
    throw e;
  }
  revalidatePath("/admin/vehicules");
  redirect("/admin/vehicules?ok=1");
}

// Un chauffeur peut avoir un compte (rôle Chauffeur) pour son espace sur téléphone
export async function enregistrerChauffeur(f: FormData) {
  const u = await modifierDroit("livraisons");
  const id = ent(f, "id");
  const retour = "/admin/chauffeurs";
  if (id) await exigerDeMaCuisine(u, "chauffeur", id, retour);
  const email = txt(f, "email").toLowerCase();
  const mdp = txt(f, "motDePasse");
  const data = { nom: txt(f, "nom"), telephone: opt(f, "telephone"), permis: opt(f, "permis"), vehiculeId: ent(f, "vehiculeId"), actif: !id || f.get("actif") === "on" };
  if (!data.nom) err(retour, "Le nom est obligatoire.");
  if (mdp) { const pb = motDePasseValide(mdp); if (pb) err(retour, pb); }
  const existant = id ? await db.chauffeur.findUnique({ where: { id }, include: { utilisateur: true } }) : null;
  let utilisateurId = existant?.utilisateurId ?? null;
  let nouveauQr: number | null = null;
  try {
    if (email) {
      if (utilisateurId) {
        await db.utilisateur.update({ where: { id: utilisateurId }, data: { email, nom: data.nom, actif: data.actif, ...(mdp ? { motDePasse: await hacherMotDePasse(mdp) } : {}) } });
        if (mdp || !data.actif) await db.session.deleteMany({ where: { utilisateurId } });
      } else {
        if (!mdp) err(retour, "Indiquez un mot de passe provisoire pour créer l'accès du chauffeur.");
        utilisateurId = (await db.utilisateur.create({ data: { email, nom: data.nom, role: "CHAUFFEUR", motDePasse: await hacherMotDePasse(mdp) } })).id;
      }
    } else if (utilisateurId && (!existant?.utilisateur?.email.endsWith("@qr.local") || !data.actif)) {
      // Adresse retirée (ou chauffeur désactivé) : le compte est désactivé. Un compte créé par QR code reste actif.
      await db.utilisateur.update({ where: { id: utilisateurId }, data: { actif: false } });
      await db.session.deleteMany({ where: { utilisateurId } });
    }
    if (id) await db.chauffeur.update({ where: { id }, data: { ...data, utilisateurId: email ? utilisateurId : existant?.utilisateurId ?? null } });
    else {
      // Création : le QR code du téléphone est créé tout de suite (case cochée par défaut), puis on l'affiche à imprimer
      const qr = f.get("qr") === "on";
      const c = await db.chauffeur.create({ data: { ...data, utilisateurId, cuisineId: await cuisinePourCreation(u, ent(f, "cuisineId")), ...(qr ? { jetonAcces: randomBytes(24).toString("base64url") } : {}) } });
      if (qr) nouveauQr = c.id;
    }
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") err(retour, "Cette adresse e-mail est déjà utilisée par un autre compte.");
    throw e;
  }
  revalidatePath(retour);
  if (nouveauQr) redirect(`/admin/chauffeurs/${nouveauQr}/qr?cree=1`);
  redirect(`${retour}?ok=1`);
}

export async function enregistrerTournee(f: FormData) {
  const u = await modifierDroit("livraisons");
  const id = ent(f, "id");
  if (id) await exigerDeMaCuisine(u, "tournee", id, "/admin/tournees");
  const data = {
    nom: txt(f, "nom"), couleur: /^#[0-9a-f]{6}$/i.test(txt(f, "couleur")) ? txt(f, "couleur") : "#0f766e",
    heureDepart: heure(txt(f, "heureDepart"), "07:00"), dureeArret: ent(f, "dureeArret") ?? 10, dureeTrajet: ent(f, "dureeTrajet") ?? 15, sansPeage: f.get("sansPeage") === "on",
    vehiculeId: ent(f, "vehiculeId"), chauffeurId: ent(f, "chauffeurId"), actif: !id || f.get("actif") === "on",
  };
  if (!data.nom) err(id ? `/admin/tournees/${id}` : "/admin/tournees", "Le nom est obligatoire.");
  let tid = id;
  try {
    if (id) await db.tournee.update({ where: { id }, data });
    else tid = (await db.tournee.create({ data: { ...data, cuisineId: await cuisinePourCreation(u, ent(f, "cuisineId")) } })).id;
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") err("/admin/tournees", "Une tournée de cette cuisine porte déjà ce nom.");
    throw e;
  }
  revalidatePath("/admin/tournees");
  redirect(`/admin/tournees/${tid}?ok=1`);
}

// Ordre de passage d'une tournée type (glisser-déposer)
export async function ordonnerTournee(tourneeId: number, etablissementIds: number[]) {
  const u = await modifierDroit("livraisons");
  // Compte limité à ses codes : il ne range que ses clients, les autres restent dans la tournée
  const visibles = await idsClientsVisibles(u);
  if (visibles) etablissementIds = etablissementIds.filter((id) => visibles.has(id));
  await db.$transaction([
    db.etablissement.updateMany({ where: { tourneeId, id: { notIn: etablissementIds, ...(visibles ? { in: [...visibles] } : {}) } }, data: { tourneeId: null, ordreTournee: 0 } }),
    ...etablissementIds.map((id, i) => db.etablissement.update({ where: { id }, data: { tourneeId, ordreTournee: i + 1 } })),
  ]);
  revalidatePath(`/admin/tournees/${tourneeId}`);
  revalidatePath("/admin/tournees");
}

// ---------- Plan de livraison du jour ----------
// Déplace un établissement dans une tournée du jour, à une position donnée (null = retirer de toute tournée)
export async function deplacerArret(dateISO: string, etablissementId: number, tourneeJourId: number | null, position: number) {
  const u = await modifierDroit("livraisons");
  const visibles = await idsClientsVisibles(u);
  if (visibles && !visibles.has(etablissementId)) return { erreur: "Ce client n'est pas rattaché à vos codes de gestion." };
  const date = versDate(dateISO);
  const actuel = await db.arretLivraison.findFirst({ where: { etablissementId, tourneeJour: { date } } });
  if (actuel?.livreLe) return { erreur: "Cet établissement est déjà livré." };
  if (tourneeJourId) {
    const cible = await db.tourneeJour.findUnique({ where: { id: tourneeJourId } });
    if (!cible || cible.date.getTime() !== date.getTime()) return { erreur: "Tournée introuvable." };
    if (cible.statut === "TERMINEE") return { erreur: "Cette tournée est terminée." };
  }
  await db.$transaction(async (tx) => {
    if (actuel) await tx.arretLivraison.delete({ where: { id: actuel.id } });
    if (!tourneeJourId) return;
    const autres = await tx.arretLivraison.findMany({ where: { tourneeJourId }, orderBy: [{ ordre: "asc" }, { id: "asc" }] });
    const ids = autres.map((a) => a.etablissementId);
    ids.splice(Math.max(0, Math.min(position, ids.length)), 0, etablissementId);
    for (const [i, eid] of ids.entries()) {
      const a = autres.find((x) => x.etablissementId === eid);
      if (a) await tx.arretLivraison.update({ where: { id: a.id }, data: { ordre: (i + 1) * 10 } });
      else await tx.arretLivraison.create({ data: { tourneeJourId, etablissementId: eid, ordre: (i + 1) * 10 } });
    }
  });
  rafraichir();
  return { ok: true };
}

export async function affecterTourneeJour(f: FormData) {
  await modifierDroit("livraisons");
  const id = ent(f, "id")!;
  const tj = await db.tourneeJour.findUnique({ where: { id } });
  if (!tj) return;
  await db.tourneeJour.update({
    where: { id },
    data: { chauffeurId: ent(f, "chauffeurId"), vehiculeId: ent(f, "vehiculeId"), heureDepart: heure(txt(f, "heureDepart"), tj.heureDepart) },
  });
  rafraichir();
}

// Remet l'ordre de passage de la tournée type (annule les changements du jour)
export async function reinitialiserTourneeJour(f: FormData) {
  await modifierDroit("livraisons");
  const id = ent(f, "id")!;
  const tj = await db.tourneeJour.findUnique({ where: { id }, include: { arrets: { include: { etablissement: true } } } });
  if (!tj || tj.statut !== "PREVUE") return;
  await db.$transaction([
    db.arretLivraison.deleteMany({ where: { tourneeJourId: id, livreLe: null, etablissement: { tourneeId: { not: tj.tourneeId } } } }),
    ...tj.arrets.filter((a) => a.etablissement.tourneeId === tj.tourneeId).map((a) => db.arretLivraison.update({ where: { id: a.id }, data: { ordre: a.etablissement.ordreTournee * 10 } })),
  ]);
  rafraichir();
}

// ---------- Espace chauffeur ----------
async function tourneeAutorisee(u: UtilisateurConnecte, tourneeJourId: number) {
  const tj = await db.tourneeJour.findUnique({ where: { id: tourneeJourId }, include: { chauffeur: true, arrets: true, tournee: { select: { cuisineId: true } } } });
  if (!tj) redirect("/chauffeur");
  if (u.role === "CHAUFFEUR" && tj.chauffeur?.utilisateurId !== u.id) redirect("/chauffeur");
  // Équipe : seuls les comptes qui ont le droit Livraisons peuvent agir à la place d'un chauffeur
  if (u.role !== "CHAUFFEUR" && !peutModifier(u, "livraisons")) redirect("/");
  // Équipe : seulement les tournées de sa cuisine centrale
  if (u.role !== "CHAUFFEUR") { const f = (await perimetreLivraisons(u)).filtre; if ("cuisineId" in f && tj.tournee.cuisineId !== f.cuisineId) redirect("/"); }
  return tj;
}

export async function demarrerTournee(f: FormData) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE", "DIRECTEUR");
  const id = ent(f, "id")!;
  const tj = await tourneeAutorisee(u, id);
  const retour = `/chauffeur/${id}`;
  const t = dec(f, "tempDepart");
  if (t === null || Number.isNaN(t) || t < -30 || t > 30) err(retour, "Indiquez la température du caisson au départ (en °C).");
  if (tj.statut !== "PREVUE") redirect(retour);
  await db.tourneeJour.update({ where: { id }, data: { statut: "EN_COURS", departLe: new Date(), tempDepart: t } });
  if (t !== null && !Number.isNaN(t)) {
    // HACCP de la cuisine centrale d'où part la tournée
    const espace = espaceCuisine(tj.tournee.cuisineId);
    const ph = await parametresHaccp(espace);
    if (t > ph.tLivraisonMax) await ouvrirNonConformite(espace, "LIVRAISON", `Caisson à ${t} °C au départ de la tournée (seuil ${ph.tLivraisonMax} °C)`, null, u.nom, `tournee:${id}`);
  }
  // Les commandes des établissements de la tournée partent en livraison (repas consommés le lendemain, ou jusqu'à la livraison suivante)
  await db.commande.updateMany({
    where: { date: { in: await joursConsommesTournee(tj.date) }, etablissementId: { in: tj.arrets.map((a) => a.etablissementId) }, statut: { in: ["ENVOYEE", "VERROUILLEE", "EN_PRODUCTION", "PREPAREE"] } },
    data: { statut: "EN_LIVRAISON" },
  });
  rafraichir();
  redirect(retour);
}

export async function signalerArrivee(f: FormData) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE", "DIRECTEUR");
  const arret = await db.arretLivraison.findUnique({ where: { id: ent(f, "arretId")! } });
  if (!arret) redirect("/chauffeur");
  await tourneeAutorisee(u, arret.tourneeJourId);
  if (!arret.arriveeLe) { await db.arretLivraison.update({ where: { id: arret.id }, data: { arriveeLe: new Date() } }); await mesurerImpactReel(arret.id); }
  rafraichir();
  redirect(`/chauffeur/${arret.tourneeJourId}#arret-${arret.id}`);
}

export async function validerLivraison(f: FormData) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE", "DIRECTEUR");
  const arret = await db.arretLivraison.findUnique({ where: { id: ent(f, "arretId")! } });
  if (!arret) redirect("/chauffeur");
  const tj = await tourneeAutorisee(u, arret.tourneeJourId);
  const retour = `/chauffeur/${tj.id}`;
  if (tj.statut === "PREVUE") err(retour, "Démarrez d'abord la tournée.");
  const t = dec(f, "temperature");
  if (t === null || Number.isNaN(t) || t < -30 || t > 30) err(`${retour}?arret=${arret.id}`, "Indiquez la température des produits à la livraison (en °C).");
  const receptionnaire = txt(f, "receptionnaire");
  if (!receptionnaire) err(`${retour}?arret=${arret.id}`, "Indiquez le nom de la personne qui réceptionne.");
  const maintenant = new Date();
  if (!arret.arriveeLe) await mesurerImpactReel(arret.id, maintenant);
  await db.arretLivraison.update({
    where: { id: arret.id },
    data: { temperature: t, receptionnaire, reserves: opt(f, "reserves"), livreLe: arret.livreLe ?? maintenant, arriveeLe: arret.arriveeLe ?? maintenant },
  });
  // HACCP : livraison au-dessus du seuil de la liaison froide → non-conformité
  const espace = espaceCuisine(tj.tournee.cuisineId);
  const ph = await parametresHaccp(espace);
  if (t! > ph.tLivraisonMax) {
    const etab = await db.etablissement.findUnique({ where: { id: arret.etablissementId } });
    await ouvrirNonConformite(espace, "LIVRAISON", `Livraison à ${t} °C chez ${etab?.nom ?? "un établissement"} (seuil ${ph.tLivraisonMax} °C)`, opt(f, "reserves"), u.nom, `arret:${arret.id}`);
  }
  await db.commande.updateMany({
    where: { date: { in: await joursConsommesTournee(tj.date) }, etablissementId: arret.etablissementId, statut: { in: ["ENVOYEE", "VERROUILLEE", "EN_PRODUCTION", "PREPAREE", "EN_LIVRAISON"] } },
    data: { statut: "LIVREE" },
  });
  rafraichir();
  redirect(`${retour}?livre=${arret.id}`);
}

export async function terminerTournee(f: FormData) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE", "DIRECTEUR");
  const id = ent(f, "id")!;
  const tj = await tourneeAutorisee(u, id);
  if (tj.arrets.some((a) => !a.livreLe)) err(`/chauffeur/${id}`, "Tous les arrêts doivent être livrés avant de terminer la tournée.");
  await db.tourneeJour.update({ where: { id }, data: { statut: "TERMINEE", retourLe: new Date() } });
  await db.incidentTournee.updateMany({ where: { tourneeJourId: id, resoluLe: null }, data: { resoluLe: new Date() } });
  rafraichir();
  redirect(`/chauffeur/${id}?terminee=1`);
}

// ---------- Solutions proposées pour les tournées qui ne tiennent pas ----------
export async function appliquerSolution(f: FormData) {
  const u = await modifierDroit("livraisons");
  const dateISO = txt(f, "date");
  const demande = txt(f, "retour");
  const retour = demande.startsWith("/livraisons") ? demande : `/livraisons?date=${dateISO}`;
  // Les réorganisations touchent toutes les tournées d'une cuisine : réservées à qui gère toute la cuisine
  const per = await perimetreLivraisons(u);
  if (per.visibles) err(retour, "Réorganisation réservée à la cuisine centrale (ouvrez son code de gestion).");
  const date = versDate(dateISO);
  const { solutions } = await solutionsTournees(date, undefined, per.filtre);
  const s = solutions[ent(f, "index") ?? -1];
  if (!s || s.titre !== txt(f, "titre")) err(retour, "Le plan a changé entre-temps : vérifiez les nouvelles solutions proposées.");
  try { await appliquerSolutionTournees(date, s!); } catch { err(retour, "Une tournée concernée est déjà partie : solution non appliquée."); }
  rafraichir();
  redirect(`${retour}${retour.includes("?") ? "&" : "?"}solution=1`);
}

// ---------- Problèmes sur la route ----------
export async function signalerIncident(f: FormData) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE", "DIRECTEUR");
  const id = ent(f, "id")!;
  const tj = await tourneeAutorisee(u, id);
  const retour = `/chauffeur/${id}`;
  if (tj.statut !== "EN_COURS") err(retour, "La tournée n'est pas en cours.");
  const type = txt(f, "type");
  if (!TYPES_INCIDENT[type]) err(retour, "Choisissez le type de problème.");
  const declare = ent(f, "retardDeclare");
  const lat = dec(f, "latitude"), lon = dec(f, "longitude");
  const position = lat !== null && lon !== null && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
  const est = await estimerRetard(id, type, declare !== null && declare >= 0 && declare <= 600 ? declare : null, position);
  // Un nouveau signalement remplace le précédent (mise à jour de la situation)
  await db.incidentTournee.updateMany({ where: { tourneeJourId: id, resoluLe: null }, data: { resoluLe: new Date() } });
  await db.incidentTournee.create({ data: { tourneeJourId: id, type, message: opt(f, "message"), latitude: position?.lat, longitude: position?.lon, retardDeclare: declare, ...est } });
  if (position) await db.tourneeJour.update({ where: { id }, data: { positionLat: position.lat, positionLon: position.lon, positionLe: new Date() } });
  rafraichir();
  redirect(`${retour}?incident=1`);
}

export async function resoudreIncident(f: FormData) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE", "DIRECTEUR");
  const inc = await db.incidentTournee.findUnique({ where: { id: ent(f, "incidentId")! } });
  if (!inc) redirect("/");
  await tourneeAutorisee(u, inc.tourneeJourId);
  await db.incidentTournee.update({ where: { id: inc.id }, data: { resoluLe: new Date() } });
  rafraichir();
  redirect(txt(f, "retour").startsWith("/") ? txt(f, "retour") : `/chauffeur/${inc.tourneeJourId}`);
}

// ---------- Assistant de tournées ----------
// Géolocalise la cuisine et les établissements qui ont une adresse mais pas encore de position
export async function geolocaliserAdresses(f: FormData) {
  const u = await modifierDroit("livraisons");
  const retour = txt(f, "retour") || "/livraisons/assistant";
  // Position de la cuisine de travail (ses propres réglages s'ils existent, sinon les réglages communs)
  const { cuisine } = await perimetreLivraisons(u);
  const propres = cuisine ? await db.parametres.findUnique({ where: { siteId: cuisine } }) : null;
  const prm = propres ?? await db.parametres.findUnique({ where: { id: 1 } });
  let ok = 0, echecs: string[] = [];
  if (prm?.adresse && prm.latitude === null) {
    const g = await geocoder(prm.adresse);
    if (g) { await db.parametres.update({ where: { id: prm.id }, data: { latitude: g.lat, longitude: g.lon } }); ok++; } else echecs.push("la cuisine");
  }
  const etabs = await db.etablissement.findMany({ where: { actif: true, adresse: { not: null }, OR: [{ latitude: null }, { longitude: null }] } });
  for (const e of etabs) {
    const g = await geocoder(e.adresse!);
    if (g) { await db.etablissement.update({ where: { id: e.id }, data: { latitude: g.lat, longitude: g.lon } }); ok++; } else echecs.push(e.nom);
  }
  echecs = echecs.slice(0, 8);
  revalidatePath("/livraisons", "layout");
  redirect(`${retour}${retour.includes("?") ? "&" : "?"}geo=${ok}${echecs.length ? `&echecs=${encodeURIComponent(echecs.join(", "))}` : ""}`);
}

// Applique la proposition de l'assistant : au plan du jour (mode jour) ou aux tournées types (mode types)
export async function appliquerProposition(f: FormData) {
  const u = await modifierDroit("livraisons");
  const { visibles, cuisine } = await perimetreLivraisons(u);
  const mode = txt(f, "mode") === "types" ? "types" : "jour";
  const dateISO = txt(f, "date");
  const date = versDate(dateISO);
  const depart = heure(txt(f, "heureDepart"), "14:00");
  const sansPeage = txt(f, "peage") === "sans";
  const tourneeId = ent(f, "tournee");
  const retour = `/livraisons/assistant?mode=${mode}&date=${dateISO}&depart=${depart}&peage=${sansPeage ? "sans" : "avec"}${tourneeId ? `&tournee=${tourneeId}` : ""}`;
  if (mode === "types") await modifierDroit("livraisons");
  const p = await proposerTournees(mode, date, depart, sansPeage, tourneeId, visibles, cuisine);
  if (!p.propositions.length) err(retour, "Aucune proposition à appliquer.");
  let couleur = p.tournees.length;
  const utilisees = new Set<number>();
  await db.$transaction(async (tx) => {
    for (const prop of p.propositions) {
      let tourneeId = prop.tourneeId;
      if (!tourneeId) {
        const cuisineId = cuisine ?? null;
        const nom = (await tx.tournee.findFirst({ where: { nom: prop.nom, cuisineId } })) ? `${prop.nom} (${randomBytes(2).toString("hex")})` : prop.nom;
        tourneeId = (await tx.tournee.create({ data: { nom, cuisineId, couleur: COULEURS_TOURNEES[couleur++ % COULEURS_TOURNEES.length], heureDepart: depart, sansPeage } })).id;
      } else await tx.tournee.update({ where: { id: tourneeId }, data: { sansPeage } });
      utilisees.add(tourneeId);
      const ids = prop.etapes.map((e) => e.etablissementId);
      if (mode === "types") {
        await tx.tournee.update({ where: { id: tourneeId }, data: { heureDepart: depart } });
        for (const [i, id] of ids.entries()) await tx.etablissement.update({ where: { id }, data: { tourneeId, ordreTournee: i + 1 } });
      } else {
        const tj = await tx.tourneeJour.upsert({ where: { date_tourneeId: { date, tourneeId } }, update: { heureDepart: depart }, create: { date, tourneeId, heureDepart: depart } });
        await tx.arretLivraison.deleteMany({ where: { etablissementId: { in: ids }, livreLe: null, tourneeJour: { date, statut: "PREVUE" } } });
        await tx.arretLivraison.createMany({ data: ids.map((etablissementId, i) => ({ tourneeJourId: tj.id, etablissementId, ordre: (i + 1) * 10 })) });
      }
    }
    // Tournées types devenues vides : on les garde (véhicule, chauffeur) mais sans établissement
    if (mode === "types") {
      const places = p.propositions.flatMap((x) => x.etapes.map((e) => e.etablissementId));
      await tx.etablissement.updateMany({ where: { tourneeId: { notIn: [...utilisees] }, id: { in: places } }, data: { tourneeId: null } });
    }
  });
  rafraichir();
  revalidatePath("/admin/tournees");
  redirect(mode === "types" ? "/admin/tournees?ok=1" : `/livraisons?date=${dateISO}&optimise=1`);
}

// ---------- Connexion des chauffeurs par QR code ----------
export async function genererQrChauffeur(f: FormData) {
  const u = await modifierDroit("livraisons");
  const id = ent(f, "id") ?? 0;
  await exigerDeMaCuisine(u, "chauffeur", id, "/admin/chauffeurs");
  const c = await db.chauffeur.update({ where: { id }, data: { jetonAcces: randomBytes(24).toString("base64url") } });
  // Nouveau QR code (téléphone perdu, changement de chauffeur) : les sessions ouvertes sont fermées
  if (c.utilisateurId) await db.session.deleteMany({ where: { utilisateurId: c.utilisateurId } });
  revalidatePath("/admin/chauffeurs", "layout");
  redirect(`/admin/chauffeurs/${id}/qr`);
}

export async function supprimerQrChauffeur(f: FormData) {
  await modifierDroit("livraisons");
  const id = ent(f, "id") ?? 0;
  const c = await db.chauffeur.update({ where: { id }, data: { jetonAcces: null } });
  if (c.utilisateurId) await db.session.deleteMany({ where: { utilisateurId: c.utilisateurId } });
  revalidatePath("/admin/chauffeurs", "layout");
  redirect(`/admin/chauffeurs/${id}/qr`);
}

