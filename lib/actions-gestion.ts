"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import { exigerRole, hacherMotDePasse, verifierMotDePasse, ouvrirSession, motDePasseValide } from "./auth";
import { exigerSiteGestion, SERVICES_GESTION, moisValide, joursDuMois, repasAFacturer, libelleMois, moisSuivant } from "./gestion";
import { versDate } from "./dates";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;
const ent = (f: FormData, k: string) => { const n = parseInt(txt(f, k), 10); return Number.isFinite(n) ? n : null; };
const dec = (v: string) => { const s = v.replace(/\s/g, "").replace(",", "."); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
const decf = (f: FormData, k: string) => dec(txt(f, k));
const dateOk = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const err = (chemin: string, m: string): never => redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}erreur=${encodeURIComponent(m)}`);
const arrondi = (n: number) => Math.round(n * 100) / 100;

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

export async function creerSiteGestion(_: ResultatCode, f: FormData): Promise<ResultatCode> {
  await exigerRole("ADMIN");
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
  await db.siteGestion.create({
    data: {
      code, nom, type, responsable: opt(f, "responsable"), convives, services,
      accesCuisineCentrale: type === "Cuisine centrale" || f.get("accesCuisineCentrale") === "on",
      utilisateur: { create: { email: `${code.toLowerCase()}@code-gestion`, nom, role: "GESTION", motDePasse: await hacherMotDePasse(motDePasse) } },
    },
  });
  revalidatePath("/admin/gestion");
  revalidatePath("/gestion");
  return { ok: true, code, motDePasse, nom };
}

export async function reinitialiserCodeGestion(_: ResultatCode, f: FormData): Promise<ResultatCode> {
  await exigerRole("ADMIN");
  const site = await db.siteGestion.findUnique({ where: { id: ent(f, "id") ?? 0 } });
  if (!site) return { erreur: "Site introuvable." };
  const motDePasse = motDePasseAleatoire();
  await db.utilisateur.update({ where: { id: site.utilisateurId }, data: { motDePasse: await hacherMotDePasse(motDePasse) } });
  await db.session.deleteMany({ where: { utilisateurId: site.utilisateurId } });
  return { ok: true, code: site.code, motDePasse, nom: site.nom };
}

export async function basculerSiteGestion(f: FormData) {
  await exigerRole("ADMIN");
  const site = await db.siteGestion.findUnique({ where: { id: ent(f, "id") ?? 0 } });
  if (!site) return;
  await db.siteGestion.update({ where: { id: site.id }, data: { actif: !site.actif } });
  await db.utilisateur.update({ where: { id: site.utilisateurId }, data: { actif: !site.actif } });
  if (site.actif) await db.session.deleteMany({ where: { utilisateurId: site.utilisateurId } });
  revalidatePath("/admin/gestion");
}

// Réglages d'un site : le gestionnaire règle ses services et objectifs ; nom, type et statut restent à l'administrateur
export async function enregistrerReglagesSite(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { u } = await exigerSiteGestion(siteId);
  const services = f.getAll("services").map(String).filter((s) => SERVICES_GESTION.includes(s));
  const convives = f.getAll("convives").map(String).filter(Boolean);
  const type = txt(f, "type") || "Autre";
  await db.siteGestion.update({
    where: { id: siteId },
    data: {
      adresse: opt(f, "adresse"), responsable: opt(f, "responsable"), services: services.length ? services : ["Déjeuner"], coutDenreeCible: decf(f, "coutDenreeCible"),
      raisonSociale: opt(f, "raisonSociale"), siret: opt(f, "siret"), tvaIntra: opt(f, "tvaIntra"), iban: opt(f, "iban"), delaiPaiement: ent(f, "delaiPaiement") ?? 30,
      // Identité, convives et accès à la cuisine centrale : choisis par l'administrateur
      ...(u.role === "ADMIN" && txt(f, "nom") ? {
        nom: txt(f, "nom"), type, accesCuisineCentrale: type === "Cuisine centrale" || f.get("accesCuisineCentrale") === "on",
        ...(convives.length ? { convives } : {}),
      } : {}),
    },
  });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/reglages?ok=1`);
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
  if (["CONVIVE", "ACHAT", "FRAIS", "VENTE"].includes(type) && libelle) {
    await db.categorieGestion.upsert({ where: { type_libelle: { type, libelle } }, update: { actif: true }, create: { type, libelle, ordre: await db.categorieGestion.count({ where: { type } }) } });
  }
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
  await exigerSiteGestion(siteId);
  const mois = moisValide(txt(f, "mois"));
  const service = txt(f, "service");
  const categories = f.getAll("categorie").map(String);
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

export async function ajouterDepense(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
  const nature = txt(f, "nature") === "FRAIS" ? "FRAIS" : "DENREES";
  const page = nature === "FRAIS" ? "frais" : "achats";
  const retour = `/gestion/${siteId}/${page}?mois=${txt(f, "date").slice(0, 7)}`;
  const date = txt(f, "date");
  let ht = decf(f, "montantHT");
  const taux = decf(f, "tauxTva") ?? 0;
  const ttcSaisi = decf(f, "montantTTC");
  if (ht === null && ttcSaisi !== null) ht = ttcSaisi / (1 + taux / 100);
  if (!dateOk(date) || ht === null || !txt(f, "categorie")) err(retour, "Date, catégorie et montant (HT ou TTC) sont obligatoires.");
  await db.depense.create({
    data: {
      siteId, nature, date: versDate(date), fournisseur: opt(f, "fournisseur"), categorie: txt(f, "categorie"), libelle: opt(f, "libelle"),
      montantHT: arrondi(ht!), tauxTva: taux, egalim: nature === "DENREES" ? (txt(f, "egalim") || "NON") : null,
    },
  });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/${page}?mois=${date.slice(0, 7)}&ok=1`);
}

export async function supprimerDepense(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
  const d = await db.depense.findFirst({ where: { id: ent(f, "id") ?? 0, siteId } });
  if (d) await db.depense.delete({ where: { id: d.id } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/${d?.nature === "FRAIS" ? "frais" : "achats"}?mois=${d ? d.date.toISOString().slice(0, 7) : ""}`);
}

export async function ajouterVente(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
  const date = txt(f, "date");
  const retour = `/gestion/${siteId}/ventes?mois=${date.slice(0, 7)}`;
  const taux = decf(f, "tauxTva") ?? 0;
  const nb = ent(f, "nbRepas");
  const prix = decf(f, "prixTTC");
  const total = decf(f, "montantTTC");
  const montantTTC = total ?? (nb !== null && prix !== null ? nb * prix : null);
  if (!dateOk(date) || montantTTC === null || !txt(f, "categorie")) err(retour, "Indiquez la date, la catégorie et soit le nombre de repas et le prix unitaire, soit le montant TTC.");
  await db.vente.create({
    data: { siteId, date: versDate(date), categorie: txt(f, "categorie"), libelle: opt(f, "libelle"), nbRepas: nb, tauxTva: taux, montantHT: arrondi(montantTTC! / (1 + taux / 100)) },
  });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}&ok=1`);
}

export async function supprimerVente(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
  const v = await db.vente.findFirst({ where: { id: ent(f, "id") ?? 0, siteId } });
  if (v) await db.vente.delete({ where: { id: v.id } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/ventes?mois=${v ? v.date.toISOString().slice(0, 7) : ""}`);
}

export async function enregistrerSalarie(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
  const id = ent(f, "id");
  const retour = `/gestion/${siteId}/personnel`;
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
  redirect(`${retour}?ok=1`);
}

export async function supprimerSalarie(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
  await db.salarie.deleteMany({ where: { id: ent(f, "id") ?? 0, siteId } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/personnel?ok=1`);
}

export async function ajouterVariablePaie(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
  const mois = moisValide(txt(f, "mois"));
  const montant = decf(f, "montantBrut");
  const salarieId = ent(f, "salarieId");
  const retour = `/gestion/${siteId}/personnel?mois=${mois}`;
  if (montant === null || !txt(f, "libelle")) err(retour, "Libellé et montant brut obligatoires.");
  if (salarieId && !(await db.salarie.findFirst({ where: { id: salarieId, siteId } }))) err(retour, "Salarié introuvable.");
  await db.variablePaie.create({ data: { siteId, salarieId, mois, libelle: txt(f, "libelle"), montantBrut: montant! } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}&ok=1#variables`);
}

export async function supprimerVariablePaie(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
  const v = await db.variablePaie.findFirst({ where: { id: ent(f, "id") ?? 0, siteId } });
  if (v) await db.variablePaie.delete({ where: { id: v.id } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/personnel?mois=${v?.mois ?? ""}#variables`);
}

export async function enregistrerInventaire(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
  const mois = moisValide(txt(f, "mois"));
  const valeur = decf(f, "valeurHT");
  if (valeur === null) await db.inventaire.deleteMany({ where: { siteId, mois } });
  else await db.inventaire.upsert({ where: { siteId_mois: { siteId, mois } }, update: { valeurHT: valeur }, create: { siteId, mois, valeurHT: valeur } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/achats?mois=${mois}&ok=1#inventaire`);
}

export async function enregistrerBudget(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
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
  const { site } = await exigerSiteGestion(siteId);
  const facture = await db.facture.findFirst({ where: { id: ent(f, "factureId") ?? 0, siteId } });
  if (!facture) redirect(`/gestion/${siteId}/factures`);
  const retour = `/gestion/${siteId}/factures/${facture.id}`;
  if (facture.statut !== "BROUILLON") err(retour, "Une facture émise ne se modifie plus : établissez un avoir.");
  return { site, facture, retour };
}

export async function creerFacture(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { site } = await exigerSiteGestion(siteId);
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
  await db.$transaction(async (tx) => {
    // Verrou par site : deux émissions simultanées ne peuvent pas prendre le même numéro
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${site.id})`;
    const numero = await numeroSuivant(tx, site.id, "FA", facture.date.getUTCFullYear());
    await tx.facture.update({ where: { id: facture.id }, data: { numero, statut: "EMISE", emiseLe: new Date() } });
  });
  revalidatePath(`/gestion/${site.id}`, "layout");
  redirect(`${retour}?emise=1`);
}

export async function marquerFacturePayee(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
  const facture = await db.facture.findFirst({ where: { id: ent(f, "factureId") ?? 0, siteId, statut: { in: ["EMISE", "PAYEE"] } } });
  if (facture) await db.facture.update({ where: { id: facture.id }, data: facture.statut === "PAYEE" ? { statut: "EMISE", payeeLe: null } : { statut: "PAYEE", payeeLe: new Date() } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/factures/${facture?.id ?? ""}`);
}

// Annulation d'une facture émise : avoir du même montant en négatif, émis immédiatement
export async function creerAvoir(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId);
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
    return a;
  });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`/gestion/${siteId}/factures/${avoir.id}?emise=1`);
}

// ---------- Facture mensuelle des repas (d'après les effectifs) ----------
// Tarifs par service et type de convive, et client facturé chaque mois
export async function enregistrerTarifsRepas(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { site } = await exigerSiteGestion(siteId);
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
  ops.push(db.siteGestion.update({ where: { id: site.id }, data: { clientNom: opt(f, "clientNom"), clientAdresse: opt(f, "clientAdresse"), clientSiret: opt(f, "clientSiret"), clientTva: opt(f, "clientTva") } }));
  await db.$transaction(ops);
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${retour}?ok=1`);
}

// Crée (ou met à jour, tant qu'elle est en brouillon) la facture des repas du mois à partir des effectifs saisis
export async function genererFactureRepas(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  const { site } = await exigerSiteGestion(siteId);
  const mois = moisValide(txt(f, "mois"));
  const retour = `/gestion/${siteId}/factures?mois=${mois}`;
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
