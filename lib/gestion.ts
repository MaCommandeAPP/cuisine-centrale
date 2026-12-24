import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { db } from "./db";
import { exigerRole, utilisateurConnecte, type UtilisateurConnecte, sitesAttribues, refuserLecture } from "./auth";
import { modulesOuverts } from "./droits";
import { aujourdhuiISO, versDate } from "./dates";
import { lignesDuService, prixClient, quantitesAFacturer, repasDeCommande, SERVICE_DU_REPAS } from "./repas";
import { ecartATraiter, groupeValide, heuresMission, HEURES_TEMPS_PLEIN, montantMission, provisionActive, RUBRIQUE_INTERIM, RUBRIQUE_PERSONNEL_CEDE, montantCession, type GroupeFrais } from "./compte-calcul";
export { repasDeCommande, SERVICE_DU_REPAS };

// ---------- Référentiels par défaut ----------
export const SERVICES_GESTION = ["Petit-déjeuner", "Collation", "Déjeuner", "Goûter", "Dîner"];
export const TYPES_SITE = ["Cuisine centrale", "Restaurant scolaire", "Restaurant d'entreprise", "EHPAD / résidence", "Établissement de santé", "Crèche", "Centre de loisirs", "Restaurant administratif", "Autre"];
export const CONTRATS = ["CDI", "CDD", "Titulaire", "Contractuel", "Contrat aidé", "Apprenti"];
// Ancien type de contrat : les intérimaires se saisissent maintenant en missions
export const CONTRAT_INTERIM = "Intérim";
export const EGALIM = [
  { code: "BIO", libelle: "Bio (AB)" },
  { code: "SIQO", libelle: "Label / signe de qualité (Label Rouge, AOP, IGP…)" },
  { code: "DURABLE", libelle: "Autre produit durable EGalim (HVE, pêche durable…)" },
  { code: "NON", libelle: "Non EGalim" },
] as const;
export const OBJECTIFS_EGALIM = { durable: 50, bio: 20, viandesPoissons: 60 };
export const FAMILLE_VIANDES_POISSONS = "Viandes et poissons";
export const POSTES_BUDGET = [
  { code: "VENTES", libelle: "Chiffre d'affaires" },
  { code: "DENREES", libelle: "Denrées" },
  { code: "PERSONNEL", libelle: "Personnel (chargé)" },
  { code: "FRAIS", libelle: "Frais généraux" },
] as const;

// Rubriques de frais : ligne du compte du mois où elles s'additionnent
const RUBRIQUES_FRAIS_DEFAUT: Record<GroupeFrais, string[]> = {
  PERSONNEL: [RUBRIQUE_INTERIM, "Médecine du travail", "Formation", "Primes et 13e mois à verser (chargés)"],
  GENERAUX: ["Énergie (électricité, gaz)", "Eau", "Entretien et maintenance", "Produits d'entretien", "Petit matériel et vaisselle", "Blanchisserie", "Analyses et laboratoire", "Assurances", "Loyers et charges locatives", "Télécoms et informatique", "Honoraires", "Amortissements", "Autres frais"],
  TRANSPORTS: ["Transport", "Location de véhicules", "Carburant", "Entretien des véhicules", "Déplacements"],
  FINANCIERS: ["Frais bancaires et agios"],
  GESTION: ["Frais de siège"],
};
const CATEGORIES_DEFAUT: Record<string, string[]> = {
  CONVIVE: ["Petite enfance", "Maternelle", "Élémentaire", "Collège / lycée", "Adultes", "Personnel", "Personnes âgées", "Patients / résidents", "Extérieurs"],
  ACHAT: [FAMILLE_VIANDES_POISSONS, "Fruits et légumes", "Produits laitiers et œufs", "Épicerie", "Pain et viennoiseries", "Surgelés", "Boissons", "Autres denrées"],
  FRAIS: Object.values(RUBRIQUES_FRAIS_DEFAUT).flat(),
  VENTE: ["Repas élèves / enfants", "Repas adultes", "Repas personnel", "Repas extérieurs", "Subventions et participations", "Autres recettes"],
};
const groupeFraisDefaut = (libelle: string) => (Object.keys(RUBRIQUES_FRAIS_DEFAUT) as GroupeFrais[]).find((g) => RUBRIQUES_FRAIS_DEFAUT[g].includes(libelle)) ?? "GENERAUX";

// Taux 2026 (Urssaf, synthèse CCI Paris Île-de-France) ; accidents du travail : taux moyen à ajuster selon la notification CARSAT
const COTISATIONS_NON_CADRE: [string, number, number][] = [
  ["Maladie, maternité, invalidité, décès", 13, 0],
  ["Vieillesse plafonnée", 8.55, 6.9],
  ["Vieillesse déplafonnée", 2.11, 0.4],
  ["Allocations familiales", 5.25, 0],
  ["Accidents du travail (taux CARSAT à ajuster)", 2.5, 0],
  ["Contribution solidarité autonomie", 0.3, 0],
  ["Assurance chômage", 4, 0],
  ["AGS", 0.25, 0],
  ["Retraite complémentaire T1 (Agirc-Arrco)", 4.72, 3.15],
  ["Contribution d'équilibre général T1", 1.29, 0.86],
  ["FNAL (moins de 50 salariés)", 0.1, 0],
  ["Formation professionnelle (11 salariés et plus)", 1, 0],
  ["Taxe d'apprentissage", 0.68, 0],
  ["Dialogue social", 0.016, 0],
  ["CSG / CRDS", 0, 9.7],
];
const COTISATIONS_CADRE: [string, number, number][] = [
  ...COTISATIONS_NON_CADRE,
  ["Prévoyance cadres (minimum conventionnel)", 1.5, 0],
  ["APEC", 0.036, 0.024],
];

export async function initialiserParametresGestion() {
  if ((await db.tauxTva.count()) === 0) {
    await db.tauxTva.createMany({ data: [
      { taux: 5.5, libelle: "5,5 % : repas scolaires fournis par un prestataire, restaurants pour personnes âgées (CCAS)" },
      { taux: 10, libelle: "10 % : repas consommés sur place, cantines d'entreprise et administratives" },
      { taux: 20, libelle: "20 % : boissons alcoolisées, prestations non alimentaires" },
      { taux: 2.1, libelle: "2,1 % : cas particuliers" },
      { taux: 0, libelle: "0 % : subventions, opérations non soumises" },
    ] });
  }
  if ((await db.categorieGestion.count()) === 0) {
    await db.categorieGestion.createMany({ data: Object.entries(CATEGORIES_DEFAUT).flatMap(([type, l]) => l.map((libelle, ordre) => ({ type, libelle, ordre, groupe: type === "FRAIS" ? groupeFraisDefaut(libelle) : null }))) });
  }
  if ((await db.profilCharges.count()) === 0) {
    const profils: [string, string, [string, number, number][]][] = [
      ["Non-cadre", "Employé ou agent de maîtrise, salaire sous le plafond de la sécurité sociale (4 005 €/mois en 2026)", COTISATIONS_NON_CADRE],
      ["Cadre", "Cadre, salaire sous le plafond de la sécurité sociale", COTISATIONS_CADRE],
      ["Apprenti / contrat aidé", "Taux réduits : à ajuster selon le dispositif et les aides", [["Charges résiduelles (estimation)", 5, 0]]],
    ];
    for (const [ordre, [nom, description, lignes]] of profils.entries()) {
      await db.profilCharges.create({ data: { nom, description, ordre, lignes: { create: lignes.map(([libelle, tauxPatronal, tauxSalarial], i) => ({ libelle, tauxPatronal, tauxSalarial, ordre: i })) } } });
    }
  }
}

export async function referentielsGestion() {
  await initialiserParametresGestion();
  const [tva, categories, profils] = await Promise.all([
    db.tauxTva.findMany({ where: { actif: true }, orderBy: { taux: "asc" } }),
    db.categorieGestion.findMany({ where: { actif: true }, orderBy: [{ type: "asc" }, { ordre: "asc" }] }),
    db.profilCharges.findMany({ include: { lignes: { orderBy: { ordre: "asc" } } }, orderBy: { ordre: "asc" } }),
  ]);
  const cat = (type: string) => categories.filter((c) => c.type === type).map((c) => c.libelle);
  // Convives : catégories de la gestion + types de convives de la cuisine centrale
  const typesCuisine = (await db.typeConvive.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } })).map((t) => t.nom);
  return { tva, profils, convives: [...new Set([...cat("CONVIVE"), ...typesCuisine])], familles: cat("ACHAT"), frais: cat("FRAIS"), ventes: cat("VENTE") };
}

// ---------- Accès ----------
type SiteOuvert = NonNullable<Awaited<ReturnType<typeof db.siteGestion.findUnique>>> & { modulesDuSite: string[] };
/**
 * Entrée dans une gestion. site.modules : les modules que la personne peut ouvrir (stocks et prix_clients compris) ;
 * site.modulesDuSite : ceux du code, à utiliser pour les règles qui ne dépendent pas de la personne.
 */
export async function exigerSiteGestion(siteId: number, module?: string, modifier = false): Promise<{ u: UtilisateurConnecte; site: SiteOuvert }> {
  if (!(await utilisateurConnecte())) redirect("/gestion/connexion");
  const u = await exigerRole("ADMIN", "GESTION", "DIRECTEUR", "CUISINE");
  const site = await db.siteGestion.findUnique({ where: { id: siteId } });
  if (!site) redirect("/gestion");
  if (u.role === "GESTION" && (site.utilisateurId !== u.id || !site.actif)) redirect("/gestion");
  // Directeur : les sites de son secteur ; autre compte de l'équipe : les codes que l'administrateur lui a attribués
  if ((u.role === "DIRECTEUR" || u.role === "CUISINE") && !(await sitesAttribues(u)).some((s) => s.id === site.id)) redirect(u.role === "DIRECTEUR" ? "/direction" : "/");
  // Profil multi-gestions (administrateur, directeur, équipe) : on entre dans une gestion en validant son code (pré-rempli)
  if (u.role !== "GESTION" && (await cookies()).get("gestion")?.value !== String(site.id)) {
    // Une fois le code validé, on arrive sur la page demandée
    const base = `/gestion/${site.id}`, chemin = (await headers()).get("x-chemin");
    redirect(`/gestion/ouvrir?code=${encodeURIComponent(site.code)}&suite=${encodeURIComponent(chemin?.startsWith(`${base}/`) ? chemin : base)}`);
  }
  // Module non ouvert par ce code de gestion : retour au tableau de bord du site
  const droits = u.role === "CUISINE" ? u.droits : null, modules = modulesOuverts(site.modules, droits, modifier);
  if (module && !modules.includes(module)) {
    if (modifier && modulesOuverts(site.modules, droits).includes(module)) refuserLecture();
    redirect(`/gestion/${site.id}?module=ferme`);
  }
  return { u, site: { ...site, modules, modulesDuSite: site.modules } };
}
/** Pour une action qui enregistre : l'un de ces modules doit être ouvert, et pas seulement en consultation. */
export async function modifierGestion(siteId: number, ...modules: string[]) {
  const r = await exigerSiteGestion(siteId, undefined, true);
  if (modules.length && !modules.some((m) => r.site.modules.includes(m))) await exigerSiteGestion(siteId, modules[0], true);
  return r;
}

// ---------- Périodes ----------
export const moisCourant = () => aujourdhuiISO().slice(0, 7);
export const moisValide = (m?: string) => (m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : moisCourant());
export function debutMois(m: string) { return new Date(`${m}-01T00:00:00Z`); }
export function moisSuivant(m: string, n = 1) {
  const [a, mm] = m.split("-").map(Number);
  const d = new Date(Date.UTC(a, mm - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
export function joursDuMois(m: string) { return new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate(); }
export function libelleMois(m: string, court = false) {
  const t = new Intl.DateTimeFormat("fr-FR", { month: court ? "short" : "long", year: "numeric", timeZone: "UTC" }).format(debutMois(m));
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export function listeMois(debut: string, fin: string) {
  const l: string[] = [];
  for (let m = debut; m <= fin; m = moisSuivant(m)) l.push(m);
  return l;
}

export const euros = (n: number, dec = 0) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: dec, maximumFractionDigits: dec });
export const pct = (n: number | null) => (n === null || !Number.isFinite(n) ? "—" : `${n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`);
export const ttc = (ht: number, taux: number) => ht * (1 + taux / 100);

// ---------- Masse salariale ----------
/** Dépenses rattachées à ces mois : le mois du compte s'il est précisé, sinon la date de la facture. */
export const depensesDesMois = (mois: string[]) => ({
  OR: [{ mois: { in: mois } }, { mois: null, date: { gte: debutMois(mois[0]), lt: debutMois(moisSuivant(mois[mois.length - 1])) } }],
});

type SalarieCalc = { id: number; nom: string; poste: string; etp: number; salaireBrut: number; entreeLe: Date; sortieLe: Date | null; contrat: string; profil: { nom: string; lignes: { tauxPatronal: number; tauxSalarial: number }[] } };

export const tauxPatronal = (p: { lignes: { tauxPatronal: number }[] }) => p.lignes.reduce((s, l) => s + l.tauxPatronal, 0);
export const tauxSalarial = (p: { lignes: { tauxSalarial: number }[] }) => p.lignes.reduce((s, l) => s + l.tauxSalarial, 0);

// Part du mois pendant laquelle le salarié est présent (entrée ou sortie en cours de mois)
export function prorata(s: { entreeLe: Date; sortieLe: Date | null }, m: string) {
  const debut = debutMois(m), fin = debutMois(moisSuivant(m));
  const a = Math.max(debut.getTime(), s.entreeLe.getTime());
  const b = Math.min(fin.getTime(), s.sortieLe ? s.sortieLe.getTime() + 86400000 : fin.getTime());
  return b <= a ? 0 : (b - a) / (fin.getTime() - debut.getTime());
}

/** Paie d'un salarié pour un mois, telle qu'elle est aussi figée à la clôture. */
export type LignePaie = { id: number; nom: string; poste: string; contrat: string; etp: number; interimaire: boolean; taux: number; presence: number; variable: number; brut: number; charges: number; cout: number; etpMois: number };
export type PaieCalculee = { lignes: LignePaie[]; brut: number; charges: number; interim: number; primes: number; autresVariables: number; cout: number; etp: number; etpInterim: number };

type VariableCalc = { salarieId: number | null; mois: string; montantBrut: number; nature?: string; interim?: boolean };

/** Paie calculée par l'application : salariés et éléments variables. Les factures d'agence s'ajoutent dans analyseSite. */
export function paieDuMois(salaries: SalarieCalc[], toutes: VariableCalc[], m: string): PaieCalculee {
  const duMois = toutes.filter((v) => v.mois === m), variables = duMois.filter((v) => !v.interim);
  const lignes: LignePaie[] = salaries.map((s) => {
    const p = prorata(s, m);
    // Contrat « Intérim » : le montant de l'agence comprend déjà les charges
    const interimaire = s.contrat === CONTRAT_INTERIM, taux = interimaire ? 0 : tauxPatronal(s.profil) / 100;
    const variable = variables.filter((v) => v.salarieId === s.id).reduce((t, v) => t + v.montantBrut, 0);
    const brut = s.salaireBrut * p + variable;
    const charges = brut * taux;
    return { id: s.id, nom: s.nom, poste: s.poste, contrat: s.contrat, etp: s.etp, interimaire, taux, presence: p, variable, brut, charges, cout: brut + charges, etpMois: s.etp * p };
  }).filter((l) => l.presence > 0 || l.variable);
  const salaires = lignes.filter((l) => !l.interimaire), interimaires = lignes.filter((l) => l.interimaire);
  const somme = <T,>(l: T[], f: (x: T) => number) => l.reduce((t, x) => t + f(x), 0);
  const sansSalarie = somme(variables.filter((v) => v.salarieId === null), (v) => v.montantBrut);
  // Variables non rattachées : chargées au taux moyen du site (premier profil sinon 0)
  const tauxMoyen = salaires.length ? somme(salaires, (l) => l.charges) / Math.max(1, somme(salaires, (l) => l.brut)) : 0;
  const brut = somme(salaires, (l) => l.brut) + sansSalarie;
  const charges = somme(salaires, (l) => l.charges) + sansSalarie * tauxMoyen;
  const interim = somme(duMois.filter((v) => v.interim), (v) => v.montantBrut) + somme(interimaires, (l) => l.cout);
  const charge = (primes: boolean) => somme(variables.filter((v) => (v.nature === "PRIME") === primes && !interimaires.some((l) => l.id === v.salarieId)), (v) => v.montantBrut * (1 + (salaires.find((l) => l.id === v.salarieId)?.taux ?? tauxMoyen)));
  return { lignes, brut, charges, interim, primes: charge(true), autresVariables: charge(false), cout: brut + charges + interim, etp: somme(salaires, (l) => l.etpMois), etpInterim: somme(interimaires, (l) => l.etpMois) };
}

// ---------- Analyse d'un site sur une période (mois inclus de debut à fin) ----------
export async function analyseSite(siteId: number, mDebut: string, mFin: string) {
  const debut = debutMois(mDebut), fin = debutMois(moisSuivant(mFin));
  const mois = listeMois(mDebut, mFin);
  const periode = { gte: debut, lt: fin };
  const [freq, depenses, ventes, inventaires, salaries, variables, budgets, factures, toutesProvisions, missions, paiesReelles, rubriquesPersonnel, toutesCessions, clotures, joursSaisis] = await Promise.all([
    db.frequentation.findMany({ where: { siteId, date: periode } }),
    db.depense.findMany({ where: { siteId, ...depensesDesMois(mois) } }),
    db.vente.findMany({ where: { siteId, date: periode } }),
    db.inventaire.findMany({ where: { siteId, mois: { in: [moisSuivant(mDebut, -1), ...mois] } } }),
    db.salarie.findMany({ where: { siteId }, include: { profil: { include: { lignes: true } } } }),
    db.variablePaie.findMany({ where: { siteId, mois: { in: mois } } }),
    db.budget.findMany({ where: { siteId, annee: { in: [...new Set(mois.map((m) => Number(m.slice(0, 4))))] } } }),
    // Factures émises (une facture annulée reste comptée : son avoir la compense)
    db.facture.findMany({ where: { siteId, date: periode, statut: { in: ["EMISE", "PAYEE", "ANNULEE"] } }, include: { lignes: true } }),
    db.provision.findMany({ where: { siteId, moisDebut: { lte: mFin } }, include: { soldes: { select: { mois: true } } } }),
    db.missionInterim.findMany({ where: { siteId, mois: { in: mois } }, orderBy: [{ debut: "asc" }, { id: "asc" }] }),
    db.paieReelle.findMany({ where: { siteId, mois: { in: mois } } }),
    db.categorieGestion.findMany({ where: { type: "FRAIS", groupe: "PERSONNEL" }, select: { libelle: true } }),
    db.cession.findMany({ where: { mois: { in: mois }, statut: "ACCEPTEE", OR: [{ deSiteId: siteId }, { versSiteId: siteId }] } }),
    // Mois terminé par le site : sa paie est figée, une augmentation ou un départ ne la change plus
    db.clotureMois.findMany({ where: { siteId, mois: { in: mois }, statut: { not: "A_CORRIGER" } }, select: { mois: true, paie: true } }),
    db.joursServis.findMany({ where: { siteId, mois: { in: mois } } }),
  ]);
  const cessions = toutesCessions.map((c) => ({ mois: c.mois, nature: c.nature, categorie: c.categorie, montantHT: montantCession(c, siteId) }));
  const paieFigee = (m: string) => (clotures.find((c) => c.mois === m)?.paie ?? null) as PaieCalculee | null;
  // Intérim, formation, médecine du travail… : des factures, mais dans la masse salariale
  const dePersonnel = (x: { categorie: string }) => [RUBRIQUE_INTERIM, RUBRIQUE_PERSONNEL_CEDE].includes(x.categorie) || rubriquesPersonnel.some((r) => r.libelle === x.categorie);
  const somme = <T,>(l: T[], f: (x: T) => number) => l.reduce((t, x) => t + f(x), 0);

  const repas = somme(freq, (f) => f.nbRepas);
  // Jours servis : ceux saisis pour le mois, sinon les jours où des repas sont saisis
  const datesServies = [...new Set(freq.filter((f) => f.nbRepas > 0).map((f) => f.date.toISOString().slice(0, 10)))];
  const jours = somme(mois, (m) => joursSaisis.find((x) => x.mois === m)?.jours ?? datesServies.filter((d) => d.startsWith(m)).length);
  const parCategorie = new Map<string, number>(); const parService = new Map<string, number>();
  for (const f of freq) { parCategorie.set(f.categorie, (parCategorie.get(f.categorie) ?? 0) + f.nbRepas); parService.set(f.service, (parService.get(f.service) ?? 0) + f.nbRepas); }

  const achats = depenses.filter((d) => d.nature === "DENREES");
  const facturesHorsDenrees = depenses.filter((d) => d.nature === "FRAIS");
  const frais = facturesHorsDenrees.filter((d) => !dePersonnel(d)), facturesPersonnel = facturesHorsDenrees.filter(dePersonnel);
  const achatsHT = somme(achats, (d) => d.montantHT);
  // Provisions en cours : elles comptent tant que leur facture n'est pas arrivée
  const provisionsDe = (m: string) => toutesProvisions.filter((p) => provisionActive(p, m));
  const provisions = mois.flatMap(provisionsDe).filter((p) => !dePersonnel(p));
  const missionsSansFacture = missions.filter((x) => x.depenseId === null);
  const provisionsHT = somme(mois.flatMap(provisionsDe), (p) => p.montantHT) + somme(missionsSansFacture, montantMission);
  const cessionsFrais = cessions.filter((c) => c.nature === "FRAIS" && !dePersonnel(c)), cessionsDenrees = somme(cessions.filter((c) => c.nature === "DENREES"), (c) => c.montantHT);
  const fraisHT = somme([...frais, ...provisions, ...cessionsFrais], (d) => d.montantHT);
  const fraisParCategorie = new Map<string, number>();
  for (const d of [...provisions, ...frais, ...cessionsFrais]) fraisParCategorie.set(d.categorie, (fraisParCategorie.get(d.categorie) ?? 0) + d.montantHT);

  const stockDebut = inventaires.find((i) => i.mois === moisSuivant(mDebut, -1))?.valeurHT ?? null;
  const stockFin = inventaires.find((i) => i.mois === mFin)?.valeurHT ?? null;
  const stockComplet = stockDebut !== null && stockFin !== null;
  // Sans les deux inventaires, la consommation est estimée sur les seuls achats
  const denrees = achatsHT + cessionsDenrees + (stockComplet ? stockDebut! - stockFin! : 0);

  const paies = mois.map((m) => {
    const p = paieFigee(m) ?? paieDuMois(salaries, variables, m);
    const reelle = paiesReelles.find((x) => x.mois === m) ?? null;
    const recues = facturesPersonnel.filter((d) => (d.mois ?? d.date.toISOString().slice(0, 7)) === m), attendues = provisionsDe(m).filter(dePersonnel);
    const estInterim = (x: { categorie: string }) => x.categorie === RUBRIQUE_INTERIM;
    const duMois = missions.filter((x) => x.mois === m);
    const interimFacture = p.interim + somme(recues.filter(estInterim), (d) => d.montantHT);
    const interimProvision = somme(attendues.filter(estInterim), (x) => x.montantHT) + somme(duMois.filter((x) => x.depenseId === null), montantMission);
    // Médecine du travail, formation, primes à verser… par rubrique
    const autres = new Map<string, number>();
    for (const x of [...recues, ...attendues, ...cessions.filter((c) => c.mois === m && c.nature === "FRAIS" && dePersonnel(c))]) if (!estInterim(x)) autres.set(x.categorie, (autres.get(x.categorie) ?? 0) + x.montantHT);
    const brut = reelle?.brut ?? p.brut, charges = reelle?.charges ?? p.charges, interim = interimFacture + interimProvision;
    return {
      ...p, mois: m, reelle, missions: duMois, brut, charges, interim, interimFacture, interimProvision, autres, cout: brut + charges + interim + somme([...autres.values()], (x) => x),
      etpInterim: p.etpInterim + somme(duMois, heuresMission) / HEURES_TEMPS_PLEIN,
    };
  });
  const masseBrute = somme(paies, (p) => p.brut);
  const chargesPatronales = somme(paies, (p) => p.charges);
  const interim = somme(paies, (p) => p.interim);
  const personnel = somme(paies, (p) => p.cout);
  const autresPersonnel = personnel - masseBrute - chargesPatronales - interim;
  const etpInterim = mois.length ? somme(paies, (p) => p.etpInterim) / mois.length : 0;
  const etp = mois.length ? somme(paies, (p) => p.etp) / mois.length + etpInterim : 0;

  const lignesFact = factures.flatMap((fa) => fa.lignes.map((l) => ({ type: fa.type, ht: l.quantite * l.prixHT, tva: l.quantite * l.prixHT * l.tauxTva / 100 })));
  const facturesHT = somme(lignesFact, (l) => l.ht);
  const madHT = somme(lignesFact.filter((l) => l.type === "MAD"), (l) => l.ht);
  const ventesRepasHT = somme(ventes, (v) => v.montantHT);
  const ventesHT = ventesRepasHT + facturesHT;
  const repasVendus = somme(ventes, (v) => v.nbRepas ?? 0);
  const tvaCollectee = somme(ventes, (v) => v.montantHT * v.tauxTva / 100) + somme(lignesFact, (l) => l.tva);
  const tvaDeductible = somme(depenses, (d) => d.montantHT * d.tauxTva / 100);

  const coutTotal = denrees + personnel + fraisHT;
  const parRepas = (x: number) => (repas ? x / repas : null);
  const resultat = ventesHT - coutTotal;
  const prixMoyen = repas ? ventesRepasHT / repas : null; // prix moyen des repas (hors factures exceptionnelles et MAD)
  const coutVariable = parRepas(denrees);
  const seuil = prixMoyen !== null && coutVariable !== null && prixMoyen > coutVariable ? Math.max(0, Math.ceil((personnel + fraisHT - facturesHT) / (prixMoyen - coutVariable))) : null;

  const montant = (codes: string[], famille?: string) => somme(achats.filter((a) => codes.includes(a.egalim ?? "NON") && (!famille || a.categorie === famille)), (a) => a.montantHT);
  const tous = ["BIO", "SIQO", "DURABLE", "NON"];
  const vp = montant(tous, FAMILLE_VIANDES_POISSONS);
  const egalim = {
    total: achatsHT, bio: montant(["BIO"]), durable: montant(["BIO", "SIQO", "DURABLE"]),
    partDurable: achatsHT ? (montant(["BIO", "SIQO", "DURABLE"]) / achatsHT) * 100 : null,
    partBio: achatsHT ? (montant(["BIO"]) / achatsHT) * 100 : null,
    partViandesPoissons: vp ? (montant(["BIO", "SIQO", "DURABLE"], FAMILLE_VIANDES_POISSONS) / vp) * 100 : null,
  };

  const achatsParFamille = new Map<string, number>();
  for (const d of achats) achatsParFamille.set(d.categorie, (achatsParFamille.get(d.categorie) ?? 0) + d.montantHT);

  const budget = (poste: string) => {
    const b = budgets.filter((x) => x.poste === poste);
    return b.length ? somme(mois, (m) => (b.find((x) => x.annee === Number(m.slice(0, 4)))?.montant ?? 0) / 12) : null;
  };

  return {
    mois, repas, jours, moyenneJour: jours ? repas / jours : null, parCategorie, parService,
    achatsHT, achatsParFamille, stockDebut, stockFin, stockComplet, denrees, cessionsDenrees, cessions, fraisHT, fraisParCategorie, provisionsHT,
    paies, masseBrute, chargesPatronales, interim, autresPersonnel, personnel, etp, etpInterim, missions, ecartsInterim: missions.filter((x) => x.depenseId !== null && ecartATraiter(x)), repasParEtp: etp ? repas / etp / mois.length : null,
    ventesHT, ventesRepasHT, facturesHT, madHT, repasVendus, tvaCollectee, tvaDeductible, tvaAReverser: tvaCollectee - tvaDeductible,
    coutTotal, coutRepas: parRepas(coutTotal), denreeRepas: coutVariable, personnelRepas: parRepas(personnel), fraisRepas: parRepas(fraisHT),
    resultat, margeRepas: parRepas(resultat), prixMoyen, seuil,
    ratioMasseSalariale: ventesHT ? (personnel / ventesHT) * 100 : null, ratioDenrees: ventesHT ? (denrees / ventesHT) * 100 : null,
    egalim,
    budget: { VENTES: budget("VENTES"), DENREES: budget("DENREES"), PERSONNEL: budget("PERSONNEL"), FRAIS: budget("FRAIS") },
    saisies: { frequentation: freq.length > 0, achats: achats.length > 0, frais: frais.length > 0 || provisions.length > 0, ventes: ventes.length > 0, personnel: salaries.length > 0 || personnel > 0, inventaire: stockFin !== null },
  };
}

export type Analyse = Awaited<ReturnType<typeof analyseSite>>;

/** Paie d'un mois à figer quand le site a terminé ses saisies. */
export async function paieAFiger(siteId: number, mois: string) {
  const [salaries, variables] = await Promise.all([
    db.salarie.findMany({ where: { siteId }, include: { profil: { include: { lignes: true } } } }),
    db.variablePaie.findMany({ where: { siteId, mois } }),
  ]);
  return paieDuMois(salaries, variables, mois);
}

// Série mensuelle (12 mois glissants jusqu'à mFin) pour les graphiques
export const analysesMensuelles = (siteId: number, mFin: string, n = 12) => Promise.all(listeMois(moisSuivant(mFin, -(n - 1)), mFin).map((m) => analyseSite(siteId, m, m)));
export function serieMensuelle(analyses: Analyse[]) {
  return analyses.map((a) => ({ mois: a.mois[0], repas: a.repas, coutRepas: a.coutRepas, denreeRepas: a.denreeRepas, personnelRepas: a.personnelRepas, fraisRepas: a.fraisRepas, ventesHT: a.ventesHT, resultat: a.resultat }));
}

// Alertes de gestion d'un site pour une période
export function alertes(a: Analyse, site: { coutDenreeCible: number | null }) {
  const l: string[] = [];
  if (!a.saisies.frequentation) l.push("Aucun effectif saisi.");
  if (!a.saisies.achats) l.push("Aucun achat de denrées saisi.");
  if (!a.saisies.ventes && !a.facturesHT) l.push("Aucune vente saisie.");
  if (!a.saisies.inventaire) l.push("Inventaire de fin de période manquant : la consommation de denrées est estimée sur les achats.");
  if (site.coutDenreeCible && a.denreeRepas && a.denreeRepas > site.coutDenreeCible) l.push(`Coût denrées ${euros(a.denreeRepas, 2)} par repas, au-dessus de l'objectif de ${euros(site.coutDenreeCible, 2)}.`);
  if (a.repas && a.resultat < 0) l.push(`Résultat négatif : ${euros(a.resultat)}.`);
  if (a.egalim.partDurable !== null && a.egalim.partDurable < OBJECTIFS_EGALIM.durable) l.push(`EGalim : ${pct(a.egalim.partDurable)} de produits durables (objectif ${OBJECTIFS_EGALIM.durable} %).`);
  return l;
}

// ---------- Facture mensuelle des repas : effectifs du mois × tarifs du site ----------
export type LigneRepasMois = { service: string; convive: string; nb: number; prixHT: number | null; tauxTva: number; unite?: string };

export async function repasAFacturer(site: { id: number; services: string[]; convives: string[] }, mois: string) {
  const [debut, fin] = [versDate(`${mois}-01`), versDate(`${moisSuivant(mois)}-01`)];
  const [groupes, tarifs, facture] = await Promise.all([
    db.frequentation.groupBy({ by: ["service", "categorie"], where: { siteId: site.id, date: { gte: debut, lt: fin } }, _sum: { nbRepas: true } }),
    db.tarifRepas.findMany({ where: { siteId: site.id } }),
    db.facture.findFirst({ where: { siteId: site.id, type: "REPAS", mois, statut: { not: "ANNULEE" } }, orderBy: { id: "desc" } }),
  ]);
  const rangS = (s: string) => { const i = SERVICES_GESTION.indexOf(s); return i < 0 ? 99 : i; };
  const rangC = (c: string) => { const i = site.convives.indexOf(c); return i < 0 ? 99 : i; };
  const lignes: LigneRepasMois[] = groupes
    .map((g) => { const t = tarifs.find((x) => x.service === g.service && x.convive === g.categorie); return { service: g.service, convive: g.categorie, nb: g._sum.nbRepas ?? 0, prixHT: t?.prixHT ?? null, tauxTva: t?.tauxTva ?? 10 }; })
    .filter((l) => l.nb > 0)
    .sort((a, b) => rangS(a.service) - rangS(b.service) || rangC(a.convive) - rangC(b.convive) || a.convive.localeCompare(b.convive));
  const manquants = lignes.filter((l) => l.prixHT === null);
  const totalHT = lignes.reduce((s, l) => s + Math.round(l.nb * (l.prixHT ?? 0) * 100) / 100, 0);
  return { lignes, manquants, totalHT, facture, aDesTarifs: tarifs.length > 0 };
}

// ---------- Factures des clients livrés par une cuisine centrale : commandes du mois × tarifs du code ----------
// Commandes confirmées (envoyées ou plus loin), pas encore facturées, dont le jour de consommation est passé ou arrivé
export const STATUTS_FACTURABLES = ["ENVOYEE", "VERROUILLEE", "EN_PRODUCTION", "PREPAREE", "EN_LIVRAISON", "LIVREE"] as const;
/** Clients dont les commandes donnent les effectifs : ceux que livre la cuisine centrale, ou ceux rattachés au code d'un site livré. */
export const clientsDesEffectifs = (site: { id: number; accesCuisineCentrale: boolean }) => (site.accesCuisineCentrale ? { cuisineId: site.id } : { siteId: site.id });
/** Commandes d'un client qu'une facture de repas livrés couvre : celles du mois, non facturées, jusqu'à la date de la facture. */
export const commandesAFacturer = (etablissementId: number, mois: string, jusquau: Date) => ({
  etablissementId, factureId: null, statut: { in: [...STATUTS_FACTURABLES] },
  date: { gte: versDate(`${mois}-01`), lt: versDate(`${moisSuivant(mois)}-01`), lte: jusquau },
});

export type ClientAFacturer = {
  etab: { id: number; nom: string; adresse: string | null; factureNom: string | null; factureAdresse: string | null; factureSiret: string | null; factureTva: string | null };
  lignes: LigneRepasMois[]; manquants: LigneRepasMois[]; totalHT: number; nbCommandes: number; nbRepas: number;
  facture: { id: number; numero: string | null; statut: string } | null; // brouillon en cours
  emises: { id: number; numero: string | null; statut: string }[]; // factures déjà émises ce mois-ci
};

/**
 * Repas livrés en `mois` aux clients de la cuisine centrale `site`, par client, service et type de convive.
 * Une commande compte, pour chaque type de convive, le nombre de repas de sa composante la plus commandée
 * (une portion d'entrée + une de plat + une de dessert = un repas ; deux garnitures ensemble comptent une fois).
 * Un client facturé à l'élément a une ligne par service et composante (`service` vaut alors « Déjeuner · Entrée »).
 */
export async function livraisonsAFacturer(site: { id: number }, mois: string): Promise<{ clients: ClientAFacturer[]; aDesTarifs: boolean }> {
  const debut = versDate(`${mois}-01`), finMois = versDate(`${moisSuivant(mois)}-01`);
  const demain = new Date(versDate(aujourdhuiISO()).getTime() + 86400000);
  const fin = finMois < demain ? finMois : demain;
  const [commandes, tarifs, factures] = await Promise.all([
    db.commande.findMany({
      where: { date: { gte: debut, lt: fin }, statut: { in: [...STATUTS_FACTURABLES] }, factureId: null, etablissement: { cuisineId: site.id } },
      include: { etablissement: { include: { tarifs: true } }, lignes: { include: { recette: { select: { composante: true } }, typeConvive: { select: { nom: true } } } } },
    }),
    db.tarifRepas.findMany({ where: { siteId: site.id } }),
    db.facture.findMany({ where: { siteId: site.id, type: "LIVRAISONS", mois, statut: { not: "ANNULEE" } }, orderBy: { id: "desc" } }),
  ]);
  const parClient = new Map<number, { etab: ClientAFacturer["etab"] & { facturation: string; tarifs: Prisma.TarifClientGetPayload<object>[] }; nb: Map<string, number>; nbCommandes: number; nbRepas: number }>();
  // Clients déjà facturés ce mois-ci sans nouvelle commande : affichés avec leurs factures
  const dejaFactures = await db.etablissement.findMany({ where: { id: { in: factures.map((f) => f.etablissementId!).filter(Boolean) } }, include: { tarifs: true } });
  for (const e of dejaFactures) parClient.set(e.id, { etab: e, nb: new Map(), nbCommandes: 0, nbRepas: 0 });
  for (const c of commandes) {
    const x = parClient.get(c.etablissementId) ?? { etab: c.etablissement, nb: new Map<string, number>(), nbCommandes: 0, nbRepas: 0 };
    x.nbCommandes += 1;
    const repas = repasDeCommande(c.lignes);
    for (const n of repas.values()) x.nbRepas += n;
    // Sans prix de goûter (client ou tarif général), il reste compris dans le repas
    const gouterAPart = tarifs.some((t) => t.service === "Goûter") || x.etab.tarifs.some((t) => t.mode === "REPAS" && t.element === "Goûter" && t.prixHT !== null);
    for (const [cle, n] of quantitesAFacturer(c.repas, c.lignes, x.etab.facturation, gouterAPart)) x.nb.set(cle, (x.nb.get(cle) ?? 0) + n);
    parClient.set(c.etablissementId, x);
  }
  const clients = [...parClient.values()].map(({ etab, nb, nbCommandes, nbRepas }) => {
    const ordre = SERVICES_GESTION.flatMap((s) => lignesDuService(etab.facturation, s));
    const rangS = (s: string) => ordre.indexOf(s);
    const lignes: LigneRepasMois[] = [...nb].filter(([, n]) => n > 0).map(([cle, n]) => {
      const [service, convive] = cle.split("|");
      return { service, convive, nb: n, unite: etab.facturation === "ELEMENT" ? "portion" : "repas", ...prixClient(etab.facturation, service, convive, etab.tarifs, tarifs) };
    }).sort((a, b) => rangS(a.service) - rangS(b.service) || a.convive.localeCompare(b.convive));
    const f = factures.find((x) => x.etablissementId === etab.id && x.statut === "BROUILLON") ?? null;
    return {
      etab, lignes, nbCommandes, nbRepas, manquants: lignes.filter((l) => l.prixHT === null),
      totalHT: lignes.reduce((s, l) => s + Math.round(l.nb * (l.prixHT ?? 0) * 100) / 100, 0),
      facture: f && { id: f.id, numero: f.numero, statut: f.statut },
      emises: factures.filter((x) => x.etablissementId === etab.id && x.statut !== "BROUILLON").map((x) => ({ id: x.id, numero: x.numero, statut: x.statut })),
    };
  }).filter((c) => c.lignes.length || c.emises.length || c.facture).sort((a, b) => a.etab.nom.localeCompare(b.etab.nom));
  return { clients, aDesTarifs: tarifs.length > 0 };
}

// Rappel : le mois précédent a des repas à facturer (par client livré pour une cuisine centrale, sinon d'après les effectifs et les tarifs)
export async function rappelFactureRepas(site: { id: number; services: string[]; convives: string[]; accesCuisineCentrale: boolean }) {
  const mois = moisSuivant(moisCourant(), -1);
  if (site.accesCuisineCentrale) {
    const clients = (await livraisonsAFacturer(site, mois)).clients.filter((c) => c.lignes.length);
    return clients.length ? { mois, brouillon: null, clients: clients.length, totalHT: clients.reduce((t, c) => t + c.totalHT, 0) } : null;
  }
  const r = await repasAFacturer(site, mois);
  if (!r.aDesTarifs || !r.lignes.length) return null;
  if (r.facture && r.facture.statut !== "BROUILLON") return null;
  return { mois, brouillon: r.facture?.id ?? null, clients: 0, totalHT: r.totalHT };
}

// ---------- Envoi des factures fournisseurs au siège, par décade ----------
export const DECADES = [1, 2, 3] as const;
export const decadeDuJour = (jour: number) => (jour <= 10 ? 1 : jour <= 20 ? 2 : 3);
export function bornesDecade(mois: string, decade: number) {
  const premier = decade === 1 ? 1 : decade === 2 ? 11 : 21;
  const dernier = decade === 1 ? 10 : decade === 2 ? 20 : joursDuMois(mois);
  const debut = versDate(`${mois}-${String(premier).padStart(2, "0")}`);
  const finIncluse = versDate(`${mois}-${String(dernier).padStart(2, "0")}`);
  return { debut, fin: new Date(finIncluse.getTime() + 86400000), finIncluse, libelle: `du ${premier === 1 ? "1er" : premier} au ${dernier}` };
}
export const decadeTerminee = (mois: string, decade: number) => bornesDecade(mois, decade).finIncluse.toISOString().slice(0, 10) < aujourdhuiISO();
export const LIBELLE_ENVOI: Record<string, string> = { ENVOYE: "Envoyée", VISE: "Visée par le directeur", CONTROLE: "Contrôlée", A_CORRIGER: "À corriger" };
export const COULEUR_ENVOI: Record<string, string> = { ENVOYE: "bleu", VISE: "violet", CONTROLE: "vert", A_CORRIGER: "orange" };

// Une facture fournisseur ne se modifie plus une fois envoyée au siège (sauf retour « à corriger »)
export async function envoiBloquant(siteId: number, dateISO: string) {
  const envoi = await db.envoiDecade.findUnique({ where: { siteId_mois_decade: { siteId, mois: dateISO.slice(0, 7), decade: decadeDuJour(Number(dateISO.slice(8, 10))) } } });
  return envoi && envoi.statut !== "A_CORRIGER" ? envoi : null;
}

// Décades terminées des deux derniers mois qui restent à envoyer (ou à renvoyer après correction)
export async function decadesAEnvoyer(siteId: number) {
  const moisListe = [moisSuivant(moisCourant(), -1), moisCourant()];
  const envois = await db.envoiDecade.findMany({ where: { siteId, mois: { in: moisListe } } });
  const site = await db.siteGestion.findUnique({ where: { id: siteId }, select: { creeLe: true } });
  const creeISO = site ? site.creeLe.toISOString().slice(0, 10) : "";
  const l: { mois: string; decade: number; aCorriger: boolean }[] = [];
  for (const mois of moisListe) for (const decade of DECADES) {
    if (!decadeTerminee(mois, decade)) continue;
    const e = envois.find((x) => x.mois === mois && x.decade === decade);
    if (!e && bornesDecade(mois, decade).finIncluse.toISOString().slice(0, 10) < creeISO) continue;
    if (!e || e.statut === "A_CORRIGER") l.push({ mois, decade, aCorriger: !!e });
  }
  return l;
}

// ---------- Inventaire détaillé ----------
// Produits proposés pour l'inventaire d'un mois. Aujourd'hui : les produits du dernier inventaire détaillé.
// Le futur module « produits passés sur le mois » viendra s'ajouter ici (même forme de résultat).
export type ProduitInventaire = { produit: string; reference: string | null; famille: string | null; unite: string; prixUnitaireHT: number };
export async function produitsAInventorier(siteId: number, mois: string): Promise<ProduitInventaire[]> {
  const precedent = await db.inventaire.findFirst({ where: { siteId, mois: { lt: mois }, lignes: { some: {} } }, orderBy: { mois: "desc" }, include: { lignes: { orderBy: { ordre: "asc" } } } });
  const depuisInventaire = (precedent?.lignes ?? []).map((l) => ({ produit: l.produit, reference: l.reference, famille: l.famille, unite: l.unite, prixUnitaireHT: l.prixUnitaireHT }));
  const depuisModuleProduits: ProduitInventaire[] = []; // branchement du futur module produits
  const vus = new Set<string>();
  return [...depuisModuleProduits, ...depuisInventaire].filter((p) => { const k = (p.reference ?? p.produit).toLowerCase(); if (vus.has(k)) return false; vus.add(k); return true; });
}
