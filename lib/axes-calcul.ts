// Axes d'amélioration du résultat : calculés par l'application sur les chiffres de la gestion, sans IA ni clé.
// Chaque axe compare un mois fini à la moyenne des mois précédents et chiffre l'écart en euros par mois.

export type MoisAnalyse = {
  mois: string; repas: number; denrees: number; personnel: number; interim: number;
  familles: Map<string, number>; // achats de denrées HT par famille
  frais: Map<string, number>; // frais généraux HT par rubrique
};
export type LigneVendue = { client: string; designation: string; quantite: number; prixHT: number };
export type Detail = { colonnes: string[]; lignes: string[][] };
export type CleAxe = "denrees" | "pertes" | "plats" | "hausses" | "produits" | "port" | "stock" | "personnel" | "heures" | "interim" | "frais" | "budget" | "tarifs" | "prix" | "rentabilite" | "livraisons" | "impayes" | "equilibre" | "volume";
export type Axe = { cle: CleAxe; titre: string; constat: string; action: string; gain: number | null; detail?: Detail };

// Cuisine centrale : ce que disent les commandes et les fiches recettes du mois (lib/axes-cuisine.ts)
export type PlatServi = { nom: string; composante: string; convive: string; quantite: number; cout: number }; // cout : une portion
export type ClientCuisine = { nom: string; repas: number; livraisons: number; denrees: number; ca: number }; // denrees : d'après les recettes
export type Cuisine = {
  repas: number; theorique: number; couverture: number; // part des portions dont la recette a tous ses grammages et ses prix
  produitsSansPrix: string[]; plats: PlatServi[]; clients: ClientCuisine[];
  hausses: { nom: string; conditionnement: string; avant: number; apres: number; surcout: number }[];
};
export type DonneesAxes = {
  base: MoisAnalyse; nomMois: string; // mois fini analysé, « novembre 2026 »
  avant: MoisAnalyse[]; // mois précédents, avec ou sans saisies
  enCours: MoisAnalyse | null; // mois en cours, quand il est assez avancé pour être comparé
  ca: number; resultat: number; repasN1: number | null; coutDenreeCible: number | null;
  ventes: LigneVendue[]; sansPrix: string[]; // clients dont des repas commandés n'ont pas de prix
  cuisine: Cuisine | null;
  transports: number; heuresSup: number; fraisPort: number; stock: number | null; jours: number;
  impayes: { client: string; numero: string; echeance: string; ttc: number }[];
  budget: { poste: string; prevu: number | null; reel: number }[];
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
    ...(hausses.length ? { detail: { colonnes: ["Famille", "Avant, par repas", "Maintenant", "Écart"], lignes: hausses.map((x) => [x.nom, eur(x.de, 2), eur(x.a, 2), `+${eur(x.a - x.de, 2)}`]) } } : {}),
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
    detail: { colonnes: ["Client", "Écart du mois"], lignes: clients.slice(0, 8).map(([nom, g]) => [nom, eur(g)]) },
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

/** Part des portions à connaître pour comparer les recettes aux achats. */
const COUVERTURE_MINI = 0.9;
const pourcent = (x: number) => `${nombre(x * 100)} %`;

/** Achats réels au-dessus de ce que demandent les recettes : pertes, surproduction ou grammages dépassés. */
function axePertes({ base, nomMois, cuisine: c }: DonneesAxes): Axe | null {
  if (!c || c.couverture < COUVERTURE_MINI || !c.repas || !base.repas || c.theorique <= 0) return null;
  const reel = base.denrees / base.repas, prevu = c.theorique / c.repas;
  if (reel < prevu * 1.05) return null;
  return {
    cle: "pertes", titre: "Réduire l'écart entre les recettes et les achats",
    constat: `En ${nomMois}, vos recettes demandent ${eur(prevu, 2)} de denrées par repas et vous en consommez ${eur(reel, 2)} (+${pourcent(reel / prevu - 1)}).`,
    action: "Pesez les restes et la surproduction pendant deux semaines, et vérifiez que les grammages des fiches sont respectés. Si les prix du catalogue sont anciens, mettez-les à jour.",
    gain: (reel - prevu) * base.repas,
  };
}

/** Plats nettement plus chers que les autres plats de la même composante, pour les mêmes convives. */
function axePlats({ nomMois, cuisine: c }: DonneesAxes): Axe | null {
  if (!c) return null;
  const parPlat = new Map<string, { nom: string; composante: string; quantite: number; cout: number; moyen: number; exces: number }>();
  const groupes = new Map<string, PlatServi[]>();
  for (const p of c.plats) { const cle = `${p.composante}|${p.convive}`; groupes.set(cle, [...(groupes.get(cle) ?? []), p]); }
  for (const l of groupes.values()) {
    if (l.length < 3) continue;
    const quantite = somme(l, (p) => p.quantite), moyen = somme(l, (p) => p.quantite * p.cout) / quantite;
    for (const p of l) {
      const e = parPlat.get(p.nom) ?? { nom: p.nom, composante: p.composante, quantite: 0, cout: 0, moyen: 0, exces: 0 };
      e.quantite += p.quantite; e.cout += p.quantite * p.cout; e.moyen += p.quantite * moyen; e.exces += (p.cout - moyen) * p.quantite;
      parPlat.set(p.nom, e);
    }
  }
  const chers = [...parPlat.values()].filter((p) => p.cout > p.moyen * 1.25 && p.exces > 0).sort((a, b) => b.exces - a.exces).slice(0, 5);
  if (!chers.length) return null;
  return {
    cle: "plats", titre: "Servir moins souvent les plats les plus chers",
    constat: `En ${nomMois}, ${enumerer(chers.map((p) => p.nom))} ${chers.length > 1 ? "coûtent" : "coûte"} au moins 25 % de plus que les autres recettes de la même composante.`,
    action: "Remplacez-les une fois sur deux par une recette au coût moyen, ou revoyez leurs ingrédients les plus chers. Le gain indiqué correspond à ce rythme.",
    gain: somme(chers, (p) => p.exces) / 2,
    detail: { colonnes: ["Plat", "Portions", "Coût par portion", "Moyenne", "Surcoût du mois"], lignes: chers.map((p) => [`${p.nom} (${p.composante.toLowerCase()})`, nombre(p.quantite), eur(p.cout / p.quantite, 2), eur(p.moyen / p.quantite, 2), eur(p.exces)]) },
  };
}

function axeHausses({ nomMois, cuisine: c }: DonneesAxes): Axe | null {
  const l = (c?.hausses ?? []).filter((h) => h.apres >= h.avant * 1.03).sort((a, b) => b.surcout - a.surcout);
  if (!l.length) return null;
  return {
    cle: "hausses", titre: "Renégocier les produits qui ont augmenté",
    constat: `${l.length} produit${l.length > 1 ? "s" : ""} de vos recettes ${l.length > 1 ? "ont" : "a"} augmenté d'au moins 3 % depuis un an.`,
    action: `Demandez un nouveau prix ou un produit équivalent, en commençant par ${enumerer(l.slice(0, 2).map((h) => h.nom))}.`,
    gain: somme(l, (h) => h.surcout),
    detail: { colonnes: ["Produit", "Prix avant", "Prix actuel", "Hausse", `Surcoût en ${nomMois}`], lignes: l.slice(0, 8).map((h) => [`${h.nom} (${h.conditionnement})`, eur(h.avant, 2), eur(h.apres, 2), `+${pourcent(h.apres / h.avant - 1)}`, eur(h.surcout)]) },
  };
}

/** Clients dont les denrées pèsent bien plus lourd dans le prix payé que chez les autres. */
function axeRentabilite({ nomMois, cuisine: c }: DonneesAxes): Axe | null {
  if (!c || c.couverture < COUVERTURE_MINI) return null;
  const l = c.clients.filter((x) => x.ca > 0 && x.repas > 0);
  if (l.length < 3) return null;
  const moyenne = somme(l, (x) => x.denrees) / somme(l, (x) => x.ca);
  const faibles = l.map((x) => ({ ...x, manque: x.denrees / moyenne - x.ca })).filter((x) => x.denrees / x.ca > moyenne * 1.15).sort((a, b) => b.manque - a.manque);
  if (!faibles.length || moyenne <= 0) return null;
  return {
    cle: "rentabilite", titre: "Améliorer la marge des clients les moins rentables",
    constat: `En ${nomMois}, les denrées représentent ${pourcent(moyenne)} du prix payé par vos clients, mais bien plus chez ${enumerer(faibles.map((x) => x.nom))}.`,
    action: "Revoyez leur prix, le nombre de composantes ou les grammages. Le gain indiqué les ramène à la moyenne.",
    gain: somme(faibles, (x) => x.manque),
    detail: { colonnes: ["Client", "Repas", "Prix par repas", "Denrées par repas", "Reste par repas"], lignes: faibles.slice(0, 8).map((x) => [x.nom, nombre(x.repas), eur(x.ca / x.repas, 2), eur(x.denrees / x.repas, 2), eur((x.ca - x.denrees) / x.repas, 2)]) },
  };
}

/** Clients dont la marge sur denrées ne paie pas le passage du camion. */
function axeLivraisons({ nomMois, cuisine: c, transports }: DonneesAxes): Axe | null {
  const arrets = somme(c?.clients ?? [], (x) => x.livraisons);
  if (!c || c.couverture < COUVERTURE_MINI || transports <= 0 || !arrets) return null;
  const passage = transports / arrets;
  const l = c.clients.filter((x) => x.ca > 0).map((x) => ({ ...x, perte: passage * x.livraisons - (x.ca - x.denrees) })).filter((x) => x.perte > 0).sort((a, b) => b.perte - a.perte);
  if (!l.length) return null;
  return {
    cle: "livraisons", titre: "Rentabiliser les petites livraisons",
    constat: `Un passage de camion coûte environ ${eur(passage, 2)} en ${nomMois}. ${enumerer(l.map((x) => x.nom))} ne ${l.length > 1 ? "le couvrent" : "le couvre"} pas avec ${l.length > 1 ? "leurs" : "ses"} commandes.`,
    action: "Fixez un minimum de commande, facturez la livraison ou livrez deux jours en une fois.",
    gain: somme(l, (x) => x.perte),
    detail: { colonnes: ["Client", "Livraisons", "Repas par livraison", "Marge par livraison", "Coût du passage"], lignes: l.slice(0, 8).map((x) => [x.nom, nombre(x.livraisons), nombre(x.repas / x.livraisons), eur((x.ca - x.denrees) / x.livraisons, 2), eur(passage, 2)]) },
  };
}

function axesSimples(d: DonneesAxes): Axe[] {
  const { base, nomMois, heuresSup, fraisPort, stock, jours, impayes, cuisine: c } = d, l: Axe[] = [];
  if (c && c.couverture < COUVERTURE_MINI) l.push({
    cle: "produits", titre: "Compléter les prix des produits et les grammages",
    constat: `Le coût n'est connu que pour ${pourcent(c.couverture)} des portions servies en ${nomMois}.${c.produitsSansPrix.length ? ` Produits sans prix : ${enumerer(c.produitsSansPrix, 5)}.` : ""}`,
    action: "Une fois ces fiches complètes, l'application pourra comparer vos recettes à vos achats et calculer la marge de chaque client.", gain: null,
  });
  if (heuresSup >= 200 && heuresSup >= base.personnel * 0.02) l.push({
    cle: "heures", titre: "Limiter les heures supplémentaires",
    constat: `${eur(heuresSup)} d'heures supplémentaires et de variables chargées en ${nomMois}, soit ${pourcent(heuresSup / base.personnel)} du coût du personnel.`,
    action: "Regardez quels jours et quels postes les déclenchent, puis décalez une prise de poste ou répartissez la production.", gain: null,
  });
  if (fraisPort >= GAIN_MINI) l.push({
    cle: "port", titre: "Regrouper les commandes fournisseurs", constat: `${eur(fraisPort)} de frais de port payés en ${nomMois}, car des commandes n'atteignaient pas le franco.`,
    action: "Commandez moins souvent et en plus grande quantité chez ces fournisseurs.", gain: fraisPort,
  });
  const jour = jours ? base.denrees / jours : 0;
  if (stock && jour > 0 && stock > jour * 10) l.push({
    cle: "stock", titre: "Alléger le stock", constat: `Le stock de fin ${nomMois} (${eur(stock)}) couvre ${nombre(stock / jour)} jours de service.`,
    action: "Utilisez d'abord les produits en stock et réduisez les prochaines commandes : moins de pertes et de trésorerie bloquée.", gain: null,
  });
  if (impayes.length) l.push({
    cle: "impayes", titre: "Relancer les factures en retard", constat: `${impayes.length} facture${impayes.length > 1 ? "s ont" : " a"} dépassé ${impayes.length > 1 ? "leur" : "son"} échéance, pour ${eur(somme(impayes, (f) => f.ttc))} TTC.`,
    action: "Cela ne change pas le résultat, mais améliore votre trésorerie.", gain: null,
    detail: { colonnes: ["Client", "Facture", "Échéance", "Montant TTC"], lignes: [...impayes].sort((a, b) => b.ttc - a.ttc).slice(0, 8).map((f) => [f.client, f.numero, f.echeance, eur(f.ttc, 2)]) },
  });
  const depasses = d.budget.filter((b) => b.prevu && b.reel > b.prevu * 1.02 && b.reel - b.prevu >= GAIN_MINI);
  if (depasses.length) l.push({
    cle: "budget", titre: "Revenir dans le budget", constat: `En ${nomMois}, vous dépassez le budget pour ${enumerer(depasses.map((b) => b.poste))}.`,
    action: "Commencez par le poste qui dépasse le plus, ou corrigez le budget s'il n'est plus réaliste.", gain: null,
    detail: { colonnes: ["Poste", "Budget", "Réel", "Dépassement"], lignes: depasses.map((b) => [b.poste, eur(b.prevu!), eur(b.reel), eur(b.reel - b.prevu!)]) },
  });
  return l;
}

/** Axes d'amélioration : ce qui bloque d'abord, puis du plus rentable au moins rentable, puis ceux sans gain chiffré. */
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
  const chiffres = [axeDenrees(d), axePertes(d), axePlats(d), axeHausses(d), axePersonnel(d), axeInterim(d), ...axesFrais(d), axePrix(d), axeRentabilite(d), axeLivraisons(d), axeVolume(d), ...axesSimples(d)].filter((x): x is Axe => !!x && (x.gain === null || x.gain >= GAIN_MINI));
  const axes = [...urgents, ...chiffres.sort((a, b) => (b.gain ?? 0) - (a.gain ?? 0))];
  // Peu d'écarts : rappeler ce que rapporte 1 % sur les prix
  if (axes.length < 3 && base.repas && ca > 0 && !axes.some((x) => x.cle === "equilibre")) axes.push({
    cle: "prix", titre: "Réviser vos prix de vente", constat: `En ${nomMois}, un repas rapporte ${eur(ca / base.repas, 2)} et laisse ${eur(Math.max(0, resultat) / base.repas, 2)} de résultat.`,
    action: "Prévoyez une révision annuelle des prix dans vos contrats. Le gain indiqué correspond à 1 % de hausse.", gain: ca / 100,
  });
  return axes;
}
