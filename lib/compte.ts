// Compte du mois d'un site : N-1, FDM (estimation de fin de mois) et Compte (pièces contrôlées par le siège).
import { redirect } from "next/navigation";
import type { SiteGestion } from "@prisma/client";
import { db } from "./db";
import { analyseSite, depensesDesMois, exigerSiteGestion, livraisonsAFacturer, moisSuivant, repasAFacturer } from "./gestion";
import { construireCompte, groupeValide, provisionActive, GROUPES_FRAIS, RUBRIQUE_INTERIM, RUBRIQUE_PERSONNEL_CEDE, type GroupeFrais, type LigneCompte, type Mouvements } from "./compte-calcul";
import { estVendu } from "./modules-vendus";

/** Le compte s'ouvre avec le module « Frais généraux » ou « Budget et rapport » ; les saisies demandent « Frais généraux ». */
export async function exigerCompte(siteId: number) {
  const r = await exigerSiteGestion(siteId);
  const ouvert = (m: string) => r.site.modules.includes(m) && estVendu(r.u.vendus, m);
  if (!ouvert("frais") && !ouvert("pilotage")) redirect(`/gestion/${siteId}?module=ferme`);
  return { ...r, ouvert };
}

/** Saisie d'une facture ou d'une provision : frais généraux, personnel, ou les deux. */
export async function exigerSaisie(siteId: number) {
  const r = await exigerSiteGestion(siteId);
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
  const [a, depenses, toutesProvisions, aFacturer] = await Promise.all([
    analyseSite(site.id, mois, mois),
    db.depense.findMany({ where: { siteId: site.id, ...depensesDesMois([mois]) }, select: { nature: true, categorie: true, montantHT: true, envoi: { select: { statut: true } } } }),
    db.provision.findMany({ where: { siteId: site.id, moisDebut: { lte: mois } }, include: { soldes: { select: { mois: true } } } }),
    resteAFacturer(site, mois),
  ]);
  const controlees = depenses.filter((d) => d.envoi?.statut === "CONTROLE");
  const achatsControles = controlees.filter((d) => d.nature === "DENREES");
  const p = a.paies[0];
  // Le total du journal de paie, une fois saisi, vaut pour l'estimation et pour le Compte
  const salaires = p.brut + p.charges - p.primes - p.autresVariables, reel = p.reelle !== null;

  // Une cession acceptée par l'autre site vaut une pièce contrôlée
  const reconnues = [...controlees, ...a.cessions].filter((d) => d.nature === "FRAIS");
  const controle = (rubrique: string) => { const l = reconnues.filter((d) => d.categorie === rubrique); return l.length ? -l.reduce((t, d) => t + d.montantHT, 0) : null; };

  const ventes: LigneCompte[] = [];
  if (a.ventesRepasHT) ventes.push({ libelle: "Ventes saisies", fdm: a.ventesRepasHT, compte: null });
  if (a.facturesHT) ventes.push({ libelle: "Factures émises", fdm: a.facturesHT, compte: a.facturesHT });
  if (aFacturer) ventes.push({ libelle: "Repas à facturer (estimation)", fdm: aFacturer, compte: null });

  const postes: Mouvements["postes"] = {
    VENTES: ventes,
    DENREES: [
      { libelle: "Achats", fdm: -a.achatsHT, compte: achatsControles.length ? -achatsControles.reduce((t, d) => t + d.montantHT, 0) : null },
      ...(a.cessions.some((c) => c.nature === "DENREES") ? [{ libelle: "Cessions", fdm: -a.cessionsDenrees, compte: -a.cessionsDenrees }] : []),
      { libelle: "Variation de stock", fdm: a.achatsHT + a.cessionsDenrees - a.denrees, compte: null },
    ],
    PERSONNEL: [
      { libelle: "Salaires chargés", fdm: -salaires, compte: reel ? -salaires : null },
      { libelle: "Primes chargées", fdm: -p.primes, compte: reel ? -p.primes : null },
      { libelle: "Heures supplémentaires et variables", fdm: -p.autresVariables, compte: reel ? -p.autresVariables : null },
      { libelle: "Intérim", fdm: -p.interim, compte: controle(RUBRIQUE_INTERIM) },
      ...[...p.autres].map(([libelle, montant]) => ({ libelle, fdm: -montant, compte: controle(libelle) })),
    ],
    TRANSPORTS: [], GENERAUX: [], FINANCIERS: [], GESTION: [],
  };
  const rubriques = new Map<string, { fdm: number; compte: number | null }>();
  const ligne = (r: string) => { const l = rubriques.get(r) ?? { fdm: 0, compte: null }; rubriques.set(r, l); return l; };
  for (const d of [...depenses, ...a.cessions]) if (d.nature === "FRAIS") ligne(d.categorie).fdm -= d.montantHT;
  for (const d of reconnues) { const l = ligne(d.categorie); l.compte = (l.compte ?? 0) - d.montantHT; }
  for (const x of toutesProvisions) if (provisionActive(x, mois)) ligne(x.categorie).fdm -= x.montantHT;
  for (const g of GROUPES_FRAIS) postes[g.code] = [...rubriques].filter(([r]) => groupeDe(r) === g.code).map(([libelle, l]) => ({ libelle, ...l })).sort((x, y) => x.fdm - y.fdm);

  const s = a.saisies;
  return { jours: a.jours, repas: a.repas, postes, vide: !(s.frequentation || s.achats || s.frais || s.ventes || a.facturesHT || p.interim || a.cessions.length) };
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
