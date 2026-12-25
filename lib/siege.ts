// Accueil et suivi du siège : ce qui attend une décision, l'analyse des sites et l'avancement de leurs saisies.
import { cache } from "react";
import type { SiteGestion } from "@prisma/client";
import { db } from "./db";
import { LIBELLE_CLOTURE } from "./cloture";
import { aujourdhuiISO, versISO } from "./dates";
import { analyseSite, bornesDecade, debutMois, decadeTerminee, DECADES, libelleMois, LIBELLE_ENVOI, moisCourant, moisSuivant } from "./gestion";
import { estVendu } from "./modules-vendus";
import type { Saisie } from "./siege-calcul";

// Une analyse fait une quinzaine de requêtes : par lots, pour ne pas saturer la base quand il y a beaucoup de sites
const LOT = 6;
async function parLots<T, R>(l: T[], f: (x: T) => Promise<R>): Promise<R[]> {
  const r: R[] = [];
  for (let i = 0; i < l.length; i += LOT) r.push(...(await Promise.all(l.slice(i, i + LOT).map(f))));
  return r;
}
const analyse = cache(analyseSite);
export const analyserSites = <T extends { id: number }>(sites: T[], debut: string, fin: string) => parLots(sites, async (s) => ({ s, a: await analyse(s.id, debut, fin) }));
/** Les mêmes sites, mois par mois. */
export async function analyserMois(sites: { id: number }[], mois: string[]) {
  const l = await parLots(mois.flatMap((m) => sites.map((s) => ({ m, s }))), async ({ m, s }) => ({ m, a: await analyse(s.id, m, m) }));
  return mois.map((m) => ({ mois: m, analyses: l.filter((x) => x.m === m).map((x) => x.a) }));
}

/* ----- À traiter ----- */

/** Factures envoyées et mois terminés qui attendent le siège (pastille de l'app « Contrôle de gestion »). */
export const attenteSiege = cache(async () => {
  const [factures, clotures] = await Promise.all([
    db.envoiDecade.findMany({ where: { statut: { in: ["ENVOYE", "VISE"] }, site: { actif: true } }, select: { mois: true }, orderBy: { mois: "asc" } }),
    db.clotureMois.findMany({ where: { statut: { in: ["SOUMIS", "VALIDE"] }, site: { actif: true } }, select: { mois: true }, orderBy: { mois: "asc" } }),
  ]);
  return { factures, clotures };
});

export type Tache = { cle: string; nombre: number; titre: string; detail: string; lien: string; ton: "urgent" | "normal" | "info" };
const s = (n: number) => (n > 1 ? "s" : "");

export async function tachesSiege(sites: SiteGestion[], vendus: string[] | null | undefined): Promise<Tache[]> {
  const dernier = moisSuivant(moisCourant(), -1), nom = libelleMois(dernier).toLowerCase();
  const avecCompte = sites.filter((x) => x.modules.includes("frais") || x.modules.includes("pilotage"));
  const [{ factures, clotures }, envois, clos, refusees, limite, comptes, incompletes, sansPrix, brouillons] = await Promise.all([
    attenteSiege(),
    db.envoiDecade.findMany({ where: { mois: { in: [dernier, moisCourant()] } }, select: { siteId: true, mois: true, decade: true, statut: true } }),
    db.clotureMois.count({ where: { mois: dernier, statut: "CLOTURE", siteId: { in: avecCompte.map((x) => x.id) } } }),
    db.cession.findMany({ where: { deSiteId: null, statut: "REFUSEE" }, select: { mois: true }, orderBy: { mois: "asc" } }),
    db.dateCloture.findUnique({ where: { mois: dernier } }),
    db.utilisateur.count({ where: { role: { in: ["ADMIN", "DIRECTEUR", "CUISINE"] }, actif: true, motDePasse: null } }),
    db.recette.count({ where: { actif: true, ingredients: { none: {} } } }),
    db.produit.count({ where: { actif: true, prixCond: 0 } }),
    db.brouillonRecetteIA.count(),
  ]);
  const manquantes = [dernier, moisCourant()].flatMap((mois) => decadesManquantes(sites, mois, envois.filter((e) => e.mois === mois), vendus).map((x) => ({ ...x, mois })));
  const sitesEnRetard = new Set(manquantes.map((x) => x.siteId)).size;
  const fiches = estVendu(vendus, "referentiels") || estVendu(vendus, "cuisine");
  const taches: Tache[] = [
    { cle: "factures", nombre: factures.length, titre: `envoi${s(factures.length)} de factures à contrôler`, detail: factures[0] ? `le plus ancien : ${libelleMois(factures[0].mois).toLowerCase()}` : "", lien: `/admin/gestion/envois?mois=${factures[0]?.mois}`, ton: "normal" },
    { cle: "manquantes", nombre: manquantes.length, titre: `décade${s(manquantes.length)} à envoyer ou à corriger`, detail: `par ${sitesEnRetard} site${s(sitesEnRetard)}`, lien: `/admin/gestion/suivi?mois=${manquantes[0]?.mois}`, ton: "urgent" },
    { cle: "clotures", nombre: clotures.length, titre: `mois à clôturer`, detail: "les saisies du site sont terminées", lien: `/admin/gestion/cloture?mois=${clotures[0]?.mois}`, ton: "normal" },
    { cle: "refusees", nombre: refusees.length, titre: `charge${s(refusees.length)} du siège refusée${s(refusees.length)}`, detail: "à corriger ou à retirer", lien: `/admin/gestion/cessions?mois=${refusees[0]?.mois}`, ton: "urgent" },
    { cle: "limite", nombre: !limite && clos < avecCompte.length ? 1 : 0, titre: "date limite à fixer", detail: `saisies de ${nom}`, lien: `/admin/gestion/cloture?mois=${dernier}`, ton: "normal" },
    { cle: "comptes", nombre: comptes, titre: `compte${s(comptes)} jamais activé${s(comptes)}`, detail: "lien de connexion à remettre", lien: "/admin/utilisateurs?filtre=attente", ton: "info" },
    ...(fiches ? [
      { cle: "brouillons", nombre: brouillons, titre: `fiche${s(brouillons)} de l'IA à relire`, detail: "avant de les utiliser", lien: "/admin/recettes/ia", ton: "info" as const },
      { cle: "incompletes", nombre: incompletes, titre: `fiche${s(incompletes)} recette sans ingrédient`, detail: "à remplir, avec l'IA si besoin", lien: "/admin/recettes", ton: "info" as const },
      { cle: "prix", nombre: sansPrix, titre: `produit${s(sansPrix)} sans prix`, detail: "le coût des fiches est incomplet", lien: "/admin/produits", ton: "info" as const },
    ] : []),
  ];
  const rang = { urgent: 0, normal: 1, info: 2 };
  return taches.filter((t) => t.nombre > 0).sort((a, b) => rang[a.ton] - rang[b.ton]);
}

type EnvoiLu = { siteId: number; decade: number; statut: string };
/** Décades finies que les sites n'ont pas envoyées, ou à renvoyer après correction. Avant la création du site, rien n'est attendu. */
function decadesManquantes(sites: SiteGestion[], mois: string, envois: EnvoiLu[], vendus: string[] | null | undefined) {
  if (!estVendu(vendus, "achats")) return [];
  return sites.filter((x) => x.modules.includes("achats")).flatMap((x) => DECADES.filter((d) => {
    const e = envois.find((y) => y.siteId === x.id && y.decade === d);
    return e ? e.statut === "A_CORRIGER" : decadeTerminee(mois, d) && versISO(bornesDecade(mois, d).finIncluse) >= versISO(x.creeLe);
  }).map((decade) => ({ siteId: x.id, decade })));
}

/* ----- Suivi des saisies ----- */

export const COLONNES_SUIVI = ["Effectifs", "1re décade", "2e décade", "3e décade", "Ventes", "Paie", "Inventaire", "Clôture"] as const;

/** Où en est chaque site dans ses saisies du mois : une case par colonne de COLONNES_SUIVI. */
export async function suiviSaisies(sites: SiteGestion[], mois: string, vendus: string[] | null | undefined) {
  const ids = { in: sites.map((x) => x.id) }, periode = { gte: debutMois(mois), lt: debutMois(moisSuivant(mois)) }, fini = mois < moisCourant();
  const [jours, envois, ventes, facturesClients, paies, salaries, inventaires, clotures] = await Promise.all([
    db.frequentation.groupBy({ by: ["siteId", "date"], where: { siteId: ids, date: periode, nbRepas: { gt: 0 } } }),
    db.envoiDecade.findMany({ where: { siteId: ids, mois }, select: { siteId: true, decade: true, statut: true, nbFactures: true } }),
    db.vente.groupBy({ by: ["siteId"], where: { siteId: ids, date: periode }, _count: true }),
    db.facture.groupBy({ by: ["siteId"], where: { siteId: ids, OR: [{ mois }, { mois: null, date: periode }], statut: { in: ["EMISE", "PAYEE"] } }, _count: true }),
    db.paieReelle.findMany({ where: { siteId: ids, mois }, select: { siteId: true } }),
    db.salarie.groupBy({ by: ["siteId"], where: { siteId: ids, entreeLe: { lt: periode.lt }, OR: [{ sortieLe: null }, { sortieLe: { gte: periode.gte } }] }, _count: true }),
    db.inventaire.findMany({ where: { siteId: ids, mois }, select: { siteId: true } }),
    db.clotureMois.findMany({ where: { siteId: ids, mois } }),
  ]);
  const nb = (l: { siteId: number; _count: number }[], id: number) => l.find((x) => x.siteId === id)?._count ?? 0;
  const sans = (page = ""): Saisie => ({ etat: "sans", texte: "", page });
  const aVenir = (page: string): Saisie => ({ etat: "attente", texte: fini ? "—" : "En cours", page });
  return sites.map((x) => {
    const m = (cle: string) => x.modules.includes(cle) && estVendu(vendus, cle);
    const siens = envois.filter((e) => e.siteId === x.id), manquantes = decadesManquantes([x], mois, siens, vendus).map((d) => d.decade);
    const joursSaisis = jours.filter((j) => j.siteId === x.id).map((j) => versISO(j.date)).sort(), dernierJour = joursSaisis.at(-1);
    // Effectifs du mois en cours : à jour si le dernier jour saisi a moins d'une semaine
    const effectifsAJour = !!dernierJour && (fini || (Date.parse(aujourdhuiISO()) - Date.parse(dernierJour)) / 86400000 <= 7);
    const nbVentes = nb(ventes, x.id) + nb(facturesClients, x.id);
    const c = clotures.find((y) => y.siteId === x.id);
    // Site créé après ce mois et sans saisie : rien n'est attendu
    const attendu = versISO(x.creeLe).slice(0, 7) <= mois || joursSaisis.length > 0 || siens.length > 0 || nbVentes > 0;
    const manque = (texte: string, page: string): Saisie => (attendu ? { etat: "manque", texte, page } : { etat: "attente", texte: "—", page });
    const cases: Saisie[] = [
      !m("effectifs") ? sans() : dernierJour ? { etat: effectifsAJour ? "fait" : "partiel", texte: `${joursSaisis.length} j, au ${dernierJour.slice(8)}/${dernierJour.slice(5, 7)}`, page: "effectifs" }
        : !fini && Number(aujourdhuiISO().slice(8)) <= 7 ? aVenir("effectifs") : manque("Aucun effectif", "effectifs"),
      ...DECADES.map((d): Saisie => {
        const e = siens.find((y) => y.decade === d);
        if (!m("achats")) return sans();
        if (e) return { etat: e.statut === "A_CORRIGER" ? "partiel" : "fait", texte: `${LIBELLE_ENVOI[e.statut]} · ${e.nbFactures}`, page: "achats" };
        return manquantes.includes(d) ? { etat: "manque", texte: "Non envoyée", page: "achats" } : aVenir("achats");
      }),
      !m("ventes") && !m("factures") ? sans() : nbVentes ? { etat: "fait", texte: `${nbVentes} ligne${s(nbVentes)}`, page: m("ventes") ? "ventes" : "factures" }
        : fini ? manque("Aucune vente", m("ventes") ? "ventes" : "factures") : aVenir(m("ventes") ? "ventes" : "factures"),
      !m("personnel") || !nb(salaries, x.id) ? sans() : paies.some((y) => y.siteId === x.id) ? { etat: "fait", texte: "Journal saisi", page: "personnel" }
        : fini ? { etat: "attente", texte: "Paie estimée", page: "personnel" } : aVenir("personnel"),
      !m("achats") ? sans() : inventaires.some((y) => y.siteId === x.id) ? { etat: "fait", texte: "Saisi", page: "stocks" } : fini ? manque("Non saisi", "stocks") : aVenir("stocks"),
      !m("frais") && !m("pilotage") ? sans() : c ? { etat: c.statut === "A_CORRIGER" ? "partiel" : "fait", texte: LIBELLE_CLOTURE[c.statut], page: "compte" } : fini ? manque("Pas terminé", "compte") : aVenir("compte"),
    ];
    return { site: x, cases };
  });
}
