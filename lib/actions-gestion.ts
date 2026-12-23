"use server";
import { estVendu } from "./modules-vendus";

import { randomInt } from "node:crypto";
import { TOUS_MODULES } from "./modules";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { exigerRole, hacherMotDePasse, verifierMotDePasse, ouvrirSession, motDePasseValide, sitesAttribues, exigerSiegeOuDirecteur, peutModifier, refuserLecture } from "./auth";
import { cookies } from "next/headers";
import { modifierGestion, SERVICES_GESTION, moisValide, joursDuMois, repasAFacturer, livraisonsAFacturer, commandesAFacturer, repasDeCommande, SERVICE_DU_REPAS, clientsDesEffectifs, libelleMois, moisSuivant, envoiBloquant, bornesDecade, decadeTerminee, decadeDuJour, produitsAInventorier } from "./gestion";
import { estLimite } from "./droits";
import { moduleDuGroupe, pageDuGroupe, rubriquesFrais } from "./compte";
import { groupeValide } from "./compte-calcul";
import { moisVerrouille } from "./cloture";
import { lignesDuService, MODES_FACTURATION } from "./repas";
import { versDate } from "./dates";
import { geocoder } from "./geo";
import { livraisonsParDefaut } from "./parametres";
import { rattacherCuisineUnique } from "./cuisines";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;
const ent = (f: FormData, k: string) => { const n = parseInt(txt(f, k), 10); return Number.isFinite(n) ? n : null; };
const dec = (v: string) => { const s = v.replace(/\s/g, "").replace(",", "."); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
const decf = (f: FormData, k: string) => dec(txt(f, k));
const dateOk = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const err = (chemin: string, m: string): never => redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}erreur=${encodeURIComponent(m)}`);
const arrondi = (n: number) => Math.round(n * 100) / 100;
/** Refuse la saisie si le site a terminé ce mois (ou un mois entre les deux). */
const exigerMoisOuvert = async (siteId: number, retour: string, debut: string, fin?: string | null) => { const m = await moisVerrouille(siteId, debut, fin); if (m) err(retour, m); };
/** Le stock de fin d'un mois est aussi celui de début du suivant. */
const exigerStockOuvert = (siteId: number, mois: string) => exigerMoisOuvert(siteId, `/gestion/${siteId}/stocks?mois=${mois}`, mois, moisSuivant(mois));

// ---------- Connexion par code de gestion ----------
const echecs = new Map<string, { n: number; jusqua: number }>();

export async function connexionGestion(f: FormData) {
  const code = txt(f, "code").toUpperCase();
  const e = echecs.get(code);
  if (e && e.n >= 5 && e.jusqua > Date.now()) err("/gestion/connexion", "Trop d'essais. Réessayez dans 15 minutes.");
  const site = code ? await db.siteGestion.findUnique({ where: { code }, include: { utilisateur: true } }) : null;
  if (!site || !site.actif || !site.utilisateur.actif || !(await verifierMotDePasse(txt(f, "motDePasse"), site.utilisateur.motDePasse))) {
    echecs.set(code, { n: (e && e.jusqua > Date.now() ? e.n : 0) + 1, jusqua: Date.now() + 15 * 60000 });
    err("/gestion/connexion", "Code de gestion ou mot de passe incorrect.");
  }
  echecs.delete(code);
  await ouvrirSession(site!.utilisateurId);
  redirect(`/gestion/${site!.id}`);
}

// ---------- Codes de gestion (administrateur) ----------
const motDePasseAleatoire = () => {
  const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 12 }, () => a[randomInt(a.length)]).join("");
};
async function codeLibre() {
  for (;;) {
    const code = `GES-${String(randomInt(1000, 10000))}`;
    if (!(await db.siteGestion.findUnique({ where: { code } }))) return code;
  }
}

export type ResultatCode = { ok?: boolean; erreur?: string; code?: string; motDePasse?: string; nom?: string };

/** Administrateur (tous les codes) ou directeur (les codes de son secteur) ; renvoie aussi les modules qu'il peut ouvrir. */
async function gestionnaireDeCodes() {
  const u = await exigerRole("ADMIN", "DIRECTEUR");
  // Jamais au-delà des modules vendus à la société
  const vendu = (m: string) => estVendu(u.vendus, m);
  if (u.role === "ADMIN") return { u, autorises: ["cuisine", ...TOUS_MODULES].filter(vendu), directeurId: null as number | null };
  const d = await db.utilisateur.findUnique({ where: { id: u.id } });
  return { u, autorises: (d?.modulesAutorises ?? []).filter(vendu), directeurId: u.id };
}
async function siteDuGestionnaire(id: number) {
  const g = await gestionnaireDeCodes();
  const site = await db.siteGestion.findFirst({ where: { id, ...(g.directeurId ? { directeurId: g.directeurId } : {}) } });
  return { ...g, site };
}
function revaliderCodes() { revalidatePath("/admin/gestion"); revalidatePath("/direction", "layout"); revalidatePath("/gestion"); }

export async function creerSiteGestion(_: ResultatCode, f: FormData): Promise<ResultatCode> {
  const g = await gestionnaireDeCodes();
  const nom = txt(f, "nom");
  if (!nom) return { erreur: "Le nom du site est obligatoire." };
  const code = txt(f, "code").toUpperCase() || (await codeLibre());
  if (!/^[A-Z0-9-]{4,20}$/.test(code)) return { erreur: "Le code doit faire 4 à 20 caractères (lettres, chiffres, tirets)." };
  if (await db.siteGestion.findUnique({ where: { code } })) return { erreur: "Ce code de gestion existe déjà." };
  const motDePasse = txt(f, "motDePasse") || motDePasseAleatoire();
  const pb = motDePasseValide(motDePasse);
  if (pb) return { erreur: pb };
  const convives = f.getAll("convives").map(String).filter(Boolean);
  const services = f.getAll("services").map(String).filter((s) => SERVICES_GESTION.includes(s));
  if (!convives.length) return { erreur: "Cochez au moins un type de convive : ce seront les colonnes de la saisie des effectifs." };
  if (!services.length) return { erreur: "Cochez au moins un service (petit-déjeuner, déjeuner…)." };
  const type = txt(f, "type") || "Autre";
  const modules = f.getAll("modules").map(String).filter((m) => TOUS_MODULES.includes(m) && g.autorises.includes(m));
  const accesCuisineCentrale = g.autorises.includes("cuisine") && (type === "Cuisine centrale" || f.get("accesCuisineCentrale") === "on");
  // Rattachement : le directeur crée pour son secteur ; l'administrateur peut choisir un directeur
  const directeurId = g.directeurId ?? (ent(f, "directeurId") || null);
  if (!modules.length && !accesCuisineCentrale) return { erreur: "Cochez au moins un module : c'est ce que le code de gestion ouvrira." };
  // Module cuisine centrale : identité propre de la cuisine (étiquettes, estampille), demandée à la création
  const agrement = accesCuisineCentrale ? opt(f, "numeroAgrement") : null;
  if (accesCuisineCentrale && !agrement) return { erreur: "Indiquez le numéro d'agrément sanitaire de la cuisine centrale (il figure sur l'estampille des étiquettes)." };
  const nouveau = await db.siteGestion.create({
    data: {
      code, nom, type, responsable: opt(f, "responsable"), convives, services, modules, accesCuisineCentrale, ...(directeurId ? { directeur: { connect: { id: directeurId } } } : {}),
      utilisateur: { create: { email: `${code.toLowerCase()}@code-gestion`, nom, role: "GESTION" as const, motDePasse: await hacherMotDePasse(motDePasse) } },
    },
  });
  if (accesCuisineCentrale) {
    const adresse = opt(f, "adresseCuisine");
    const pos = adresse ? await geocoder(adresse).catch(() => null) : null;
    await db.parametres.create({
      data: { siteId: nouveau.id, ...(await livraisonsParDefaut()), nomCuisine: txt(f, "nomCuisine") || nom, numeroAgrement: agrement, adresse, telephone: opt(f, "telephoneCuisine"), latitude: pos?.lat ?? null, longitude: pos?.lon ?? null },
    });
  }
  // Premier code « cuisine centrale » : les données de la cuisine (tournées, stock, HACCP, clients) lui sont rattachées
  if (accesCuisineCentrale) await rattacherCuisineUnique(db);
  revaliderCodes();
  return { ok: true, code, motDePasse, nom };
}

export async function reinitialiserCodeGestion(_: ResultatCode, f: FormData): Promise<ResultatCode> {
  const { site } = await siteDuGestionnaire(ent(f, "id") ?? 0);
  if (!site) return { erreur: "Site introuvable." };
  const motDePasse = motDePasseAleatoire();
  await db.utilisateur.update({ where: { id: site.utilisateurId }, data: { motDePasse: await hacherMotDePasse(motDePasse) } });
  await db.session.deleteMany({ where: { utilisateurId: site.utilisateurId } });
  return { ok: true, code: site.code, motDePasse, nom: site.nom };
}

export async function basculerSiteGestion(f: FormData) {
  const { site } = await siteDuGestionnaire(ent(f, "id") ?? 0);
  if (!site) return;
  await db.siteGestion.update({ where: { id: site.id }, data: { actif: !site.actif } });
  await db.utilisateur.update({ where: { id: site.utilisateurId }, data: { actif: !site.actif } });
  if (site.actif) await db.session.deleteMany({ where: { utilisateurId: site.utilisateurId } });
  revaliderCodes();
}

// Réglages d'un site : le gestionnaire règle ses services et objectifs ; nom, type et statut restent à l'administrateur
export async function enregistrerReglagesSite(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  // Les réglages existent sur tous les codes ; un compte aux modules choisis doit avoir « Budget et rapport »
  const { u, site } = await modifierGestion(siteId);
  if (estLimite(u.droits) && !site.modules.includes("pilotage")) refuserLecture();
  const autorises = (u.role === "ADMIN" ? ["cuisine", ...TOUS_MODULES] : u.role === "DIRECTEUR" ? (await db.utilisateur.findUnique({ where: { id: u.id } }))?.modulesAutorises ?? [] : null)?.filter((m) => estVendu(u.vendus, m)) ?? null;
  const services = f.getAll("services").map(String).filter((s) => SERVICES_GESTION.includes(s));
  const convives = f.getAll("convives").map(String).filter(Boolean);
  const type = txt(f, "type") || "Autre";
  await db.siteGestion.update({
    where: { id: siteId },
    data: {
      adresse: opt(f, "adresse"), responsable: opt(f, "responsable"), services: services.length ? services : ["Déjeuner"], coutDenreeCible: decf(f, "coutDenreeCible"),
      raisonSociale: opt(f, "raisonSociale"), siret: opt(f, "siret"), tvaIntra: opt(f, "tvaIntra"), iban: opt(f, "iban"), delaiPaiement: ent(f, "delaiPaiement") ?? 30,
      // Identité, convives et modules : choisis par l'administrateur ou par le directeur du secteur (dans la limite de ses droits)
      ...(autorises && txt(f, "nom") ? {
        nom: txt(f, "nom"), type,
        accesCuisineCentrale: autorises.includes("cuisine") ? type === "Cuisine centrale" || f.get("accesCuisineCentrale") === "on" : site.accesCuisineCentrale,
        modules: [...f.getAll("modules").map(String).filter((m) => TOUS_MODULES.includes(m) && autorises.includes(m)), ...site.modulesDuSite.filter((m) => !autorises.includes(m))],
        ...(convives.length ? { convives } : {}),
        ...(u.role === "ADMIN" ? { directeurId: ent(f, "directeurId") || null } : {}),
      } : {}),
    },
  });
  await rattacherCuisineUnique(db);
  revalidatePath(`/gestion/${siteId}`, "layout");
  revaliderCodes();
  redirect(`/gestion/${siteId}/reglages?ok=1`);
}

// Identité d'une cuisine centrale (code de gestion « cuisine centrale ») : agrément, adresse, mentions d'étiquette, GLN
export async function enregistrerReglagesCuisine(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { u, site } = await modifierGestion(siteId);
  const retour = `/gestion/${siteId}/reglages`;
  if (!site.accesCuisineCentrale) err(retour, "Ce code de gestion n'a pas le module Cuisine centrale.");
  // Administrateur, directeur du secteur, compte du code, ou équipe avec le droit Production
  if (u.role === "CUISINE" && !peutModifier(u, "production")) err(retour, "Réglages de la cuisine réservés au droit Production.");
  const data = {
    nomCuisine: txt(f, "nomCuisine") || site.nom, adresse: opt(f, "adresseCuisine"), telephone: opt(f, "telephone"),
    numeroAgrement: opt(f, "numeroAgrement"), conservation: txt(f, "conservation") || "À conserver entre 0 et 3 °C",
    mentionEtiquette: opt(f, "mentionEtiquette"), gln: opt(f, "gln"),
    // Livraisons et tournées de cette cuisine
    dureeMaxTournee: Math.min(900, Math.max(60, Math.round(Number(txt(f, "dureeMaxHeures").replace(",", ".")) * 60) || 420)),
    portionsParConteneur: Math.min(500, Math.max(1, Number(txt(f, "portionsParConteneur")) || 50)),
    vitesseMoyenne: Math.min(110, Math.max(15, Number(txt(f, "vitesseMoyenne")) || 45)),
    routage: txt(f, "routage") === "OSRM" ? "OSRM" : "ESTIMATION",
    eviterPeages: f.get("eviterPeages") === "on",
    joursLivraison: (() => { const j = f.getAll("joursLivraison").map(Number).filter((x) => x >= 0 && x <= 6); return j.length ? j : [0, 1, 2, 3, 4, 5, 6]; })(),
    modeProduction: txt(f, "modeProduction") === "POIDS" ? "POIDS" : "CONDITIONNEMENT",
  };
  // Position de la cuisine (départ des tournées) : saisie, sinon calculée depuis l'adresse
  const avant = await db.parametres.findUnique({ where: { siteId } });
  let latitude = decf(f, "latitude"), longitude = decf(f, "longitude");
  if (latitude !== null && (Math.abs(latitude) > 90)) latitude = null;
  if (longitude !== null && (Math.abs(longitude) > 180)) longitude = null;
  const saisie = latitude !== null && longitude !== null && (latitude !== avant?.latitude || longitude !== avant?.longitude);
  if (data.adresse && !saisie && (avant?.adresse !== data.adresse || latitude === null || longitude === null)) {
    const g = await geocoder(data.adresse);
    if (g) { latitude = g.lat; longitude = g.lon; }
  }
  await db.parametres.upsert({ where: { siteId }, create: { siteId, ...data, latitude, longitude }, update: { ...data, latitude, longitude } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}?ok=1#cuisine`);
}

// ---------- Paramètres (administrateur) ----------
export async function enregistrerProfilCharges(f: FormData) {
  await exigerRole("ADMIN");
  const id = ent(f, "id");
  const nom = txt(f, "nom");
  const retour = "/admin/gestion/parametres";
  if (!nom) err(retour, "Le nom du profil est obligatoire.");
  const libelles = f.getAll("libelle").map(String), patr = f.getAll("tauxPatronal").map(String), sal = f.getAll("tauxSalarial").map(String);
  const lignes = libelles.map((libelle, i) => ({ libelle: libelle.trim(), tauxPatronal: dec(patr[i] ?? "") ?? 0, tauxSalarial: dec(sal[i] ?? "") ?? 0, ordre: i })).filter((l) => l.libelle);
  try {
    if (id) {
      await db.$transaction([
        db.profilCharges.update({ where: { id }, data: { nom, description: opt(f, "description") } }),
        db.ligneCotisation.deleteMany({ where: { profilId: id } }),
        db.ligneCotisation.createMany({ data: lignes.map((l) => ({ ...l, profilId: id })) }),
      ]);
    } else {
      await db.profilCharges.create({ data: { nom, description: opt(f, "description"), ordre: await db.profilCharges.count(), lignes: { create: lignes } } });
    }
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") err(retour, "Un profil porte déjà ce nom.");
    throw e;
  }
  revalidatePath(retour);
  redirect(`${retour}?ok=1#profil-${id ?? "nouveau"}`);
}

export async function enregistrerTauxTva(f: FormData) {
  await exigerRole("ADMIN");
  const ids = f.getAll("id").map(Number), taux = f.getAll("taux").map(String), libelles = f.getAll("libelle").map(String), actifs = new Set(f.getAll("actif").map(Number));
  for (const [i, id] of ids.entries()) {
    const t = dec(taux[i] ?? "");
    if (id) await db.tauxTva.update({ where: { id }, data: { libelle: libelles[i] || `${t} %`, actif: actifs.has(id), ...(t !== null ? { taux: t } : {}) } });
    else if (t !== null) await db.tauxTva.upsert({ where: { taux: t }, update: { actif: true }, create: { taux: t, libelle: libelles[i] || `${t} %` } });
  }
  revalidatePath("/admin/gestion/parametres");
  redirect("/admin/gestion/parametres?ok=1#tva");
}

export async function ajouterCategorieGestion(f: FormData) {
  await exigerRole("ADMIN");
  const type = txt(f, "type"), libelle = txt(f, "libelle");
  const groupe = type === "FRAIS" ? groupeValide(txt(f, "groupe")) : null;
  if (["CONVIVE", "ACHAT", "FRAIS", "VENTE"].includes(type) && libelle) {
    await db.categorieGestion.upsert({ where: { type_libelle: { type, libelle } }, update: { actif: true, groupe }, create: { type, libelle, groupe, ordre: await db.categorieGestion.count({ where: { type } }) } });
  }
  revalidatePath("/admin/gestion/parametres");
  redirect("/admin/gestion/parametres?ok=1#categories");
}

/** Ligne du compte du mois où s'additionne une rubrique de frais. */
export async function changerGroupeCategorie(f: FormData) {
  await exigerRole("ADMIN");
  await db.categorieGestion.updateMany({ where: { id: ent(f, "id") ?? 0, type: "FRAIS" }, data: { groupe: groupeValide(txt(f, "groupe")) } });
  revalidatePath("/admin/gestion/parametres");
  redirect("/admin/gestion/parametres?ok=1#categories");
}

export async function basculerCategorieGestion(f: FormData) {
  await exigerRole("ADMIN");
  const c = await db.categorieGestion.findUnique({ where: { id: ent(f, "id") ?? 0 } });
  if (c) await db.categorieGestion.update({ where: { id: c.id }, data: { actif: !c.actif } });
  revalidatePath("/admin/gestion/parametres");
  redirect("/admin/gestion/parametres#categories");
}

// ---------- Saisies d'un site ----------
// Grille mensuelle : un champ par jour et par catégorie de convives, pour un service
export async function enregistrerFrequentation(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "effectifs");
  const mois = moisValide(txt(f, "mois"));
  const service = txt(f, "service");
  const categories = f.getAll("categorie").map(String);
  await exigerMoisOuvert(siteId, `/gestion/${siteId}/effectifs?mois=${mois}&service=${encodeURIComponent(service)}`, mois);
  const ops = [];
  for (let j = 1; j <= joursDuMois(mois); j++) {
    const date = versDate(`${mois}-${String(j).padStart(2, "0")}`);
    for (const [k, categorie] of categories.entries()) {
      const v = txt(f, `n_${j}_${k}`);
      const n = v === "" ? 0 : Math.max(0, parseInt(v, 10) || 0);
      const cle = { siteId_date_service_categorie: { siteId, date, service, categorie } };
      ops.push(n > 0 ? db.frequentation.upsert({ where: cle, update: { nbRepas: n }, create: { siteId, date, service, categorie, nbRepas: n } }) : db.frequentation.deleteMany({ where: { siteId, date, service, categorie } }));
    }
  }
  await db.$transaction(ops);
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/effectifs?mois=${mois}&service=${encodeURIComponent(service)}&ok=1`);
}

/** Jours servis du mois (case verte du compte) ; vide : repris des effectifs. */
export async function enregistrerJoursServis(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "frais", "pilotage");
  const mois = moisValide(txt(f, "mois")), poste = txt(f, "poste"), max = joursDuMois(mois);
  const retour = `/gestion/${siteId}/compte?mois=${mois}${poste ? `&poste=${encodeURIComponent(poste)}` : ""}`;
  await exigerMoisOuvert(siteId, retour, mois);
  const brut = txt(f, "jours"), jours = dec(brut);
  if (brut && (jours === null || !Number.isInteger(jours) || jours < 1 || jours > max)) err(retour, `Indiquez un nombre de jours servis entre 1 et ${max}.`);
  if (jours === null) await db.joursServis.deleteMany({ where: { siteId, mois } });
  else await db.joursServis.upsert({ where: { siteId_mois: { siteId, mois } }, update: { jours }, create: { siteId, mois, jours } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(retour);
}

/** Achat de denrées ; les autres factures passent par le compte du mois (lib/actions-compte.ts). */
export async function ajouterDepense(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "achats");
  const retour = `/gestion/${siteId}/achats?mois=${txt(f, "date").slice(0, 7)}`;
  const date = txt(f, "date");
  let ht = decf(f, "montantHT");
  const taux = decf(f, "tauxTva") ?? 0;
  const ttcSaisi = decf(f, "montantTTC");
  if (ht === null && ttcSaisi !== null) ht = ttcSaisi / (1 + taux / 100);
  if (!dateOk(date) || ht === null || !txt(f, "categorie")) err(retour, "Date, catégorie et montant (HT ou TTC) sont obligatoires.");
  if (await envoiBloquant(siteId, date)) err(retour, `Les factures du ${decadeDuJour(Number(date.slice(8, 10)))}${decadeDuJour(Number(date.slice(8, 10))) === 1 ? "re" : "e"} décade ont déjà été envoyées au siège : cette période est close.`);
  await exigerMoisOuvert(siteId, retour, date.slice(0, 7));
  await db.depense.create({
    data: {
      siteId, nature: "DENREES", date: versDate(date), fournisseur: opt(f, "fournisseur"), categorie: txt(f, "categorie"), libelle: opt(f, "libelle"), numeroFacture: opt(f, "numeroFacture"),
      montantHT: arrondi(ht!), tauxTva: taux, egalim: txt(f, "egalim") || "NON",
    },
  });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/achats?mois=${date.slice(0, 7)}&ok=1`);
}

export async function supprimerDepense(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "achats", "frais", "personnel");
  const d = await db.depense.findFirst({ where: { id: ent(f, "id") ?? 0, siteId } });
  if (d) await modifierGestion(siteId, d.nature === "DENREES" ? "achats" : moduleDuGroupe((await rubriquesFrais()).groupeDe(d.categorie)));
  if (d && await envoiBloquant(siteId, d.date.toISOString().slice(0, 10))) err(`/gestion/${siteId}/${d.nature === "FRAIS" ? "compte" : "achats"}?mois=${d.date.toISOString().slice(0, 7)}`, "Cette facture a déjà été envoyée au siège : elle ne peut plus être supprimée.");
  const moisDepense = d ? d.mois ?? d.date.toISOString().slice(0, 7) : "";
  if (d) await exigerMoisOuvert(siteId, d.nature === "FRAIS" ? pageDuGroupe(siteId, (await rubriquesFrais()).groupeDe(d.categorie), moisDepense) : `/gestion/${siteId}/achats?mois=${moisDepense}`, moisDepense);
  if (d) {
    await db.depense.delete({ where: { id: d.id } });
    // La pièce jointe part avec la dernière rubrique de la facture
    if (d.pieceId) await db.pieceJointe.deleteMany({ where: { id: d.pieceId, depenses: { none: {} } } });
  }
  revalidatePath(`/gestion/${siteId}`, "layout");
  if (d?.nature === "FRAIS") redirect(pageDuGroupe(siteId, (await rubriquesFrais()).groupeDe(d.categorie), moisDepense));
  redirect(txt(f, "retour") === "compte" ? `/gestion/${siteId}/compte?mois=${moisDepense}&poste=DENREES` : `/gestion/${siteId}/achats?mois=${moisDepense}`);
}

/** Range un achat dans une autre famille (réceptions enregistrées sous « Denrées ») ; le montant ne change pas. */
export async function changerFamilleAchat(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "achats");
  const d = await db.depense.findFirst({ where: { id: ent(f, "id") ?? 0, siteId, nature: "DENREES" } });
  const mois = d ? d.mois ?? d.date.toISOString().slice(0, 7) : "", retour = `/gestion/${siteId}/compte?mois=${mois}&poste=DENREES`;
  if (d) {
    await exigerMoisOuvert(siteId, retour, mois);
    if (await db.categorieGestion.count({ where: { type: "ACHAT", actif: true, libelle: txt(f, "categorie") } })) await db.depense.update({ where: { id: d.id }, data: { categorie: txt(f, "categorie") } });
  }
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(retour);
}

export async function ajouterVente(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "ventes");
  const date = txt(f, "date");
  const retour = `/gestion/${siteId}/ventes?mois=${date.slice(0, 7)}`;
  const taux = decf(f, "tauxTva") ?? 0;
  const nb = ent(f, "nbRepas");
  const prix = decf(f, "prixTTC");
  const total = decf(f, "montantTTC");
  const montantTTC = total ?? (nb !== null && prix !== null ? nb * prix : null);
  if (!dateOk(date) || montantTTC === null || !txt(f, "categorie")) err(retour, "Indiquez la date, la catégorie et soit le nombre de repas et le prix unitaire, soit le montant TTC.");
  await exigerMoisOuvert(siteId, retour, date.slice(0, 7));
  await db.vente.create({
    data: { siteId, date: versDate(date), categorie: txt(f, "categorie"), libelle: opt(f, "libelle"), nbRepas: nb, tauxTva: taux, montantHT: arrondi(montantTTC! / (1 + taux / 100)) },
  });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}&ok=1`);
}

export async function supprimerVente(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "ventes");
  const v = await db.vente.findFirst({ where: { id: ent(f, "id") ?? 0, siteId } });
  if (v) {
    const mois = v.date.toISOString().slice(0, 7);
    await exigerMoisOuvert(siteId, `/gestion/${siteId}/ventes?mois=${mois}`, mois);
    await db.vente.delete({ where: { id: v.id } });
  }
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/ventes?mois=${v ? v.date.toISOString().slice(0, 7) : ""}`);
}

export async function enregistrerSalarie(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "personnel");
  const id = ent(f, "id");
  const retour = `/gestion/${siteId}/personnel?mois=${moisValide(txt(f, "mois"))}`;
  const entree = txt(f, "entreeLe"), sortie = txt(f, "sortieLe");
  const data = {
    nom: txt(f, "nom"), poste: txt(f, "poste") || "Agent de restauration", contrat: txt(f, "contrat") || "CDI", profilId: ent(f, "profilId") ?? 0,
    etp: Math.min(1, Math.max(0, decf(f, "etp") ?? 1)), salaireBrut: decf(f, "salaireBrut") ?? NaN,
    entreeLe: dateOk(entree) ? versDate(entree) : new Date(NaN), sortieLe: dateOk(sortie) ? versDate(sortie) : null,
  };
  if (!data.nom || !Number.isFinite(data.salaireBrut) || Number.isNaN(data.entreeLe.getTime()) || !(await db.profilCharges.findUnique({ where: { id: data.profilId } })))
    err(retour, "Nom, profil de charges, salaire brut mensuel et date d'entrée sont obligatoires.");
  if (data.sortieLe && data.sortieLe < data.entreeLe) err(retour, "La date de sortie précède la date d'entrée.");
  if (id) {
    const s = await db.salarie.findFirst({ where: { id, siteId } });
    if (s) await db.salarie.update({ where: { id }, data });
  } else await db.salarie.create({ data: { ...data, siteId } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}&ok=1`);
}

export async function supprimerSalarie(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "personnel");
  const s = await db.salarie.findFirst({ where: { id: ent(f, "id") ?? 0, siteId } });
  if (s && await moisVerrouille(siteId, s.entreeLe.toISOString().slice(0, 7), s.sortieLe?.toISOString().slice(0, 7) ?? null))
    err(`/gestion/${siteId}/personnel?mois=${moisValide(txt(f, "mois"))}`, `${s.nom} figure dans un mois terminé ou clôturé : indiquez plutôt sa date de sortie.`);
  if (s) await db.salarie.delete({ where: { id: s.id } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/personnel?mois=${moisValide(txt(f, "mois"))}&ok=1`);
}

export async function ajouterVariablePaie(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "personnel");
  const mois = moisValide(txt(f, "mois"));
  const montant = decf(f, "montantBrut");
  const salarieId = ent(f, "salarieId"), nature = ["PRIME", "HEURES"].includes(txt(f, "nature")) ? txt(f, "nature") : "AUTRE";
  const retour = `/gestion/${siteId}/personnel?mois=${mois}&onglet=variables`;
  if (montant === null || !txt(f, "libelle")) err(retour, "Libellé et montant obligatoires.");
  if (salarieId && !(await db.salarie.findFirst({ where: { id: salarieId, siteId } }))) err(retour, "Salarié introuvable.");
  await exigerMoisOuvert(siteId, retour, mois);
  await db.variablePaie.create({ data: { siteId, salarieId, mois, libelle: txt(f, "libelle"), montantBrut: montant!, nature } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}&ok=1`);
}

export async function supprimerVariablePaie(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "personnel");
  const v = await db.variablePaie.findFirst({ where: { id: ent(f, "id") ?? 0, siteId } });
  if (v) {
    await exigerMoisOuvert(siteId, `/gestion/${siteId}/personnel?mois=${v.mois}&onglet=${v.interim ? "interim" : "variables"}`, v.mois);
    await db.variablePaie.delete({ where: { id: v.id } });
  }
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/personnel?mois=${v?.mois ?? ""}&onglet=${v?.interim ? "interim" : "variables"}`);
}

export async function enregistrerInventaire(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "stocks");
  const mois = moisValide(txt(f, "mois"));
  const valeur = decf(f, "valeurHT");
  await exigerStockOuvert(siteId, mois);
  if (valeur === null) await db.inventaire.deleteMany({ where: { siteId, mois } });
  else await db.inventaire.upsert({ where: { siteId_mois: { siteId, mois } }, update: { valeurHT: valeur }, create: { siteId, mois, valeurHT: valeur } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/stocks?mois=${mois}&ok=1`);
}

export async function enregistrerBudget(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "pilotage");
  const annee = ent(f, "annee") ?? new Date().getFullYear();
  for (const poste of ["VENTES", "DENREES", "PERSONNEL", "FRAIS"]) {
    const v = decf(f, poste);
    if (v === null) await db.budget.deleteMany({ where: { siteId, annee, poste } });
    else await db.budget.upsert({ where: { siteId_annee_poste: { siteId, annee, poste } }, update: { montant: v }, create: { siteId, annee, poste, montant: v } });
  }
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/budget?annee=${annee}&ok=1`);
}

// ---------- Factures : exceptionnelles, mise à disposition de personnel (MAD), avoirs ----------
async function factureModifiable(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { site } = await modifierGestion(siteId, "factures");
  const facture = await db.facture.findFirst({ where: { id: ent(f, "factureId") ?? 0, siteId } });
  if (!facture) redirect(`/gestion/${siteId}/factures`);
  const retour = `/gestion/${siteId}/factures/${facture.id}`;
  if (facture.statut !== "BROUILLON") err(retour, "Une facture émise ne se modifie plus : établissez un avoir.");
  return { site, facture, retour };
}

export async function creerFacture(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { site } = await modifierGestion(siteId, "factures");
  const type = txt(f, "type") === "MAD" ? "MAD" : "EXCEPTIONNELLE";
  const clientNom = txt(f, "clientNom");
  if (!clientNom) err(`/gestion/${siteId}/factures`, "Indiquez le client à facturer.");
  const date = versDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()));
  const facture = await db.facture.create({
    data: {
      siteId, type, date, echeance: new Date(date.getTime() + site.delaiPaiement * 86400000), clientNom, clientAdresse: opt(f, "clientAdresse"),
      objet: opt(f, "objet") ?? (type === "MAD" ? "Mise à disposition de personnel" : null),
    },
  });
  redirect(`/gestion/${siteId}/factures/${facture.id}`);
}

export async function majFacture(f: FormData) {
  const { facture, retour } = await factureModifiable(f);
  const date = txt(f, "date"), echeance = txt(f, "echeance");
  if (!txt(f, "clientNom") || !dateOk(date)) err(retour, "Client et date obligatoires.");
  await db.facture.update({
    where: { id: facture.id },
    data: {
      clientNom: txt(f, "clientNom"), clientAdresse: opt(f, "clientAdresse"), clientSiret: opt(f, "clientSiret"), clientTva: opt(f, "clientTva"),
      objet: opt(f, "objet"), notes: opt(f, "notes"), date: versDate(date), echeance: dateOk(echeance) ? versDate(echeance) : null,
    },
  });
  redirect(`${retour}?ok=1`);
}

export async function ajouterLigneFacture(f: FormData) {
  const { facture, retour } = await factureModifiable(f);
  const quantite = decf(f, "quantite"), prix = decf(f, "prixHT");
  if (!txt(f, "designation") || quantite === null || prix === null) err(retour, "Désignation, quantité et prix unitaire HT obligatoires.");
  await db.ligneFacture.create({
    data: { factureId: facture.id, designation: txt(f, "designation"), quantite: quantite!, unite: txt(f, "unite") || "unité", prixHT: prix!, tauxTva: decf(f, "tauxTva") ?? 20, ordre: await db.ligneFacture.count({ where: { factureId: facture.id } }) },
  });
  redirect(retour);
}

// Coût horaire chargé d'un salarié : (brut mensuel × (1 + charges patronales)) ÷ (151,67 h × ETP)
export async function ajouterLigneMad(f: FormData) {
  const { site, facture, retour } = await factureModifiable(f);
  const salarie = await db.salarie.findFirst({ where: { id: ent(f, "salarieId") ?? 0, siteId: site.id }, include: { profil: { include: { lignes: true } } } });
  const heures = decf(f, "heures");
  if (!salarie || heures === null || heures <= 0) err(retour, "Choisissez le salarié et le nombre d'heures mises à disposition.");
  const taux = salarie!.profil.lignes.reduce((t, l) => t + l.tauxPatronal, 0);
  const coutHoraire = (salarie!.salaireBrut * (1 + taux / 100)) / (151.67 * Math.max(salarie!.etp, 0.01));
  const majoration = decf(f, "majoration") ?? 0;
  const periode = txt(f, "periode");
  await db.ligneFacture.create({
    data: {
      factureId: facture.id, salarieId: salarie!.id, quantite: heures!, unite: "heure", tauxTva: decf(f, "tauxTva") ?? 20,
      prixHT: arrondi(coutHoraire * (1 + majoration / 100)),
      designation: `Mise à disposition de ${salarie!.nom} (${salarie!.poste})${periode ? ` · ${periode}` : ""}${majoration ? ` · coût chargé majoré de ${String(majoration).replace(".", ",")} %` : " · refacturation au coût chargé"}`,
      ordre: await db.ligneFacture.count({ where: { factureId: facture.id } }),
    },
  });
  redirect(retour);
}

export async function supprimerLigneFacture(f: FormData) {
  const { facture, retour } = await factureModifiable(f);
  await db.ligneFacture.deleteMany({ where: { id: ent(f, "ligneId") ?? 0, factureId: facture.id } });
  redirect(retour);
}

export async function supprimerBrouillon(f: FormData) {
  const { site, facture } = await factureModifiable(f);
  await db.facture.delete({ where: { id: facture.id } });
  redirect(`/gestion/${site.id}/factures?ok=supprimee`);
}

// Numérotation chronologique et continue par site et par année : FA-2026-0001 (factures), AV-2026-0001 (avoirs)
async function numeroSuivant(tx: Parameters<Parameters<typeof db.$transaction>[0]>[0], siteId: number, prefixe: string, annee: number) {
  const debut = `${prefixe}-${annee}-`;
  const der = await tx.facture.findFirst({ where: { siteId, numero: { startsWith: debut } }, orderBy: { numero: "desc" } });
  return `${debut}${String((der ? Number(der.numero!.slice(debut.length)) : 0) + 1).padStart(4, "0")}`;
}

export async function emettreFacture(f: FormData) {
  const { site, facture, retour } = await factureModifiable(f);
  const nbLignes = await db.ligneFacture.count({ where: { factureId: facture.id } });
  if (!nbLignes) err(retour, "Ajoutez au moins une ligne avant d'émettre la facture.");
  await exigerMoisOuvert(site.id, retour, facture.date.toISOString().slice(0, 7));
  await db.$transaction(async (tx) => {
    // Verrou par site : deux émissions simultanées ne peuvent pas prendre le même numéro
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${site.id})`;
    const numero = await numeroSuivant(tx, site.id, "FA", facture.date.getUTCFullYear());
    await tx.facture.update({ where: { id: facture.id }, data: { numero, statut: "EMISE", emiseLe: new Date() } });
    // Repas livrés à un client : ses commandes du mois passent au statut « Facturée »
    if (facture.type === "LIVRAISONS" && facture.etablissementId && facture.mois) {
      await tx.commande.updateMany({ where: commandesAFacturer(facture.etablissementId, facture.mois, facture.date), data: { statut: "FACTUREE", factureId: facture.id } });
    }
  });
  revalidatePath(`/gestion/${site.id}`, "layout");
  redirect(`${retour}?emise=1`);
}

export async function marquerFacturePayee(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "factures");
  const facture = await db.facture.findFirst({ where: { id: ent(f, "factureId") ?? 0, siteId, statut: { in: ["EMISE", "PAYEE"] } } });
  if (facture) await db.facture.update({ where: { id: facture.id }, data: facture.statut === "PAYEE" ? { statut: "EMISE", payeeLe: null } : { statut: "PAYEE", payeeLe: new Date() } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/factures/${facture?.id ?? ""}`);
}

// Annulation d'une facture émise : avoir du même montant en négatif, émis immédiatement
export async function creerAvoir(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "factures");
  const origine = await db.facture.findFirst({ where: { id: ent(f, "factureId") ?? 0, siteId, type: { not: "AVOIR" }, statut: { in: ["EMISE", "PAYEE"] } }, include: { lignes: true } });
  if (!origine) redirect(`/gestion/${siteId}/factures`);
  const date = versDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()));
  const avoir = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${siteId})`;
    const numero = await numeroSuivant(tx, siteId, "AV", date.getUTCFullYear());
    const a = await tx.facture.create({
      data: {
        siteId, type: "AVOIR", numero, statut: "EMISE", emiseLe: new Date(), date, factureOrigineId: origine.id,
        clientNom: origine.clientNom, clientAdresse: origine.clientAdresse, clientSiret: origine.clientSiret, clientTva: origine.clientTva,
        objet: `Avoir sur la facture ${origine.numero}${txt(f, "motif") ? ` · ${txt(f, "motif")}` : ""}`,
        lignes: { create: origine.lignes.map((l) => ({ designation: l.designation, quantite: -l.quantite, unite: l.unite, prixHT: l.prixHT, tauxTva: l.tauxTva, salarieId: l.salarieId, ordre: l.ordre })) },
      },
    });
    await tx.facture.update({ where: { id: origine.id }, data: { statut: "ANNULEE" } });
    // Facture de repas livrés annulée : les commandes redeviennent « Livrée » et pourront être refacturées
    if (origine.type === "LIVRAISONS") await tx.commande.updateMany({ where: { factureId: origine.id }, data: { statut: "LIVREE", factureId: null } });
    return a;
  });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/factures/${avoir.id}?emise=1`);
}

// ---------- Facture mensuelle des repas (d'après les effectifs) ----------
// Tarifs par service et type de convive, et client facturé chaque mois
export async function enregistrerTarifsRepas(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { site } = await modifierGestion(siteId, "factures");
  const retour = `/gestion/${siteId}/factures/tarifs`;
  const ops = [];
  for (const cle of f.getAll("cle").map(String)) {
    const [service, convive] = cle.split("|");
    if (!service || !convive) continue;
    const brut = txt(f, `prix|${cle}`), prixHT = dec(brut), tauxTva = decf(f, `tva|${cle}`) ?? 10;
    if (brut && (prixHT === null || prixHT < 0)) err(retour, `Prix invalide pour ${service} · ${convive}.`);
    const where = { siteId_service_convive: { siteId, service, convive } };
    ops.push(prixHT === null ? db.tarifRepas.deleteMany({ where: { siteId, service, convive } }) : db.tarifRepas.upsert({ where, update: { prixHT, tauxTva }, create: { siteId, service, convive, prixHT, tauxTva } }));
  }
  // Cuisine centrale : pas de client unique, chaque client livré a sa facture
  if (!site.accesCuisineCentrale) ops.push(db.siteGestion.update({ where: { id: site.id }, data: { clientNom: opt(f, "clientNom"), clientAdresse: opt(f, "clientAdresse"), clientSiret: opt(f, "clientSiret"), clientTva: opt(f, "clientTva") } }));
  await db.$transaction(ops);
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}?ok=1`);
}

// Prix de vente d'un client livré (Ma gestion › Clients) : au repas, au nombre d'éléments ou à l'élément, par type de convive
export async function enregistrerTarifsClient(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "prix_clients");
  const etablissementId = ent(f, "etablissementId") ?? 0;
  const etab = await db.etablissement.findFirst({ where: { id: etablissementId, cuisineId: siteId } });
  if (!etab) return redirect(`/gestion/${siteId}/clients`);
  const facturation = MODES_FACTURATION.find((m) => m.code === txt(f, "facturation"))?.code ?? "REPAS";
  const retour = `/gestion/${siteId}/clients/${etab.id}`;
  const convives = f.getAll("convive").map(String).filter(Boolean);
  const generaux = await db.tarifRepas.findMany({ where: { siteId } });
  const data: { etablissementId: number; mode: string; element: string; convive: string; prixHT: number | null; tauxTva: number }[] = [];
  for (const [mode, elements] of MODES_FACTURATION.map((m) => [m.code, SERVICES_GESTION.flatMap((s) => lignesDuService(m.code, s))] as const)) for (const convive of convives) {
    const tauxTva = decf(f, `tva|${convive}`) ?? 10;
    for (const element of elements) {
      const champ = `prix|${mode}|${element}|${convive}`;
      if (!f.has(champ)) continue; // service que l'écran ne propose pas
      const brut = txt(f, champ), prixHT = dec(brut);
      if (brut && (prixHT === null || prixHT < 0)) err(retour, `Prix invalide pour ${element} · ${convive}.`);
      // Sans prix propre, la ligne ne sert que si la TVA du client diffère de celle du tarif général
      const g = generaux.find((x) => x.service === element && x.convive === convive);
      if (prixHT !== null || (mode === "REPAS" && g && g.tauxTva !== tauxTva)) data.push({ etablissementId: etab.id, mode, element, convive, prixHT, tauxTva });
    }
  }
  await db.$transaction([
    db.tarifClient.deleteMany({ where: { etablissementId: etab.id, convive: { in: convives } } }),
    db.tarifClient.createMany({ data }),
    db.etablissement.update({ where: { id: etab.id }, data: { facturation } }),
  ]);
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}?ok=1`);
}

// Crée (ou met à jour, tant qu'elle est en brouillon) la facture des repas du mois à partir des effectifs saisis
export async function genererFactureRepas(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { site } = await modifierGestion(siteId, "factures");
  const mois = moisValide(txt(f, "mois"));
  const retour = `/gestion/${siteId}/factures?mois=${mois}`;
  if (site.accesCuisineCentrale) err(retour, "Une cuisine centrale facture client par client : préparez les factures des clients livrés.");
  if (!site.clientNom) err(retour, "Indiquez d'abord le client à facturer dans « Tarifs et client ».");
  const r = await repasAFacturer(site, mois);
  if (!r.lignes.length) err(retour, `Aucun effectif saisi en ${libelleMois(mois)}.`);
  if (r.manquants.length) err(retour, `Tarif manquant : ${r.manquants.map((l) => `${l.service} · ${l.convive}`).join(", ")}.`);
  if (r.facture && r.facture.statut !== "BROUILLON") err(retour, `La facture des repas de ${libelleMois(mois)} est déjà émise (${r.facture.numero}). Pour la refaire, annulez-la par un avoir.`);
  // Datée du dernier jour du mois facturé (ou d'aujourd'hui si le mois n'est pas terminé) : elle compte dans le bon mois
  const aujourdhui = versDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()));
  const finMois = new Date(versDate(`${moisSuivant(mois)}-01`).getTime() - 86400000);
  const date = aujourdhui < finMois ? aujourdhui : finMois;
  const lignes = r.lignes.map((l, i) => ({ designation: `${l.service} · ${l.convive}`, quantite: l.nb, unite: "repas", prixHT: l.prixHT!, tauxTva: l.tauxTva, ordre: i + 1 }));
  const donnees = {
    date, echeance: new Date(date.getTime() + site.delaiPaiement * 86400000), clientNom: site.clientNom!, clientAdresse: site.clientAdresse, clientSiret: site.clientSiret, clientTva: site.clientTva,
    objet: `Repas servis en ${libelleMois(mois).toLowerCase()} (d'après les effectifs saisis)`,
  };
  const facture = r.facture
    ? await db.$transaction(async (tx) => { await tx.ligneFacture.deleteMany({ where: { factureId: r.facture!.id } }); return tx.facture.update({ where: { id: r.facture!.id }, data: { ...donnees, lignes: { create: lignes } } }); })
    : await db.facture.create({ data: { siteId, type: "REPAS", mois, ...donnees, lignes: { create: lignes } } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/factures/${facture.id}?generee=1`);
}

// ---------- Factures des repas livrés aux clients d'une cuisine centrale (d'après les commandes) ----------
// Crée (ou met à jour tant qu'il est en brouillon) le brouillon de facture de chaque client livré dans le mois
export async function genererFacturesClients(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { site } = await modifierGestion(siteId, "factures");
  const mois = moisValide(txt(f, "mois"));
  const retour = `/gestion/${siteId}/factures?mois=${mois}`;
  if (!site.accesCuisineCentrale) redirect(retour);
  const seul = ent(f, "etablissementId");
  const { clients } = await livraisonsAFacturer(site, mois);
  const aFaire = clients.filter((c) => (!seul || c.etab.id === seul) && c.lignes.length);
  if (!aFaire.length) err(retour, `Aucune facture à préparer en ${libelleMois(mois).toLowerCase()}.`);
  const sansTarif = aFaire.filter((c) => c.manquants.length);
  const prets = aFaire.filter((c) => !c.manquants.length);
  const aujourdhui = versDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()));
  const finMois = new Date(versDate(`${moisSuivant(mois)}-01`).getTime() - 86400000);
  const date = aujourdhui < finMois ? aujourdhui : finMois;
  // Une seule facture par client à la fois : le brouillon couvre les commandes non facturées jusqu'à sa date
  for (const c of prets) {
    const lignes = c.lignes.map((l, i) => ({ designation: `${l.service} · ${l.convive}`, quantite: l.nb, unite: l.unite ?? "repas", prixHT: l.prixHT!, tauxTva: l.tauxTva, ordre: i + 1 }));
    const donnees = {
      date, echeance: new Date(date.getTime() + site.delaiPaiement * 86400000), etablissementId: c.etab.id,
      clientNom: c.etab.factureNom ?? c.etab.nom, clientAdresse: c.etab.factureAdresse ?? c.etab.adresse, clientSiret: c.etab.factureSiret, clientTva: c.etab.factureTva,
      objet: `Repas livrés à ${c.etab.nom} en ${libelleMois(mois).toLowerCase()} (${c.nbCommandes} commande${c.nbCommandes > 1 ? "s" : ""})`,
    };
    if (c.facture) await db.$transaction([db.ligneFacture.deleteMany({ where: { factureId: c.facture.id } }), db.facture.update({ where: { id: c.facture.id }, data: { ...donnees, lignes: { create: lignes } } })]);
    else await db.facture.create({ data: { siteId, type: "LIVRAISONS", mois, ...donnees, lignes: { create: lignes } } });
  }
  revalidatePath(`/gestion/${siteId}`, "layout");
  const msg = `${prets.length} brouillon${prets.length > 1 ? "s" : ""} préparé${prets.length > 1 ? "s" : ""}.`;
  if (sansTarif.length) err(retour, `${msg} Tarif manquant pour ${sansTarif.map((c) => c.etab.nom).join(", ")} : ${[...new Set(sansTarif.flatMap((c) => c.manquants.map((l) => `${l.service} · ${l.convive}`)))].join(", ")}.`);
  redirect(`${retour}&ok=clients&n=${prets.length}#clients-livres`);
}

// Effectifs du mois repris des commandes (jusqu'à aujourd'hui) : clients livrés par la cuisine centrale, ou clients rattachés au code d'un site
export async function reprendreEffectifsCommandes(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { site } = await modifierGestion(siteId, "effectifs");
  const mois = moisValide(txt(f, "mois"));
  const retour = `/gestion/${siteId}/effectifs?mois=${mois}`;
  await exigerMoisOuvert(siteId, retour, mois);
  const demain = new Date(versDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date())).getTime() + 86400000);
  const finMois = versDate(`${moisSuivant(mois)}-01`);
  const commandes = await db.commande.findMany({
    where: { date: { gte: versDate(`${mois}-01`), lt: finMois < demain ? finMois : demain }, statut: { notIn: ["BROUILLON"] }, etablissement: clientsDesEffectifs(site) },
    include: { lignes: { include: { recette: { select: { composante: true } }, typeConvive: { select: { nom: true } } } } },
  });
  const total = new Map<string, { date: Date; service: string; categorie: string; nbRepas: number }>();
  for (const c of commandes) for (const [categorie, n] of repasDeCommande(c.lignes)) {
    const service = SERVICE_DU_REPAS[c.repas], cle = `${c.date.toISOString()}|${service}|${categorie}`;
    const x = total.get(cle) ?? { date: c.date, service, categorie, nbRepas: 0 };
    x.nbRepas += n; total.set(cle, x);
  }
  if (!total.size) err(retour, `Aucun repas commandé par ${site.accesCuisineCentrale ? "les clients livrés" : "ce site"} en ${libelleMois(mois).toLowerCase()}.`);
  const services = [...new Set([...site.services, ...[...total.values()].map((x) => x.service)])];
  await db.$transaction([
    ...[...total.values()].map((x) => db.frequentation.upsert({
      where: { siteId_date_service_categorie: { siteId, date: x.date, service: x.service, categorie: x.categorie } },
      update: { nbRepas: x.nbRepas }, create: { siteId, ...x },
    })),
    db.siteGestion.update({ where: { id: siteId }, data: { services: SERVICES_GESTION.filter((s) => services.includes(s)) } }),
  ]);
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}&ok=1&repris=${[...total.values()].reduce((t, x) => t + x.nbRepas, 0)}`);
}

// ---------- Envoi des factures fournisseurs au siège (par décade) ----------
export async function envoyerDecade(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "achats");
  const mois = moisValide(txt(f, "mois"));
  const decade = ent(f, "decade") ?? 0;
  const retour = `/gestion/${siteId}/achats?mois=${mois}`;
  if (![1, 2, 3].includes(decade)) redirect(retour);
  if (!decadeTerminee(mois, decade)) err(retour, "La décade n'est pas terminée : l'envoi sera possible le lendemain de son dernier jour.");
  const existant = await db.envoiDecade.findUnique({ where: { siteId_mois_decade: { siteId, mois, decade } } });
  if (existant && existant.statut !== "A_CORRIGER") err(retour, "Cette décade a déjà été envoyée au siège.");
  const { debut, fin } = bornesDecade(mois, decade);
  const depenses = await db.depense.findMany({ where: { siteId, date: { gte: debut, lt: fin } } });
  const totalHT = arrondi(depenses.reduce((t, d) => t + d.montantHT, 0));
  const totalTTC = arrondi(depenses.reduce((t, d) => t + d.montantHT * (1 + d.tauxTva / 100), 0));
  await db.$transaction(async (tx) => {
    const e = await tx.envoiDecade.upsert({
      where: { siteId_mois_decade: { siteId, mois, decade } },
      update: { statut: "ENVOYE", envoyeLe: new Date(), controleLe: null, viseLe: null, visePar: null, nbFactures: depenses.length, totalHT, totalTTC },
      create: { siteId, mois, decade, nbFactures: depenses.length, totalHT, totalTTC },
    });
    await tx.depense.updateMany({ where: { envoiId: e.id }, data: { envoiId: null } });
    await tx.depense.updateMany({ where: { id: { in: depenses.map((d) => d.id) } }, data: { envoiId: e.id } });
  });
  revalidatePath(`/gestion/${siteId}`, "layout");
  revalidatePath("/admin/gestion/envois");
  redirect(`${retour}&envoye=${decade}`);
}

// Contrôle par le siège : contrôlée, ou renvoyée au site pour correction (la période est rouverte)
export async function controlerEnvoi(f: FormData) { return traiterEnvoi(f, false); }
export async function renvoyerEnvoi(f: FormData) { return traiterEnvoi(f, true); }
async function traiterEnvoi(f: FormData, aCorriger: boolean) {
  const { u, sites } = await exigerSiegeOuDirecteur("siege_factures");
  const directeur = u.role === "DIRECTEUR";
  const base = directeur ? "/direction/envois" : "/admin/gestion/envois";
  const envoi = await db.envoiDecade.findFirst({ where: { id: ent(f, "id") ?? 0, ...(directeur ? { site: { directeurId: u.id } } : sites ? { siteId: { in: sites } } : {}) } });
  if (!envoi) redirect(base);
  // Le directeur vise les envois de son secteur ; le siège contrôle ensuite (ou directement si le site n'a pas de directeur)
  if (directeur && envoi.statut !== "ENVOYE") redirect(`${base}/${envoi.id}`);
  if (aCorriger && !txt(f, "commentaire")) err(`${base}/${envoi.id}`, "Indiquez au site ce qu'il doit corriger.");
  if (aCorriger) {
    // Le site doit pouvoir corriger : un mois terminé lui est rendu avec la décade, un mois clôturé doit d'abord être rouvert
    const cle = { siteId: envoi.siteId, mois: envoi.mois };
    if (await db.clotureMois.count({ where: { ...cle, statut: "CLOTURE" } })) err(`${base}/${envoi.id}`, `${libelleMois(envoi.mois)} est clôturé pour ce site. L'administrateur doit d'abord le rouvrir.`);
    await db.clotureMois.updateMany({ where: { ...cle, statut: { in: ["SOUMIS", "VALIDE"] } }, data: { statut: "A_CORRIGER", commentaire: `Factures à corriger : ${txt(f, "commentaire")}`, valideLe: null, validePar: null, paie: Prisma.DbNull } });
  }
  await db.envoiDecade.update({
    where: { id: envoi.id },
    data: aCorriger ? { statut: "A_CORRIGER", commentaire: `${directeur ? "Directeur" : "Siège"} : ${txt(f, "commentaire")}`, controleLe: null, viseLe: null, visePar: null }
      : directeur ? { statut: "VISE", viseLe: new Date(), visePar: u.nom, commentaire: opt(f, "commentaire") ?? envoi.commentaire }
      : { statut: "CONTROLE", controleLe: new Date(), commentaire: opt(f, "commentaire") ?? envoi.commentaire },
  });
  revalidatePath("/admin/gestion/envois");
  revalidatePath("/direction", "layout");
  revalidatePath(`/gestion/${envoi.siteId}`, "layout");
  redirect(`${base}?mois=${envoi.mois}&ok=1`);
}

// ---------- Inventaire détaillé par produit ----------
async function inventaireDuMois(siteId: number, mois: string) {
  return db.inventaire.upsert({ where: { siteId_mois: { siteId, mois } }, update: {}, create: { siteId, mois, valeurHT: 0 } });
}
async function recalculerInventaire(inventaireId: number) {
  const lignes = await db.ligneInventaire.findMany({ where: { inventaireId } });
  if (lignes.length) await db.inventaire.update({ where: { id: inventaireId }, data: { valeurHT: arrondi(lignes.reduce((t, l) => t + l.quantite * l.prixUnitaireHT, 0)) } });
}

export async function reprendreProduitsInventaire(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "stocks");
  const mois = moisValide(txt(f, "mois"));
  await exigerStockOuvert(siteId, mois);
  const produits = await produitsAInventorier(siteId, mois);
  const retour = `/gestion/${siteId}/stocks?mois=${mois}`;
  if (!produits.length) err(retour, "Aucun produit à reprendre : ajoutez vos produits un par un, ils seront proposés automatiquement les mois suivants.");
  const inv = await inventaireDuMois(siteId, mois);
  const deja = await db.ligneInventaire.findMany({ where: { inventaireId: inv.id }, select: { produit: true, reference: true } });
  const cles = new Set(deja.map((d) => (d.reference ?? d.produit).toLowerCase()));
  const nouveaux = produits.filter((p) => !cles.has((p.reference ?? p.produit).toLowerCase()));
  await db.ligneInventaire.createMany({ data: nouveaux.map((p, i) => ({ inventaireId: inv.id, ...p, quantite: 0, ordre: deja.length + i + 1 })) });
  await recalculerInventaire(inv.id);
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}&repris=${nouveaux.length}`);
}

export async function ajouterLigneInventaire(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "stocks");
  const mois = moisValide(txt(f, "mois"));
  const retour = `/gestion/${siteId}/stocks?mois=${mois}`;
  const produit = txt(f, "produit");
  if (!produit) err(retour, "Indiquez le produit.");
  await exigerStockOuvert(siteId, mois);
  const inv = await inventaireDuMois(siteId, mois);
  const n = await db.ligneInventaire.count({ where: { inventaireId: inv.id } });
  await db.ligneInventaire.create({ data: { inventaireId: inv.id, produit, famille: opt(f, "famille"), unite: txt(f, "unite") || "kg", quantite: decf(f, "quantite") ?? 0, prixUnitaireHT: decf(f, "prixUnitaireHT") ?? 0, ordre: n + 1 } });
  await recalculerInventaire(inv.id);
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}&ok=1`);
}

export async function enregistrerLignesInventaire(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "stocks");
  const mois = moisValide(txt(f, "mois"));
  const inv = await db.inventaire.findUnique({ where: { siteId_mois: { siteId, mois } }, include: { lignes: true } });
  await exigerStockOuvert(siteId, mois);
  if (inv) {
    await db.$transaction(inv.lignes.map((l) => db.ligneInventaire.update({ where: { id: l.id }, data: { quantite: Math.max(0, decf(f, `q_${l.id}`) ?? 0), prixUnitaireHT: Math.max(0, decf(f, `pu_${l.id}`) ?? l.prixUnitaireHT) } })));
    await recalculerInventaire(inv.id);
  }
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/stocks?mois=${mois}&ok=1`);
}

export async function supprimerLigneInventaire(ligneId: number, f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "stocks");
  const l = await db.ligneInventaire.findFirst({ where: { id: Number(ligneId) || 0, inventaire: { siteId } }, include: { inventaire: true } });
  if (l) {
    await exigerStockOuvert(siteId, l.inventaire.mois);
    await db.ligneInventaire.delete({ where: { id: l.id } });
    const reste = await db.ligneInventaire.count({ where: { inventaireId: l.inventaireId } });
    if (reste) await recalculerInventaire(l.inventaireId); else await db.inventaire.update({ where: { id: l.inventaireId }, data: { valeurHT: 0 } });
  }
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/stocks?mois=${l?.inventaire.mois ?? ""}`);
}

// ---------- Ouverture d'une gestion (administrateur, directeur, compte de l'équipe) ----------
// La personne valide le code de gestion (pré-rempli) : la gestion s'ouvre et tous les modules restent dans ce site.
export async function ouvrirGestion(f: FormData) {
  const u = await exigerRole("ADMIN", "DIRECTEUR", "CUISINE");
  const code = txt(f, "code").toUpperCase();
  const suite = txt(f, "suite");
  const site = await db.siteGestion.findUnique({ where: { code } });
  const autorise = site && (u.role === "ADMIN" || (await sitesAttribues(u)).some((s) => s.id === site.id));
  if (!site || !autorise) redirect(`/gestion/ouvrir?code=${encodeURIComponent(code)}&erreur=${encodeURIComponent("Code de gestion inconnu ou non attribué à votre compte.")}`);
  (await cookies()).set("gestion", String(site!.id), { path: "/", sameSite: "lax", httpOnly: false, maxAge: 60 * 60 * 12 });
  redirect(suite.startsWith(`/gestion/${site!.id}`) ? suite : `/gestion/${site!.id}`);
}
