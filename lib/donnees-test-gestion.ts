// Données de test : un an de gestion de la cuisine centrale fictive (salariés, inventaires, achats, frais, factures, budget, HACCP).
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { ajouterJours, aujourdhuiISO, versDate, versISO } from "./dates";
import { hasard } from "./donnees-test-calcul";
import { bornesDecade, DECADES, decadeTerminee, initialiserParametresGestion, joursDuMois, libelleMois, listeMois, moisCourant, moisSuivant } from "./gestion";
import { RUBRIQUE_INTERIM } from "./compte-calcul";
import { conformeReleve, parametresHaccp } from "./haccp";

const ct = (n: number) => Math.round(n * 100) / 100;
const jour = (mois: string, j: number) => versDate(`${mois}-${String(Math.min(j, joursDuMois(mois))).padStart(2, "0")}`);
/** Variation de ± part autour de 1, toujours la même pour la même clé. */
const autour = (cle: string, part: number) => 1 - part + hasard(cle) * part * 2;

/** Repas servis à un client, un jour, pour un service et un type de convive. */
export type RepasServi = { etablissementId: number; date: Date; service: string; convive: string; nb: number };

/** Prix de vente HT d'un repas livré et TVA, par type de convive (noms des données de test). */
const TARIFS: Record<string, { dejeuner: number; diner: number; tva: number }> = {
  "Petite enfance": { dejeuner: 3.6, diner: 3.2, tva: 5.5 }, "Maternelle": { dejeuner: 3.35, diner: 3, tva: 5.5 }, "Élémentaire": { dejeuner: 3.55, diner: 3.2, tva: 5.5 },
  "Collégien": { dejeuner: 3.9, diner: 3.5, tva: 5.5 }, "Adulte": { dejeuner: 5.8, diner: 4.9, tva: 10 }, "Personne âgée": { dejeuner: 5.2, diner: 4.2, tva: 5.5 },
};
const COUT_DENREES = 1.95; // € HT par repas

// nom, poste, brut mensuel, ETP, contrat, profil, entrée et sortie (mois compté depuis le début de l'année de données ; vide : avant)
type SalarieTest = { nom: string; poste: string; brut: number; etp: number; contrat?: string; profil?: string; entree?: number; sortie?: number };
const SALARIES: SalarieTest[] = [
  { nom: "Hélène Vasseur", poste: "Directrice de la cuisine centrale", brut: 3450, etp: 1, profil: "Cadre" },
  { nom: "Bruno Carlier", poste: "Chef de production", brut: 2780, etp: 1 },
  { nom: "Samira Haddad", poste: "Diététicienne", brut: 2350, etp: 0.8 },
  { nom: "Olivier Tissot", poste: "Cuisinier", brut: 2180, etp: 1 },
  { nom: "Nathalie Brun", poste: "Cuisinière", brut: 2120, etp: 1 },
  { nom: "Mehdi Slimani", poste: "Cuisinier", brut: 2080, etp: 1, sortie: 6 },
  { nom: "Camille Aubert", poste: "Cuisinière", brut: 2090, etp: 1, entree: 7 },
  { nom: "Pascal Lemoine", poste: "Magasinier", brut: 2020, etp: 1 },
  { nom: "Fatou Diallo", poste: "Agente de conditionnement", brut: 1880, etp: 1 },
  { nom: "Christine Poncet", poste: "Agente de conditionnement", brut: 1870, etp: 1 },
  { nom: "Aminata Traoré", poste: "Agente de conditionnement", brut: 1850, etp: 1 },
  { nom: "Laurent Pichon", poste: "Agent de conditionnement", brut: 1865, etp: 1 },
  { nom: "Valérie Colas", poste: "Agente de préparation froide", brut: 1900, etp: 1 },
  { nom: "José Pereira", poste: "Agent de préparation froide", brut: 1910, etp: 1 },
  { nom: "Émilie Joubert", poste: "Pâtissière", brut: 2060, etp: 1 },
  { nom: "Rachid Amrani", poste: "Agent d'allotissement", brut: 1870, etp: 1 },
  { nom: "Monique Vidal", poste: "Agente d'entretien", brut: 1840, etp: 1 },
  { nom: "Kevin Marchal", poste: "Agent d'allotissement", brut: 1860, etp: 1 },
  { nom: "Sylvie Gros", poste: "Agente de plonge", brut: 1310, etp: 0.7 },
  { nom: "Karim Benali", poste: "Chauffeur-livreur", brut: 1950, etp: 1 },
  { nom: "Sophie Martin", poste: "Chauffeuse-livreuse", brut: 1950, etp: 1 },
  { nom: "Lucas Perrin", poste: "Chauffeur-livreur", brut: 1930, etp: 1, contrat: "CDD", entree: 3 },
  { nom: "Inès Robert", poste: "Assistante administrative", brut: 1640, etp: 0.8 },
  { nom: "Théo Lambert", poste: "Apprenti cuisinier", brut: 980, etp: 1, contrat: "Apprenti", profil: "Apprenti / contrat aidé", entree: 9 },
];

const FAMILLES: { famille: string; part: number; fournisseur: string; qualites: string[] }[] = [
  { famille: "Viandes et poissons", part: 0.36, fournisseur: "Boucherie du Centre (test)", qualites: ["SIQO", "BIO", "DURABLE", "NON"] },
  { famille: "Fruits et légumes", part: 0.22, fournisseur: "Primeurs Locaux (test)", qualites: ["BIO", "DURABLE", "BIO", "NON"] },
  { famille: "Produits laitiers et œufs", part: 0.16, fournisseur: "Laiterie Coopérative (test)", qualites: ["BIO", "SIQO", "NON"] },
  { famille: "Épicerie", part: 0.13, fournisseur: "Épicerie Pro (test)", qualites: ["NON", "BIO"] },
  { famille: "Pain et viennoiseries", part: 0.07, fournisseur: "Boulangerie Fournier (test)", qualites: ["DURABLE", "NON"] },
  { famille: "Surgelés", part: 0.06, fournisseur: "Surgelés Rhône (test)", qualites: ["NON"] },
];
// rubrique, fournisseur, montant HT mensuel, jour de la facture, TVA, un mois sur n
const FRAIS: [string, string, number, number, number, number?][] = [
  ["Énergie (électricité, gaz)", "Énergie Val de Saône (test)", 6900, 5, 20], ["Eau", "Eaux du Beaujolais (test)", 1900, 12, 5.5, 3], ["Entretien et maintenance", "Froid Service (test)", 1600, 8, 20],
  ["Produits d'entretien", "Hygiène Pro (test)", 720, 14, 20], ["Petit matériel et vaisselle", "Emballages Barquettes (test)", 4300, 10, 20], ["Blanchisserie", "Blanchisserie des Pierres (test)", 460, 18, 20],
  ["Analyses et laboratoire", "Labo Analyses (test)", 540, 20, 20, 3], ["Assurances", "Mutuelle Assur (test)", 690, 2, 0], ["Loyers et charges locatives", "SCI des Bruyères (test)", 5200, 1, 20],
  ["Télécoms et informatique", "Télécom Plus (test)", 230, 6, 20], ["Location de véhicules", "Auto Location (test)", 3600, 3, 20], ["Carburant", "Station Anse (test)", 1150, 16, 20], ["Frais bancaires et agios", "Banque (test)", 85, 9, 0],
  ["Médecine du travail", "Santé Travail (test)", 620, 11, 20, 6],
];
const INVENTAIRE: [string, string, string, number, number][] = [
  ["Sauté de bœuf", "Viandes et poissons", "kg", 65, 11.2], ["Filet de poulet", "Viandes et poissons", "kg", 80, 8.2], ["Sauté de porc", "Viandes et poissons", "kg", 45, 6.8], ["Filet de colin MSC", "Viandes et poissons", "kg", 90, 9], ["Pavé de saumon", "Viandes et poissons", "kg", 30, 15],
  ["Pommes de terre", "Fruits et légumes", "kg", 260, 0.9], ["Carottes bio", "Fruits et légumes", "kg", 120, 1.3], ["Oignons", "Fruits et légumes", "kg", 70, 1.1], ["Pommes", "Fruits et légumes", "kg", 140, 1.9],
  ["Yaourt nature bio (carton 48)", "Produits laitiers et œufs", "carton", 22, 14.6], ["Emmental râpé", "Produits laitiers et œufs", "kg", 28, 8.4], ["Crème liquide", "Produits laitiers et œufs", "L", 60, 3.1], ["Œufs plein air (plateau 30)", "Produits laitiers et œufs", "pièce", 30, 6.9],
  ["Riz long", "Épicerie", "kg", 180, 1.6], ["Coquillettes", "Épicerie", "kg", 160, 1.35], ["Semoule", "Épicerie", "kg", 90, 1.5], ["Lentilles vertes", "Épicerie", "kg", 75, 2.4], ["Tomates concassées (boîte 4 kg)", "Épicerie", "pièce", 36, 7.2], ["Huile de colza", "Épicerie", "L", 70, 2.6], ["Farine T55", "Épicerie", "kg", 60, 0.95],
  ["Haricots verts", "Surgelés", "kg", 190, 2.1], ["Épinards hachés", "Surgelés", "kg", 110, 1.9], ["Brocolis", "Surgelés", "kg", 95, 2.3], ["Pain de mie", "Pain et viennoiseries", "pièce", 40, 2.2],
];

/** Crée le code de gestion « cuisine centrale » de test (sans mot de passe : l'administrateur l'ouvre depuis les codes de gestion). */
export async function creerSiteTest(site: { code: string; nom: string; adresse: string; latitude: number; longitude: number }, convives: string[]) {
  await initialiserParametresGestion();
  const s = await db.siteGestion.create({ data: {
    code: site.code, nom: site.nom, type: "Cuisine centrale", responsable: "Mme Vasseur", adresse: site.adresse, raisonSociale: site.nom, accesCuisineCentrale: true, coutDenreeCible: 2.1,
    services: ["Déjeuner", "Dîner"], convives, modules: ["effectifs", "achats", "frais", "personnel", "ventes", "factures", "devis", "pilotage", "haccp", "allotissement", "referentiels", "fournisseurs"],
    utilisateur: { create: { email: `${site.code.toLowerCase()}@code-gestion`, nom: site.nom, role: "GESTION" } },
  } });
  await db.parametres.create({ data: { siteId: s.id, nomCuisine: site.nom, adresse: site.adresse, latitude: site.latitude, longitude: site.longitude, numeroAgrement: "FR 00.000.000 CE" } });
  return s.id;
}

export async function chargerGestion(siteId: number, debut: Date, repas: RepasServi[], nomConvive: Map<string, string>) {
  const mCourant = moisCourant(), aujourdhui = versDate(aujourdhuiISO()), mois = listeMois(versISO(debut).slice(0, 7), mCourant);
  const clos = mois.slice(0, -1); // mois entiers

  // Effectifs : repas commandés par les clients
  const effectifs = new Map<string, Prisma.FrequentationCreateManyInput>();
  for (const r of repas) {
    const k = `${versISO(r.date)}|${r.service}|${r.convive}`, x = effectifs.get(k) ?? { siteId, date: r.date, service: r.service, categorie: r.convive, nbRepas: 0 };
    x.nbRepas += r.nb; effectifs.set(k, x);
  }
  await db.frequentation.createMany({ data: [...effectifs.values()] });
  const repasDuMois = (m: string) => repas.reduce((t, r) => (versISO(r.date).startsWith(m) ? t + r.nb : t), 0);

  // Tarifs, puis factures des repas livrés : émises jusqu'à l'avant-dernier mois ; le mois dernier et le mois en cours restent à facturer
  const tarifs = [...nomConvive].flatMap(([test, convive]) => (["Déjeuner", "Dîner"] as const).map((service) => ({ siteId, service, convive, prixHT: TARIFS[test][service === "Dîner" ? "diner" : "dejeuner"], tauxTva: TARIFS[test].tva })));
  await db.tarifRepas.createMany({ data: tarifs });
  const etablissements = new Map((await db.etablissement.findMany({ where: { id: { in: [...new Set(repas.map((r) => r.etablissementId))] } }, select: { id: true, nom: true, adresse: true } })).map((e) => [e.id, e]));
  const numeros = new Map<string, number>();
  let nbFactures = 0;
  for (const m of clos.slice(0, -1)) {
    const duMois = repas.filter((r) => versISO(r.date).startsWith(m)), date = jour(m, 31), annee = m.slice(0, 4), payee = m < moisSuivant(mCourant, -2);
    for (const e of etablissements.values()) {
      const nb = new Map<string, number>();
      for (const r of duMois) if (r.etablissementId === e.id) nb.set(`${r.service}|${r.convive}`, (nb.get(`${r.service}|${r.convive}`) ?? 0) + r.nb);
      if (!nb.size) continue;
      numeros.set(annee, (numeros.get(annee) ?? 0) + 1);
      const f = await db.facture.create({ data: {
        siteId, type: "LIVRAISONS", etablissementId: e.id, mois: m, numero: `FA-${annee}-${String(numeros.get(annee)).padStart(4, "0")}`, statut: payee ? "PAYEE" : "EMISE", date, echeance: ajouterJours(date, 30), emiseLe: date, payeeLe: payee ? ajouterJours(date, 24) : null,
        clientNom: e.nom, clientAdresse: e.adresse, objet: `Repas livrés à ${e.nom} en ${libelleMois(m).toLowerCase()}`,
        lignes: { create: tarifs.filter((t) => nb.has(`${t.service}|${t.convive}`)).map((t, i) => ({ designation: `${t.service} · ${t.convive}`, quantite: nb.get(`${t.service}|${t.convive}`)!, unite: "repas", prixHT: t.prixHT, tauxTva: t.tauxTva, ordre: i + 1 })) },
      } });
      await db.commande.updateMany({ where: { etablissementId: e.id, date: { gte: jour(m, 1), lte: date } }, data: { statut: "FACTUREE", factureId: f.id } });
      nbFactures++;
    }
  }

  // Salariés, heures, primes et remplacements
  const profils = await db.profilCharges.findMany({ orderBy: { ordre: "asc" } });
  const profil = (nom = "Non-cadre") => (profils.find((p) => p.nom === nom) ?? profils[0]).id;
  for (const [i, s] of SALARIES.entries()) {
    const entree = s.entree === undefined ? ajouterJours(debut, -400 - i * 137) : jour(mois[Math.min(s.entree, mois.length - 1)], 1);
    const sortie = s.sortie === undefined ? null : jour(mois[Math.min(s.sortie, mois.length - 1)], 31);
    const present = (m: string) => entree <= jour(m, 1) && (!sortie || sortie >= jour(m, 1));
    await db.salarie.create({ data: {
      siteId, nom: s.nom, poste: s.poste, contrat: s.contrat ?? "CDI", profilId: profil(s.profil), etp: s.etp, salaireBrut: s.brut, entreeLe: entree, sortieLe: sortie,
      heures: { create: clos.filter(present).map((m) => ({ siteId, mois: m, heures: ct(s.etp * 151.67 + (hasard(`${s.nom}|${m}`) < 0.25 ? -7 : hasard(`${s.nom}|${m}`) > 0.85 ? 4 : 0)) })) },
      variables: { create: mois.filter(present).flatMap((m) => [
        ...(m.endsWith("-12") ? [{ siteId, mois: m, libelle: "Prime de fin d'année", nature: "PRIME", montantBrut: Math.round(300 * s.etp) }] : []),
        ...(hasard(`${s.nom}|${m}`) > 0.85 && m !== mCourant ? [{ siteId, mois: m, libelle: "Heures supplémentaires (4 h)", nature: "HEURES", montantBrut: ct((s.brut / (151.67 * s.etp)) * 1.25 * 4) }] : []),
      ]) },
    } });
  }

  // Achats de denrées, frais généraux et intérim
  const depenses: Prisma.DepenseCreateManyInput[] = [];
  let numero = 1000;
  for (const m of mois) {
    const nb = repasDuMois(m);
    for (const f of FAMILLES) for (const [q, egalim] of f.qualites.entries()) {
      const date = jour(m, 3 + q * 7);
      if (date > aujourdhui) continue;
      // Mois en cours : seulement la part des repas déjà servis
      depenses.push({ siteId, nature: "DENREES", date, fournisseur: f.fournisseur, categorie: f.famille, egalim, numeroFacture: `F-${++numero}`, tauxTva: 5.5, montantHT: ct((nb * COUT_DENREES * f.part / f.qualites.length) * autour(`${f.famille}|${m}|${q}`, 0.08)) });
    }
    for (const [categorie, fournisseur, montant, j, tauxTva, tousLes] of FRAIS) {
      const date = jour(m, j);
      if (date > aujourdhui || (tousLes && Number(m.slice(5)) % tousLes)) continue;
      const hiver = categorie.startsWith("Énergie") ? (["11", "12", "01", "02", "03"].includes(m.slice(5)) ? 1.25 : 0.85) : 1;
      depenses.push({ siteId, nature: "FRAIS", date, fournisseur, categorie, numeroFacture: `F-${++numero}`, tauxTva, montantHT: ct(montant * hiver * (categorie.startsWith("Loyers") || categorie === "Assurances" ? 1 : autour(`${categorie}|${m}`, 0.1))) });
    }
  }
  await db.depense.createMany({ data: depenses });
  for (const [i, m] of mois.entries()) {
    if (i % 3 !== 0) continue;
    const enCours = m === mCourant, heures = 35 + (i % 2) * 35, tauxHT = 24.6;
    const mission = { siteId, mois: m, nom: ["Léa P.", "Yanis B.", "Marie C.", "Hugo T.", "Awa N."][Math.floor(i / 3) % 5], poste: "Agent de production", agence: "Agence Renfort (test)", motif: i % 2 ? "Congés" : "Surcroît d'activité", debut: jour(m, 7), fin: jour(m, 11), heuresPrevues: heures, tauxHT };
    // La mission du mois en cours attend sa facture
    if (enCours) await db.missionInterim.create({ data: mission });
    else await db.depense.create({ data: { siteId, nature: "FRAIS", date: jour(m, 25), fournisseur: mission.agence, categorie: RUBRIQUE_INTERIM, numeroFacture: `F-${++numero}`, tauxTva: 20, montantHT: ct(heures * tauxHT), missions: { create: { ...mission, heuresFacturees: heures } } } });
  }
  await db.provision.create({ data: { siteId, categorie: "Frais de siège", libelle: "Montant mensuel convenu", montantHT: 4200, moisDebut: mois[0] } });

  // Factures fournisseurs envoyées au siège : contrôlées, sauf celles du mois dernier ; la dernière décade reste à envoyer
  for (const m of clos) for (const decade of DECADES) {
    if (m === clos.at(-1) && decade === 3) continue;
    const b = bornesDecade(m, decade), controle = m !== clos.at(-1);
    const l = await db.depense.findMany({ where: { siteId, date: { gte: b.debut, lt: b.fin } }, select: { id: true, montantHT: true, tauxTva: true } });
    if (!l.length || !decadeTerminee(m, decade)) continue;
    const e = await db.envoiDecade.create({ data: { siteId, mois: m, decade, statut: controle ? "CONTROLE" : "ENVOYE", envoyeLe: b.fin, controleLe: controle ? ajouterJours(b.fin, 2) : null, nbFactures: l.length, totalHT: ct(l.reduce((t, d) => t + d.montantHT, 0)), totalTTC: ct(l.reduce((t, d) => t + d.montantHT * (1 + d.tauxTva / 100), 0)) } });
    await db.depense.updateMany({ where: { id: { in: l.map((d) => d.id) } }, data: { envoiId: e.id } });
  }

  // Inventaires détaillés de fin de mois (le stock d'ouverture compris) ; celui du mois en cours reste à faire
  for (const m of [moisSuivant(mois[0], -1), ...clos]) {
    const lignes = INVENTAIRE.map(([produit, famille, unite, base, prixUnitaireHT], i) => ({ produit, famille, unite, prixUnitaireHT, ordre: i + 1, quantite: Math.round(base * (m.endsWith("-08") ? 0.6 : 1) * autour(`${produit}|${m}`, 0.2)) }));
    await db.inventaire.create({ data: { siteId, mois: m, valeurHT: ct(lignes.reduce((t, l) => t + l.quantite * l.prixUnitaireHT, 0)), lignes: { create: lignes } } });
  }

  // Budget : une année moyenne, un peu au-dessus de ce qui a été fait
  const annuel = (total: number) => Math.round((total / Math.max(1, clos.length)) * 12 / 1000) * 1000;
  const repasClos = repas.filter((r) => versISO(r.date).slice(0, 7) < mCourant);
  const prix = new Map(tarifs.map((t) => [`${t.service}|${t.convive}`, t.prixHT]));
  const fraisClos = depenses.filter((d) => d.nature === "FRAIS" && versISO(d.date as Date).slice(0, 7) < mCourant && d.categorie !== "Médecine du travail").reduce((t, d) => t + d.montantHT, 0);
  const postes: [string, number][] = [["VENTES", annuel(repasClos.reduce((t, r) => t + r.nb * prix.get(`${r.service}|${r.convive}`)!, 0) * 1.02)], ["DENREES", annuel(repasClos.reduce((t, r) => t + r.nb, 0) * COUT_DENREES)], ["PERSONNEL", 780000], ["FRAIS", annuel(fraisClos + 4200 * clos.length)]];
  await db.budget.createMany({ data: [...new Set(mois.map((m) => Number(m.slice(0, 4))))].concat(aujourdhui.getUTCMonth() === 11 ? [aujourdhui.getUTCFullYear() + 1] : []).flatMap((annee) => postes.map(([poste, montant]) => ({ siteId, annee, poste, montant }))) });

  await chargerCuisine(siteId, aujourdhui);
  return { salaries: SALARIES.length, factures: nbFactures, inventaires: clos.length + 1 };
}

/** Stock de la cuisine, bons de commande fournisseurs et 30 jours de HACCP. */
async function chargerCuisine(siteId: number, aujourdhui: Date) {
  const espace = String(siteId), auteur = "Équipe cuisine (test)";
  const produits = await db.produit.findMany({ where: { actif: true, fournisseurId: { not: null }, prixCond: { gt: 0 }, ingredients: { some: {} } }, orderBy: { id: "asc" } });
  await db.stockProduit.createMany({ data: produits.map((p) => ({ espace, produitId: p.id, quantite: Math.round(hasard(`stock|${p.nom}`) * 6) * p.qteParCond })) });

  const parFournisseur = new Map<number, typeof produits>();
  for (const p of produits) parFournisseur.set(p.fournisseurId!, [...(parFournisseur.get(p.fournisseurId!) ?? []), p]);
  let n = 0;
  for (const [fournisseurId, liste] of [...parFournisseur].slice(0, 6)) for (const jours of [-8, 3]) {
    const recue = jours < 0, livraison = ajouterJours(aujourdhui, jours), brouillon = !recue && n > 7;
    await db.commandeFournisseur.create({ data: {
      numero: `TEST-${String(++n).padStart(4, "0")}`, fournisseurId, cuisineId: siteId, statut: recue ? "RECUE" : brouillon ? "BROUILLON" : "ENVOYEE", origine: "BESOINS", dateLivraison: livraison, modeEnvoi: "TELEPHONE", creePar: auteur, creeLe: ajouterJours(aujourdhui, Math.min(jours - 4, 0)),
      ...(brouillon ? {} : { envoyeLe: ajouterJours(aujourdhui, Math.min(jours - 4, 0)), envoyePar: auteur }), ...(recue ? { recueLe: livraison, bonLivraison: `BL-${7000 + n}` } : {}),
      lignes: { create: liste.slice(0, 6).map((p) => { const quantite = 1 + Math.round(hasard(`bc|${p.nom}|${jours}`) * 8); return { produitId: p.id, quantite, prixCond: p.prixCond, ...(recue ? { quantiteRecue: quantite, prixRecu: p.prixCond, numeroLot: `L${7000 + n}`, dlc: ajouterJours(livraison, 20) } : {}) }; }) },
    } });
  }

  await parametresHaccp(espace);
  const [equipements, taches] = await Promise.all([db.haccpEquipement.findMany({ where: { espace } }), db.haccpTache.findMany({ where: { espace, frequence: { in: ["QUOTIDIENNE", "APRES_SERVICE"] } } })]);
  const jours = Array.from({ length: 30 }, (_, i) => ajouterJours(aujourdhui, i - 30));
  await db.haccpReleve.createMany({ data: jours.flatMap((d) => equipements.flatMap((e) => [7, 15].map((h) => {
    const alea = hasard(`${e.nom}|${versISO(d)}|${h}`), max = e.tMax ?? 3, ecart = versISO(d) === versISO(jours[18]) && h === 7 && e === equipements[0];
    const valeur = Math.round((ecart ? max + 2.4 : Math.max(e.tMin ?? -99, max - 0.4 - alea * 1.6)) * 10) / 10, conforme = conformeReleve(valeur, e);
    return { equipementId: e.id, le: new Date(d.getTime() + h * 3600000), valeur, conforme, action: conforme ? null : "Porte mal fermée : refermée, nouveau relevé conforme une heure après", auteur };
  }))) });
  await db.haccpNettoyage.createMany({ data: jours.flatMap((date) => taches.map((t) => ({ tacheId: t.id, date, auteur }))) });
  await db.haccpNonConformite.create({ data: { espace, le: new Date(jours[18].getTime() + 7 * 3600000), categorie: "TEMPERATURE", description: `${equipements[0].nom} : température trop haute le matin`, action: "Porte refermée, produits contrôlés à cœur, joint à surveiller", responsable: auteur, statut: "CLOTUREE", clotureeLe: new Date(jours[18].getTime() + 9 * 3600000) } });
}

/** Retrait du code de test : tout ce qui lui appartient, puis son compte. */
export async function retirerGestion(code: string) {
  const site = await db.siteGestion.findUnique({ where: { code }, select: { id: true, utilisateurId: true } });
  if (!site) return;
  const espace = String(site.id);
  await db.$transaction([
    db.commandeFournisseur.deleteMany({ where: { cuisineId: site.id } }), db.stockProduit.deleteMany({ where: { espace } }),
    db.haccpLot.deleteMany({ where: { espace } }), db.haccpReception.deleteMany({ where: { espace } }), db.haccpEquipement.deleteMany({ where: { espace } }), db.haccpTache.deleteMany({ where: { espace } }), db.haccpCuisson.deleteMany({ where: { espace } }),
    db.haccpPlatTemoin.deleteMany({ where: { espace } }), db.haccpNonConformite.deleteMany({ where: { espace } }), db.haccpControle.deleteMany({ where: { espace } }), db.haccpParametres.deleteMany({ where: { espace } }),
    db.siteGestion.delete({ where: { id: site.id } }), db.utilisateur.delete({ where: { id: site.utilisateurId } }),
  ]);
}
