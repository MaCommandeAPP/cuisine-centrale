// Module HACCP (plan de maîtrise sanitaire) : accès, paramètres, conformité, tableau de bord, traçabilité.
// « espace » = l'id du code de gestion (cuisine centrale ou site), ou "cuisine" pour la cuisine par défaut (sans code).
// L'adresse /haccp/cuisine ouvre le HACCP de la cuisine centrale de travail.
import { redirect } from "next/navigation";
import type { Repas } from "@prisma/client";
import { db } from "./db";
import { utilisateurConnecte, exigerRole, type UtilisateurConnecte, exigerDroit, sitesAttribues } from "./auth";
import { cuisineCourante } from "./contexte";
import { parametresCuisine } from "./parametres";
import { espaceCuisine } from "./stock";
import { aujourdhuiISO, versDate, ajouterJours, versISO } from "./dates";
import { dateLivraisonPour } from "./livraisons";

export const TYPES_EQUIPEMENT: Record<string, { libelle: string; tMin: number | null; tMax: number | null }> = {
  CHAMBRE_POSITIVE: { libelle: "Chambre froide positive", tMin: 0, tMax: 3 },
  CHAMBRE_NEGATIVE: { libelle: "Chambre froide négative", tMin: -30, tMax: -18 },
  REFRIGERATEUR: { libelle: "Réfrigérateur", tMin: 0, tMax: 4 },
  CONGELATEUR: { libelle: "Congélateur", tMin: -30, tMax: -18 },
  CELLULE: { libelle: "Cellule de refroidissement", tMin: -5, tMax: 3 },
  VITRINE: { libelle: "Vitrine réfrigérée", tMin: 0, tMax: 4 },
  ETUVE: { libelle: "Étuve / bain-marie (chaud)", tMin: 63, tMax: null },
  CAMION: { libelle: "Caisson de camion", tMin: 0, tMax: 3 },
  AUTRE: { libelle: "Autre", tMin: null, tMax: null },
};
export const ETAPES_CUISSON: Record<string, string> = {
  CUISSON: "Cuisson (température à cœur)", REFROIDISSEMENT: "Refroidissement rapide", REMISE: "Remise en température", MAINTIEN: "Maintien au chaud",
};
export const FREQUENCES: Record<string, string> = { QUOTIDIENNE: "Tous les jours", APRES_SERVICE: "Après chaque service", HEBDOMADAIRE: "Chaque semaine", MENSUELLE: "Chaque mois" };
export const CATEGORIES_NC: Record<string, string> = {
  RECEPTION: "Réception", TEMPERATURE: "Températures", CUISSON: "Cuisson / refroidissement", NETTOYAGE: "Nettoyage", LIVRAISON: "Livraison",
  PLAT_TEMOIN: "Plats témoins", CONTROLE: "Contrôles", TRACABILITE: "Traçabilité", AUTRE: "Autre",
};

export type ContexteHaccp = { u: UtilisateurConnecte; espace: string; nom: string; cuisine: boolean; siteId: number | null; auteur: string };

/** Espace HACCP d'une cuisine centrale : son code de gestion, ou "cuisine" pour la cuisine par défaut. */
export const espaceHaccpCuisine = espaceCuisine;

/** Accès : cuisine centrale (admin, équipe cuisine, code avec le module cuisine) ou site (admin, code du site avec le module HACCP). */
export async function exigerEspaceHaccp(espace: string): Promise<ContexteHaccp> {
  if (!(await utilisateurConnecte())) redirect("/connexion");
  if (espace === "cuisine") {
    const u = await exigerDroit("haccp");
    let cuisineId: number | null;
    if (u.role === "GESTION") {
      const s = await db.siteGestion.findUnique({ where: { utilisateurId: u.id } });
      if (!s?.modules.includes("haccp") || !s.accesCuisineCentrale) redirect(s ? `/gestion/${s.id}` : "/");
      cuisineId = s!.id;
    } else cuisineId = await cuisineCourante(u);
    // HACCP de la cuisine centrale de travail (son code), sinon celui de la cuisine par défaut
    const p = await parametresCuisine(cuisineId);
    return { u, espace: espaceHaccpCuisine(cuisineId), nom: p.nomCuisine, cuisine: true, siteId: cuisineId, auteur: u.nom };
  }
  const u = await exigerRole("ADMIN", "GESTION", "CUISINE", "DIRECTEUR");
  const site = await db.siteGestion.findUnique({ where: { id: Number(espace) || 0 }, include: { equipe: { select: { id: true } } } });
  if (!site) redirect("/");
  // Code « cuisine centrale » : son propre HACCP de cuisine (droit HACCP de l'équipe sur ce code, ou le compte du code)
  if (site.accesCuisineCentrale) {
    if (u.role === "GESTION" && (site.utilisateurId !== u.id || !site.actif || !site.modules.includes("haccp"))) redirect("/gestion");
    if (u.role === "CUISINE" || u.role === "DIRECTEUR") {
      if (!u.droits.includes("haccp") || !(await sitesAttribues(u)).some((s) => s.id === site.id)) redirect("/");
    }
    const p = await parametresCuisine(site.id);
    return { u, espace: String(site.id), nom: p.nomCuisine, cuisine: true, siteId: site.id, auteur: u.role === "GESTION" ? site.responsable ?? site.nom : u.nom };
  }
  if (u.role === "DIRECTEUR") redirect("/direction");
  // Compte de l'équipe : code de gestion attribué qui a le module HACCP
  if (u.role === "CUISINE" && (!site.equipe.some((x) => x.id === u.id) || !site.modules.includes("haccp") || !(u.droits.includes("haccp") || u.droits.includes("haccp_site")))) redirect("/");
  if (u.role === "GESTION" && (site.utilisateurId !== u.id || !site.actif || !site.modules.includes("haccp"))) redirect("/gestion");
  return { u, espace: String(site.id), nom: site.nom, cuisine: false, siteId: site.id, auteur: u.role === "GESTION" ? site!.responsable ?? site!.nom : u.nom };
}

/** Commandes produites par une cuisine centrale : celles des clients qu'elle livre (sans cuisine précisée : toutes). */
export const filtreCuisineCommandes = (cuisineId: number | null | undefined) => (cuisineId ? { etablissement: { cuisineId } } : {});

/** Paramètres de l'espace ; au premier accès, un paramétrage type est créé (modifiable). */
export async function parametresHaccp(espace: string) {
  const p = await db.haccpParametres.findUnique({ where: { espace } });
  if (p) return p;
  const cuisine = espace === "cuisine" || !!(await db.siteGestion.findFirst({ where: { id: Number(espace) || 0, accesCuisineCentrale: true }, select: { id: true } }));
  const equipements = cuisine
    ? [["Chambre froide produits finis", "CHAMBRE_POSITIVE"], ["Chambre froide matières premières", "CHAMBRE_POSITIVE"], ["Chambre froide négative", "CHAMBRE_NEGATIVE"], ["Cellule de refroidissement", "CELLULE"]]
    : [["Réfrigérateur cuisine", "REFRIGERATEUR"], ["Congélateur", "CONGELATEUR"], ["Bain-marie / étuve de service", "ETUVE"]];
  await db.haccpEquipement.createMany({ data: equipements.map(([nom, type], i) => ({ espace, nom, type, tMin: TYPES_EQUIPEMENT[type].tMin, tMax: TYPES_EQUIPEMENT[type].tMax, ordre: i })) });
  const taches: [string, string, string, string, string][] = [
    ["Cuisson", "Plans de travail", "APRES_SERVICE", "Détergent-désinfectant alimentaire", "Nettoyer, rincer, désinfecter, laisser sécher"],
    ["Cuisson", "Matériel de cuisson (marmites, sauteuses, fours)", "APRES_SERVICE", "Dégraissant alimentaire", "Démonter, laver, rincer, sécher"],
    ["Plonge", "Sols", "QUOTIDIENNE", "Détergent-désinfectant sols", "Balayer, laver, rincer, raclette"],
    ["Chambres froides", "Chambres froides (parois, étagères)", "HEBDOMADAIRE", "Détergent-désinfectant", "Vider, laver, désinfecter, ranger en FIFO"],
    ["Réception", "Poubelles et local déchets", "QUOTIDIENNE", "Détergent-désinfectant", "Vider, laver, désinfecter"],
    ["Préparations froides", "Hottes et filtres", "MENSUELLE", "Dégraissant", "Démonter les filtres, laver en machine"],
    ...(cuisine ? [["Conditionnement", "Operculeuse et bacs gastronormes", "APRES_SERVICE", "Détergent-désinfectant", "Laver, désinfecter, sécher"] as [string, string, string, string, string], ["Quai de livraison", "Caissons des camions", "QUOTIDIENNE", "Détergent-désinfectant", "Laver et désinfecter après la tournée"] as [string, string, string, string, string]] : []),
  ];
  await db.haccpTache.createMany({ data: taches.map(([zone, element, frequence, produit, methode], i) => ({ espace, zone, element, frequence, produit, methode, ordre: i })) });
  return db.haccpParametres.create({ data: { espace } });
}

export type Params = Awaited<ReturnType<typeof parametresHaccp>>;

export const conformeReleve = (v: number, e: { tMin: number | null; tMax: number | null }) => (e.tMin === null || v >= e.tMin) && (e.tMax === null || v <= e.tMax);

const minutes = (h?: string | null) => { const m = h?.match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export function dureeEntre(debut?: string | null, fin?: string | null) {
  const a = minutes(debut), b = minutes(fin);
  if (a === null || b === null) return null;
  return b >= a ? b - a : b + 1440 - a;
}
/** Conformité d'un enregistrement de cuisson / refroidissement / remise en température. */
export function evaluerCuisson(p: Params, etape: string, tDebut: number | null, tFin: number | null, duree: number | null) {
  const motifs: string[] = [];
  if (tFin === null) motifs.push("température finale manquante");
  else if (etape === "CUISSON" && tFin < p.tCuissonMin) motifs.push(`cœur ${tFin} °C < ${p.tCuissonMin} °C`);
  else if (etape === "MAINTIEN" && tFin < p.tMaintienChaudMin) motifs.push(`maintien ${tFin} °C < ${p.tMaintienChaudMin} °C`);
  else if (etape === "REFROIDISSEMENT") {
    if (tFin > p.tRefroidFin) motifs.push(`fin ${tFin} °C > ${p.tRefroidFin} °C`);
    if (duree !== null && duree > p.dureeRefroidMax) motifs.push(`durée ${duree} min > ${p.dureeRefroidMax} min`);
    if (duree === null) motifs.push("heures de début et de fin à renseigner");
  } else if (etape === "REMISE") {
    if (tFin < p.tRemiseMin) motifs.push(`${tFin} °C < ${p.tRemiseMin} °C`);
    if (duree !== null && duree > p.dureeRemiseMax) motifs.push(`durée ${duree} min > ${p.dureeRemiseMax} min`);
  }
  return { conforme: motifs.length === 0, motifs };
}

/** Recettes du jour : production de la cuisine (pour la consommation de J+1, liaison froide) ou menus attribués au site. */
export async function recettesDuJour(ctx: ContexteHaccp, dateISO: string) {
  if (ctx.cuisine) {
    const conso = ajouterJours(versDate(dateISO), 1);
    const lignes = await db.ligneCommande.findMany({
      where: { commande: { date: conso, statut: { not: "BROUILLON" }, ...filtreCuisineCommandes(ctx.siteId) } },
      include: { commande: { select: { repas: true } }, recette: { include: { liees: { include: { enfant: true } } } } },
    });
    const m = new Map<string, { recetteId: number; nom: string; repas: Repas; portions: number }>();
    for (const l of lignes) for (const r of [l.recette, ...l.recette.liees.map((x) => x.enfant)]) {
      const k = `${r.id}|${l.commande.repas}`;
      const v = m.get(k) ?? { recetteId: r.id, nom: r.nom, repas: l.commande.repas, portions: 0 };
      v.portions += l.quantite; m.set(k, v);
    }
    return { consommation: versISO(conso), liste: [...m.values()].sort((a, b) => a.repas.localeCompare(b.repas) || a.nom.localeCompare(b.nom)) };
  }
  const menus = await db.menu.findMany({ where: { date: versDate(dateISO), carte: { siteId: ctx.siteId } }, include: { plats: { include: { recette: true } } } });
  return { consommation: dateISO, liste: menus.flatMap((mm) => mm.plats.map((p) => ({ recetteId: p.recetteId, nom: p.recette.nom, repas: mm.repas, portions: 0 }))) };
}

/** Besoins de matières par recette et par produit pour une date de consommation (cuisine centrale). */
export async function besoinsParRecette(dateConso: Date, repas: Repas, cuisineId: number | null = null) {
  const commandes = await db.commande.findMany({
    where: { date: dateConso, repas, statut: { not: "BROUILLON" }, ...filtreCuisineCommandes(cuisineId) },
    include: { etablissement: true, lignes: { include: { recette: { include: { ingredients: { include: { produit: true, grammages: true } }, liees: { include: { enfant: { include: { ingredients: { include: { produit: true, grammages: true } } } } } } } } } } },
  });
  const m = new Map<string, { produitId: number; produit: string; unite: string; recetteId: number; recette: string; quantite: number }>();
  for (const c of commandes) for (const l of c.lignes) for (const r of [l.recette, ...l.recette.liees.map((x) => x.enfant)]) {
    for (const ing of r.ingredients) {
      const g = ing.grammages.find((x) => x.typeConviveId === l.typeConviveId);
      if (!g) continue;
      const k = `${ing.produitId}|${r.id}`;
      const v = m.get(k) ?? { produitId: ing.produitId, produit: ing.produit.nom, unite: ing.produit.uniteBase, recetteId: r.id, recette: r.nom, quantite: 0 };
      v.quantite += l.quantite * g.quantite * c.etablissement.coefficient * (1 + r.tauxPerte / 100);
      m.set(k, v);
    }
  }
  return [...m.values()].map((v) => ({ ...v, quantite: Math.round(v.quantite) }));
}

const debutJour = (iso: string) => new Date(`${iso}T00:00:00`);

/** Tâches de nettoyage dues à une date (selon leur fréquence et la dernière réalisation). */
export async function tachesDues(espace: string, dateISO: string) {
  const date = versDate(dateISO);
  const taches = await db.haccpTache.findMany({ where: { espace, actif: true }, orderBy: [{ zone: "asc" }, { ordre: "asc" }], include: { realisations: { orderBy: { date: "desc" }, take: 1, where: { date: { lte: date }, fait: true } } } });
  return taches.map((t) => {
    const derniere = t.realisations[0]?.date ?? null;
    const ecart = derniere ? Math.round((date.getTime() - derniere.getTime()) / 86400000) : null;
    const faiteCeJour = ecart === 0;
    const due = faiteCeJour || t.frequence === "QUOTIDIENNE" || t.frequence === "APRES_SERVICE" || ecart === null
      || (t.frequence === "HEBDOMADAIRE" && ecart >= 7) || (t.frequence === "MENSUELLE" && ecart >= 30);
    return { ...t, derniere, faiteCeJour, due };
  });
}

/** Tableau de bord : ce qui reste à faire aujourd'hui et les alertes. */
export async function tableauDeBordHaccp(ctx: ContexteHaccp) {
  const p = await parametresHaccp(ctx.espace);
  const jour = aujourdhuiISO();
  const date = versDate(jour);
  const debut = debutJour(jour);
  const [equipements, taches, ncOuvertes, lotsAlerte, temoinsADetruire, temoinsJour, controlesEcheance, recettes, depuis30] = await Promise.all([
    db.haccpEquipement.findMany({ where: { espace: ctx.espace, actif: true }, orderBy: { ordre: "asc" }, include: { releves: { where: { le: { gte: debut } }, orderBy: { le: "desc" } } } }),
    tachesDues(ctx.espace, jour),
    db.haccpNonConformite.findMany({ where: { espace: ctx.espace, statut: "OUVERTE" }, orderBy: { le: "desc" } }),
    db.haccpLot.findMany({ where: { espace: ctx.espace, restant: { gt: 0 }, dlc: { lte: ajouterJours(date, p.alerteDlcJours) } }, orderBy: { dlc: "asc" } }),
    db.haccpPlatTemoin.count({ where: { espace: ctx.espace, detruitLe: null, conserverJusquau: { lt: date } } }),
    db.haccpPlatTemoin.count({ where: { espace: ctx.espace, date } }),
    db.haccpControle.findMany({ where: { espace: ctx.espace, prochain: { lte: ajouterJours(date, 7) } }, orderBy: { prochain: "asc" } }),
    recettesDuJour(ctx, jour),
    conformite30(ctx.espace),
  ]);
  const relevesManquants = equipements.filter((e) => e.releves.length < e.relevesParJour).map((e) => ({ nom: e.nom, faits: e.releves.length, attendus: e.relevesParJour }));
  const horsLimites = equipements.flatMap((e) => e.releves.filter((r) => !r.conforme).map((r) => ({ nom: e.nom, valeur: r.valeur })));
  const nettoyageAFaire = taches.filter((t) => t.due && !t.faiteCeJour);
  // Contrôles déjà renouvelés : on ne garde que la dernière échéance de chaque type
  const vus = new Set<string>();
  const echeances = controlesEcheance.filter((c) => { if (vus.has(c.type)) return false; vus.add(c.type); return true; });
  let livraisons: { etablissement: string; temperature: number; le: Date | null }[] = [];
  if (ctx.cuisine) {
    const arrets = await db.arretLivraison.findMany({ where: { temperature: { gt: p.tLivraisonMax }, livreLe: { gte: ajouterJours(date, -7) }, ...(ctx.siteId ? { tourneeJour: { tournee: { cuisineId: ctx.siteId } } } : {}) }, include: { etablissement: true }, orderBy: { livreLe: "desc" } });
    livraisons = arrets.map((a) => ({ etablissement: a.etablissement.nom, temperature: a.temperature!, le: a.livreLe }));
  }
  return { p, jour, equipements, relevesManquants, horsLimites, nettoyageAFaire, taches, ncOuvertes, lotsAlerte, temoinsADetruire, temoinsJour, echeances, recettes, depuis30, livraisons };
}

/** Taux de conformité des enregistrements sur 30 jours. */
export async function conformite30(espace: string) {
  const depuis = ajouterJours(versDate(aujourdhuiISO()), -30);
  const [r, c, rec] = await Promise.all([
    db.haccpReleve.groupBy({ by: ["conforme"], where: { equipement: { espace }, le: { gte: depuis } }, _count: true }),
    db.haccpCuisson.groupBy({ by: ["conforme"], where: { espace, date: { gte: depuis } }, _count: true }),
    db.haccpReception.groupBy({ by: ["conforme"], where: { espace, le: { gte: depuis } }, _count: true }),
  ]);
  const tot = [...r, ...c, ...rec].reduce((t, x) => ({ n: t.n + x._count, ok: t.ok + (x.conforme ? x._count : 0) }), { n: 0, ok: 0 });
  return { total: tot.n, taux: tot.n ? Math.round((tot.ok / tot.n) * 1000) / 10 : null };
}

/** Crée une non-conformité (appelée automatiquement par les enregistrements non conformes). */
export async function ouvrirNonConformite(espace: string, categorie: string, description: string, action: string | null, auteur: string, source: string) {
  return db.haccpNonConformite.create({ data: { espace, categorie, description, action, responsable: auteur, source } });
}

/** Traçabilité descendante : d'un numéro de lot aux établissements livrés. */
export async function tracerLot(espace: string, numero: string, cuisine = espace === "cuisine") {
  const lots = await db.haccpLot.findMany({
    where: { espace, numeroLot: { equals: numero.trim(), mode: "insensitive" } },
    include: { reception: true, utilisations: { orderBy: { date: "asc" } } },
  });
  const resultat = [];
  for (const lot of lots) {
    const usages = [];
    for (const u of lot.utilisations) {
      // Production du jour u.date → établissements qui ont commandé la recette (ou le plat dont elle est la fiche associée)
      const conso = cuisine ? ajouterJours(u.date, 1) : u.date;
      const livraison = await dateLivraisonPour(conso);
      const parents = u.recetteId ? (await db.recetteLiee.findMany({ where: { enfantId: u.recetteId } })).map((x) => x.parentId) : [];
      const lignes = u.recetteId ? await db.ligneCommande.findMany({
        where: { recetteId: { in: [u.recetteId, ...parents] }, commande: { date: conso, repas: u.repas, statut: { not: "BROUILLON" } } },
        include: { commande: { include: { etablissement: { include: { arrets: { where: { tourneeJour: { date: livraison } }, include: { tourneeJour: { include: { tournee: true } } } } } } } } , typeConvive: true },
      }) : [];
      const etabs = new Map<number, { nom: string; portions: number; livraison: string | null; temperature: number | null }>();
      for (const l of lignes) {
        const e = l.commande.etablissement;
        const a = e.arrets[0];
        const v = etabs.get(e.id) ?? { nom: e.nom, portions: 0, livraison: a?.livreLe ? a.livreLe.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }) + (a.tourneeJour?.tournee ? ` · ${a.tourneeJour.tournee.nom}` : "") : null, temperature: a?.temperature ?? null };
        v.portions += l.quantite; etabs.set(e.id, v);
      }
      usages.push({ ...u, consommation: conso, etablissements: [...etabs.values()] });
    }
    resultat.push({ lot, usages });
  }
  return resultat;
}
