// Axes d'amélioration du résultat : calculés par l'application sur les chiffres de la gestion, sans IA ni clé.
// Chaque axe compare un mois fini à la moyenne des mois précédents et chiffre l'écart en euros par mois.

export type MoisAnalyse = {
  mois: string; repas: number; denrees: number; personnel: number; interim: number;
  familles: Map<string, number>; // achats de denrées HT par famille
  frais: Map<string, number>; // frais généraux HT par rubrique
};
export type LigneVendue = { client: string; designation: string; quantite: number; prixHT: number };
export type Axe = { cle: "denrees" | "personnel" | "interim" | "frais" | "tarifs" | "prix" | "equilibre" | "volume"; titre: string; constat: string; action: string; gain: number | null };
export type DonneesAxes = {
  base: MoisAnalyse; nomMois: string; // mois fini analysé, « novembre 2026 »
  avant: MoisAnalyse[]; // mois précédents, avec ou sans saisies
  enCours: MoisAnalyse | null; // mois en cours, quand il est assez avancé pour être comparé
  ca: number; resultat: number; repasN1: number | null; coutDenreeCible: number | null;
  ventes: LigneVendue[]; sansPrix: string[]; // clients dont des repas commandés n'ont pas de prix
};

const nombre = (n: number, dec = 0) => n.toLocaleString("fr-FR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
const eur = (n: number, dec = 0) => `${nombre(n, dec)} €`;
const somme = <T,>(l: T[], f: (x: T) => number) => l.reduce((t, x) => t + f(x), 0);
/** « Énergie et Carburant », « A, B et 3 autres » */
const enumerer = (l: string[], max = 3) => {
  const noms = l.length > max ? [...l.slice(0, max), `${l.length - max} autre${l.length - max > 1 ? "s" : ""}`] : l;
  return noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms[0] ?? "";
};

/** Gain sous lequel un écart ne mérite pas d'être signalé, en euros par mois. */
const GAIN_MINI = 50;
/** Il faut au moins deux mois complets pour parler de moyenne. */
const MOIS_MINI = 2;

/** Coût moyen par repas sur les mois où les repas et ce coût sont saisis. */
function moyenneParRepas(mois: MoisAnalyse[], cout: (m: MoisAnalyse) => number) {
  const l = mois.filter((m) => m.repas > 0 && cout(m) > 0);
  return l.length < MOIS_MINI ? null : somme(l, cout) / somme(l, (m) => m.repas);
}

function axeDenrees({ base, nomMois, avant, enCours, coutDenreeCible }: DonneesAxes): Axe | null {
  const m = enCours ?? base;
  if (!m.repas || m.denrees <= 0) return null;
  const moyenne = moyenneParRepas(enCours && base.repas ? [...avant, base] : avant, (x) => x.denrees), ref = coutDenreeCible ?? moyenne, cout = m.denrees / m.repas;
  if (!ref || cout < ref * 1.02) return null;
  const mois = (enCours && base.repas ? [...avant, base] : avant).filter((x) => x.repas > 0 && x.denrees > 0), repas = somme(mois, (x) => x.repas);
  const hausses = mois.length < MOIS_MINI ? [] : [...m.familles].map(([nom, v]) => ({ nom, de: somme(mois, (x) => x.familles.get(nom) ?? 0) / repas, a: v / m.repas })).filter((x) => x.a - x.de >= 0.01).sort((x, y) => y.a - y.de - (x.a - x.de));
  const h = hausses[0];
  return {
    cle: "denrees", titre: "Ramener le coût des denrées",
    constat: `${eur(cout, 2)} de denrées par repas ${enCours ? "ce mois-ci à ce jour" : `en ${nomMois}`}, contre ${eur(ref, 2)} ${coutDenreeCible ? "d'objectif" : "en moyenne les mois précédents"}.${h ? ` La plus forte hausse : ${h.nom} (${eur(h.a, 2)} par repas contre ${eur(h.de, 2)}).` : ""}`,
    action: `${h ? `Comparez les prix et les quantités achetées en « ${h.nom} »` : "Comparez les prix de vos fournisseurs"}, vérifiez les grammages des fiches recettes et les restes en fin de service.`,
    gain: (cout - ref) * (base.repas || m.repas),
  };
}

function axePersonnel({ base, nomMois, avant }: DonneesAxes): Axe | null {
  const ref = moyenneParRepas(avant, (x) => x.personnel);
  if (!base.repas || !ref) return null;
  const cout = base.personnel / base.repas;
  if (cout < ref * 1.02) return null;
  return {
    cle: "personnel", titre: "Adapter les heures au nombre de repas",
    constat: `${eur(cout, 2)} de personnel par repas en ${nomMois}, contre ${eur(ref, 2)} en moyenne les mois précédents.`,
    action: "Ajustez les plannings, les heures supplémentaires et les remplacements aux jours les moins chargés.",
    gain: (cout - ref) * base.repas,
  };
}

function axeInterim({ base, nomMois }: DonneesAxes): Axe | null {
  if (base.interim < 500 || base.interim < base.personnel * 0.05) return null;
  return {
    cle: "interim", titre: "Réduire le recours à l'intérim",
    constat: `${eur(base.interim)} d'intérim en ${nomMois}, soit ${nombre((base.interim / base.personnel) * 100)} % du coût du personnel.`,
    action: "Si le besoin revient chaque mois, comparez avec un CDD ou des heures complémentaires.", gain: null,
  };
}

function axesFrais({ base, nomMois, avant }: DonneesAxes): Axe[] {
  return [...base.frais].flatMap(([rubrique, montant]): Axe[] => {
    // Une facture trimestrielle se compare aux autres mois où elle est tombée, pas aux mois sans facture
    const l = avant.map((m) => m.frais.get(rubrique) ?? 0).filter((v) => v > 0);
    if (l.length < MOIS_MINI) return [];
    const ref = somme(l, (v) => v) / l.length;
    if (montant < ref * 1.1 || montant - ref < 100) return [];
    return [{
      cle: "frais", titre: `Vérifier les frais « ${rubrique} »`,
      constat: `${eur(montant)} en ${nomMois}, contre ${eur(ref)} en moyenne les mois où cette dépense tombe (+${nombre((montant / ref - 1) * 100)} %).`,
      action: "Contrôlez la facture et le contrat, puis demandez un autre devis si la hausse se confirme.", gain: montant - ref,
    }];
  }).sort((a, b) => b.gain! - a.gain!).slice(0, 2);
}

/** Clients qui paient un même repas moins cher que la moyenne des autres. */
function axePrix({ ventes, nomMois }: DonneesAxes): Axe | null {
  const parClient = new Map<string, number>();
  for (const designation of new Set(ventes.map((v) => v.designation))) {
    const l = ventes.filter((v) => v.designation === designation && v.quantite > 0);
    if (new Set(l.map((v) => v.client)).size < 2) continue;
    const moyen = somme(l, (v) => v.quantite * v.prixHT) / somme(l, (v) => v.quantite);
    for (const v of l) if (v.prixHT < moyen - 0.005) parClient.set(v.client, (parClient.get(v.client) ?? 0) + (moyen - v.prixHT) * v.quantite);
  }
  const clients = [...parClient].sort((a, b) => b[1] - a[1]);
  if (!clients.length) return null;
  return {
    cle: "prix", titre: "Rapprocher les prix de vente entre clients",
    constat: `${enumerer(clients.map(([nom]) => nom))} ${clients.length > 1 ? "paient" : "paie"} le même repas moins cher que la moyenne de vos clients en ${nomMois}.`,
    action: "Revoyez ces prix au prochain renouvellement de contrat.", gain: somme(clients, ([, g]) => g),
  };
}

function axeVolume({ base, nomMois, repasN1, ca }: DonneesAxes): Axe | null {
  if (!repasN1 || !base.repas || base.repas > repasN1 * 0.97) return null;
  const marge = (ca - Math.max(0, base.denrees)) / base.repas;
  return {
    cle: "volume", titre: "Retrouver les repas perdus",
    constat: `${nombre(base.repas)} repas en ${nomMois}, contre ${nombre(repasN1)} le même mois l'an dernier.`,
    action: "Repérez les clients et les services en baisse, puis proposez-leur une offre ou un rendez-vous.",
    gain: marge > 0 && base.denrees > 0 ? (repasN1 - base.repas) * marge : null,
  };
}

/** Axes d'amélioration, du plus rentable au moins rentable (5 au plus). */
export function axesAmelioration(d: DonneesAxes): Axe[] {
  const { base, nomMois, ca, resultat, sansPrix } = d;
  const urgents: Axe[] = [];
  if (sansPrix.length) urgents.push({
    cle: "tarifs", titre: "Fixer les prix manquants", constat: `Des repas commandés par ${enumerer(sansPrix)} n'ont pas de prix : ils ne peuvent pas être facturés et ne comptent pas dans le chiffre d'affaires.`,
    action: "Complétez les tarifs de ces clients.", gain: null,
  });
  if (base.repas && ca > 0 && -resultat / base.repas >= 0.01) urgents.push({
    cle: "equilibre", titre: "Revenir à l'équilibre", constat: `Le résultat de ${nomMois} est de ${eur(resultat)}. Il manque ${eur(-resultat / base.repas, 2)} par repas.`,
    action: "Combinez une hausse de prix et les économies proposées ici pour couvrir cet écart.", gain: null,
  });
  const chiffres = [axeDenrees(d), axePersonnel(d), axeInterim(d), ...axesFrais(d), axePrix(d), axeVolume(d)].filter((x): x is Axe => !!x && (x.gain === null || x.gain >= GAIN_MINI));
  const axes = [...urgents, ...chiffres.sort((a, b) => (b.gain ?? 0) - (a.gain ?? 0))].slice(0, 5);
  // Peu d'écarts : rappeler ce que rapporte 1 % sur les prix
  if (axes.length < 3 && base.repas && ca > 0 && !axes.some((x) => x.cle === "equilibre")) axes.push({
    cle: "prix", titre: "Réviser vos prix de vente", constat: `En ${nomMois}, un repas rapporte ${eur(ca / base.repas, 2)} et laisse ${eur(Math.max(0, resultat) / base.repas, 2)} de résultat.`,
    action: "Prévoyez une révision annuelle des prix dans vos contrats. Le gain indiqué correspond à 1 % de hausse.", gain: ca / 100,
  });
  return axes;
}
