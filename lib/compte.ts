// Compte du mois d'un site : N-1, FDM (estimation de fin de mois) et Compte (montants contrôlés par le siège).
import { redirect } from "next/navigation";
import type { SiteGestion } from "@prisma/client";
import { db } from "./db";
import { analyseSite, depensesDesMois, euros, exigerSiteGestion, modifierGestion, livraisonsAFacturer, moisSuivant, repasAFacturer } from "./gestion";
import { ACTIVITE, cleControle, construireCompte, groupeValide, JOURS_SERVIS, ligneControlee, REPAS, provisionActive, GROUPES_FRAIS, RUBRIQUE_INTERIM, RUBRIQUE_PERSONNEL_CEDE, type GroupeFrais, type LigneCompte, type Mouvements } from "./compte-calcul";
import { estVendu } from "./modules-vendus";

/** Le compte s'ouvre avec le module « Frais généraux » ou « Budget et rapport » ; les saisies demandent « Frais généraux ». */
export async function exigerCompte(siteId: number, modifier = false) {
  const r = await exigerSiteGestion(siteId, undefined, modifier);
  const ouvert = (m: string) => r.site.modules.includes(m) && estVendu(r.u.vendus, m);
  if (!ouvert("frais") && !ouvert("pilotage")) redirect(`/gestion/${siteId}?module=ferme`);
  // Les décades à envoyer dépendent du code, pas de ce que la personne peut ouvrir
  return { ...r, ouvert, decades: r.site.modulesDuSite.includes("achats") && estVendu(r.u.vendus, "achats") };
}

/** Saisie d'une facture ou d'une provision : frais généraux, personnel, ou les deux. */
export async function exigerSaisie(siteId: number) {
  const r = await modifierGestion(siteId, "frais", "personnel");
  const ouvert = (m: string) => r.site.modules.includes(m) && estVendu(r.u.vendus, m);
  if (!ouvert("frais") && !ouvert("personnel")) redirect(`/gestion/${siteId}?module=ferme`);
  return { ...r, ouvert };
}

/** Droit de saisir dans une ligne du compte : module « Personnel » pour le personnel, « Frais généraux » pour les autres. */
export const moduleDuGroupe = (g: GroupeFrais) => (g === "PERSONNEL" ? "personnel" : "frais");

/** Page où se voient les factures et provisions d'une ligne du compte. */
export const pageDuGroupe = (siteId: number, g: string, mois: string, onglet = "factures") =>
  g === "PERSONNEL" ? `/gestion/${siteId}/personnel?mois=${mois}&onglet=${onglet}` : `/gestion/${siteId}/compte?mois=${mois}&poste=${g}`;

/** Rubriques de frais (masquées comprises) avec leur ligne du compte. */
export async function rubriquesFrais() {
  const l = await db.categorieGestion.findMany({ where: { type: "FRAIS" }, orderBy: { ordre: "asc" } });
  const groupes = new Map(l.map((c) => [c.libelle, groupeValide(c.groupe)]));
  return { rubriques: l.filter((c) => c.actif).map((c) => ({ libelle: c.libelle, groupe: groupeValide(c.groupe) })), groupeDe: (rubrique: string): GroupeFrais => groupes.get(rubrique) ?? ([RUBRIQUE_INTERIM, RUBRIQUE_PERSONNEL_CEDE].includes(rubrique) ? "PERSONNEL" : "GENERAUX") };
}

/** Lignes du compte calculées sur les saisies du moment, même si le mois est clôturé. */
export async function mouvementsDuMois(site: SiteGestion, mois: string, groupeDe: (r: string) => GroupeFrais): Promise<Mouvements> {
  const [a, depenses, toutesProvisions, aFacturer, controles, { modules }] = await Promise.all([
    analyseSite(site.id, mois, mois),
    db.depense.findMany({ where: { siteId: site.id, ...depensesDesMois([mois]) }, select: { nature: true, categorie: true, montantHT: true, envoi: { select: { statut: true } } } }),
    db.provision.findMany({ where: { siteId: site.id, moisDebut: { lte: mois } }, include: { soldes: { select: { mois: true } } } }),
    resteAFacturer(site, mois),
    db.controleCompte.findMany({ where: { siteId: site.id, mois } }),
    db.siteGestion.findUniqueOrThrow({ where: { id: site.id }, select: { modules: true } }), // ceux du code, quelle que soit la personne
  ]);
  const provisions = toutesProvisions.filter((x) => provisionActive(x, mois));
  const p = a.paies[0];
  // Le total du journal de paie, une fois saisi, remplace la paie calculée
  const salaires = p.brut + p.charges - p.primes - p.autresVariables, paie = p.reelle === null ? "paie calculée, journal de paie non saisi" : "d'après le journal de paie";

  const parCle = new Map(controles.map((c) => [cleControle(c.poste, c.libelle), c.montant]));
  // Sans le module Achats, le site n'envoie pas de décade : ses factures se contrôlent avec le reste de la ligne
  const parDecade = modules.includes("achats");
  const ligne = (poste: string, libelle: string, fdm: number, concerne?: (d: (typeof depenses)[number]) => boolean, note?: string) => {
    const l = concerne ? depenses.filter((d) => concerne(d) && (parDecade || d.envoi)) : [], controlees = l.filter((d) => d.envoi?.statut === "CONTROLE");
    const total = (x: typeof l) => -x.reduce((t, d) => t + d.montantHT, 0);
    return ligneControlee(libelle, fdm, { total: total(l), controlees: controlees.length ? total(controlees) : null }, parCle.get(cleControle(poste, libelle)), note);
  };
  const frais = (poste: string, rubrique: string, fdm: number, note?: string) => {
    const provision = provisions.filter((x) => x.categorie === rubrique).reduce((t, x) => t + x.montantHT, 0);
    return ligne(poste, rubrique, fdm, (d) => d.nature === "FRAIS" && d.categorie === rubrique, note ?? (provision ? `dont ${euros(provision, 2)} de provision` : undefined));
  };

  const ventes: LigneCompte[] = [];
  if (a.ventesRepasHT) ventes.push(ligne("VENTES", "Ventes saisies", a.ventesRepasHT));
  if (a.facturesHT) ventes.push(ligne("VENTES", "Factures émises", a.facturesHT));
  if (aFacturer) ventes.push(ligne("VENTES", "Repas à facturer (estimation)", aFacturer, undefined, "facture client pas encore émise"));

  const postes: Mouvements["postes"] = {
    VENTES: ventes,
    DENREES: [
      ligne("DENREES", "Achats", -a.achatsHT, (d) => d.nature === "DENREES"),
      ...(a.cessions.some((c) => c.nature === "DENREES") ? [ligne("DENREES", "Cessions", -a.cessionsDenrees)] : []),
      ligne("DENREES", "Variation de stock", a.achatsHT + a.cessionsDenrees - a.denrees),
    ],
    PERSONNEL: [
      ligne("PERSONNEL", "Salaires chargés", -salaires, undefined, paie),
      ligne("PERSONNEL", "Primes chargées", -p.primes, undefined, paie),
      ligne("PERSONNEL", "Heures supplémentaires et variables", -p.autresVariables, undefined, paie),
      frais("PERSONNEL", RUBRIQUE_INTERIM, -p.interim),
      ...[...p.autres].map(([libelle, montant]) => frais("PERSONNEL", libelle, -montant)),
    ],
    TRANSPORTS: [], GENERAUX: [], FINANCIERS: [], GESTION: [],
  };
  const rubriques = new Map<string, number>();
  const ajouter = (l: { categorie: string; montantHT: number }[]) => l.forEach((d) => rubriques.set(d.categorie, (rubriques.get(d.categorie) ?? 0) - d.montantHT));
  ajouter([...depenses, ...a.cessions].filter((d) => d.nature === "FRAIS"));
  ajouter(provisions);
  for (const g of GROUPES_FRAIS) postes[g.code] = [...rubriques].filter(([r]) => groupeDe(r) === g.code).map(([r, fdm]) => frais(g.code, r, fdm)).sort((x, y) => x.fdm - y.fdm);
  const activite = [ligne(ACTIVITE, JOURS_SERVIS, a.jours), ligne(ACTIVITE, REPAS, a.repas)];

  const s = a.saisies;
  return { jours: a.jours, repas: a.repas, activite, postes, vide: !(s.frequentation || s.achats || s.frais || s.ventes || a.facturesHT || p.interim || a.cessions.length) };
}

/** Repas servis ou livrés, au tarif du site, dont la facture n'est pas encore émise. */
async function resteAFacturer(site: SiteGestion, mois: string) {
  if (site.accesCuisineCentrale) {
    const livraisons = (await livraisonsAFacturer(site, mois)).clients.reduce((t, c) => t + c.totalHT, 0);
    if (livraisons) return livraisons;
    // Mois déjà facturé client par client : les effectifs repris des mêmes commandes ne se facturent pas une seconde fois
    if (await db.facture.count({ where: { siteId: site.id, type: "LIVRAISONS", mois, statut: { in: ["EMISE", "PAYEE"] } } })) return 0;
  }
  // Repas déjà saisis dans les ventes : ne pas les compter une seconde fois
  if (await db.vente.count({ where: { siteId: site.id, nbRepas: { gt: 0 }, date: { gte: new Date(`${mois}-01T00:00:00Z`), lt: new Date(`${moisSuivant(mois)}-01T00:00:00Z`) } } })) return 0;
  const r = await repasAFacturer(site, mois);
  return r.facture && r.facture.statut !== "BROUILLON" ? 0 : r.totalHT;
}

export async function compteDuMois(site: SiteGestion, mois: string) {
  const avant = moisSuivant(mois, -12);
  const { groupeDe } = await rubriquesFrais();
  const clos = await db.clotureMois.findMany({ where: { siteId: site.id, mois: { in: [mois, avant] }, statut: "CLOTURE" }, select: { mois: true, compte: true } });
  const fige = (m: string) => (clos.find((c) => c.mois === m)?.compte ?? null) as Mouvements | null;
  const [m, m1, refs] = await Promise.all([
    fige(mois) ?? mouvementsDuMois(site, mois, groupeDe), fige(avant) ?? mouvementsDuMois(site, avant, groupeDe),
    db.compteReference.findMany({ where: { siteId: site.id, mois: avant } }),
  ]);
  // Un mois clôturé l'an dernier sert de N-1 ; sinon les chiffres saisis à la main passent avant ceux de l'application
  return construireCompte(m, m1, new Map(fige(avant) ? [] : refs.map((r) => [r.poste, r.montant])));
}
