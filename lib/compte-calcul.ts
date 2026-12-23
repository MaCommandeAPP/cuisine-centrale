// Compte du mois : calculs sans base de données (utilisés aussi par le formulaire de facture côté navigateur).

export const GROUPES_FRAIS = [
  { code: "TRANSPORTS", libelle: "Transports" },
  { code: "GENERAUX", libelle: "Frais généraux" },
  { code: "FINANCIERS", libelle: "Frais financiers" },
  { code: "GESTION", libelle: "Frais de gestion" },
] as const;
/** Lignes du compte où peut aller une rubrique de facture : les frais, et le personnel (intérim, formation…). */
export const GROUPES_RUBRIQUES = [{ code: "PERSONNEL", libelle: "Personnel" }, ...GROUPES_FRAIS] as const;
export type GroupeFrais = (typeof GROUPES_RUBRIQUES)[number]["code"];
export const groupeValide = (g: string | null | undefined): GroupeFrais => GROUPES_RUBRIQUES.find((x) => x.code === g)?.code ?? "GENERAUX";

/** Lignes du compte, dans l'ordre d'affichage. Le chiffre d'affaires est positif, les charges négatives. */
export const POSTES_COMPTE = [
  { code: "VENTES", libelle: "Chiffre d'affaires" },
  { code: "DENREES", libelle: "Denrées" },
  { code: "PERSONNEL", libelle: "Personnel" },
  ...GROUPES_FRAIS,
] as const;
export type PosteCompte = (typeof POSTES_COMPTE)[number]["code"];

/** Chiffres N-1 que l'on peut saisir ou importer : l'activité, puis chaque ligne du compte. */
export const POSTES_REFERENCE = [{ code: "JOURS", libelle: "Jours servis" }, { code: "REPAS", libelle: "Repas" }, ...POSTES_COMPTE] as const;

type ProvisionCalc = { moisDebut: string; moisFin: string | null; soldes: { mois: string }[] };
/** La provision couvre ce mois, qu'elle soit soldée ou non. */
export const provisionCouvre = (p: ProvisionCalc, mois: string) => p.moisDebut <= mois && (p.moisFin === null || mois <= p.moisFin);
/** La provision compte dans ce mois : elle le couvre et n'a pas été soldée. */
export const provisionActive = (p: ProvisionCalc, mois: string) => provisionCouvre(p, mois) && !p.soldes.some((s) => s.mois === mois);

/**
 * aControler : montant que le siège contrôle sur la ligne (tout sauf les factures envoyées par décade), 0 s'il n'y en a pas.
 * controle : ce montant est contrôlé. enAttente : factures dont la décade n'est pas encore contrôlée.
 */
export type LigneCompte = { libelle: string; fdm: number; compte: number | null; aControler?: number; controle?: boolean; enAttente?: number; note?: string };
/** activite : jours servis et repas, contrôlés comme les autres lignes (absente des mois clôturés avant ce contrôle). */
export type Mouvements = { jours: number; repas: number; activite?: LigneCompte[]; postes: Record<PosteCompte, LigneCompte[]>; vide: boolean };
export type Colonnes = { n1: number | null; fdm: number | null; compte: number | null };
export type LigneAffichee = Colonnes & { libelle: string };

/** Partie du compte qui regroupe les jours servis et les repas, pour le contrôle du siège. */
export const ACTIVITE = "ACTIVITE";
export const JOURS_SERVIS = "Jours servis", REPAS = "Repas";
export const cleControle = (poste: string, libelle: string) => `${poste}|${libelle}`;
/** Deux montants égaux au centime. */
export const memeMontant = (a: number, b: number) => Math.round(a * 100) === Math.round(b * 100);

/**
 * Ligne du compte. Rien n'entre dans la colonne Compte sans contrôle du siège : les factures par leur décade, tout le
 * reste ligne par ligne. Un montant modifié depuis son contrôle est à contrôler de nouveau.
 */
export function ligneControlee(libelle: string, fdm: number, factures: { total: number; controlees: number | null }, controle: number | undefined, note?: string): LigneCompte {
  const reste = memeMontant(fdm, factures.total) ? 0 : Math.round((fdm - factures.total) * 100) / 100;
  const ok = reste !== 0 && controle !== undefined && memeMontant(controle, reste);
  return {
    libelle, fdm, aControler: reste, controle: ok, enAttente: Math.round((factures.total - (factures.controlees ?? 0)) * 100) / 100 || 0, note,
    compte: factures.controlees === null && !ok ? null : (factures.controlees ?? 0) + (ok ? reste : 0),
  };
}

/** Lignes que le siège doit encore contrôler, hors factures envoyées par décade. */
export function lignesAControler(m: Mouvements) {
  const parties: [string, LigneCompte[]][] = [[ACTIVITE, m.activite ?? []], ...POSTES_COMPTE.map((p): [string, LigneCompte[]] => [p.code, m.postes[p.code]])];
  return parties.flatMap(([poste, l]) => l.filter((x) => x.aControler && !x.controle).map((x) => ({ poste, libelle: x.libelle, montant: x.aControler! })));
}

const somme = (l: number[]) => l.reduce((t, x) => t + x, 0);
const sommeOuVide = (l: (number | null)[]) => (l.every((x) => x === null) ? null : somme(l.map((x) => x ?? 0)));

/**
 * Compte à trois colonnes. N-1 : le chiffre saisi ou importé pour la ligne s'il existe (le détail par rubrique n'est
 * alors pas connu), sinon ce que l'application a enregistré l'an dernier.
 */
export function construireCompte(m: Mouvements, avant: Mouvements, reference: Map<string, number>) {
  const postes = POSTES_COMPTE.map(({ code, libelle }) => {
    const ref = reference.get(code); // « || 0 » plus bas : évite d'afficher « -0 € »
    const signe = code === "VENTES" ? 1 : -1;
    const hier = ref !== undefined || avant.vide ? [] : avant.postes[code];
    const noms = [...new Set([...m.postes[code], ...hier].map((l) => l.libelle))];
    const lignes: LigneAffichee[] = noms.map((nom) => {
      const a = m.postes[code].find((l) => l.libelle === nom), b = hier.find((l) => l.libelle === nom);
      return { libelle: nom, n1: b?.fdm ?? null, fdm: a?.fdm ?? null, compte: a?.compte ?? null };
    });
    return {
      code, libelle, lignes,
      n1: ref !== undefined ? signe * ref || 0 : avant.vide ? null : somme(hier.map((l) => l.fdm)),
      fdm: somme(m.postes[code].map((l) => l.fdm)),
      compte: sommeOuVide(m.postes[code].map((l) => l.compte)),
    };
  });
  const total = (charges: boolean) => {
    const l = postes.filter((p) => !charges || p.code !== "VENTES");
    return { n1: sommeOuVide(l.map((p) => p.n1)), fdm: somme(l.map((p) => p.fdm)), compte: sommeOuVide(l.map((p) => p.compte)) };
  };
  const jours1 = reference.get("JOURS") ?? (avant.vide ? null : avant.jours), repas1 = reference.get("REPAS") ?? (avant.vide ? null : avant.repas);
  const activite = (nom: string) => m.activite?.find((l) => l.libelle === nom)?.compte ?? null;
  // Le résultat du Compte n'a de sens que si toutes les lignes y sont
  const complet = !!m.activite && !lignesAControler(m).length && POSTES_COMPTE.every((p) => m.postes[p.code].every((l) => memeMontant(l.fdm, l.compte ?? 0)));
  return { complet, aControler: lignesAControler(m).length, postes, depenses: total(true), resultat: total(false), jours: { n1: jours1, fdm: m.jours, compte: activite(JOURS_SERVIS) }, repas: { n1: repas1, fdm: m.repas, compte: activite(REPAS) } };
}
export type Compte = ReturnType<typeof construireCompte>;

/** Couleur d'une date de clôture (AAAA-MM-JJ) : vert avant ou une fois fait, jaune le jour même, rouge dès le lendemain. */
export const couleurEcheance = (date: string, aujourdhui: string, fait: boolean): "vert" | "jaune" | "rouge" =>
  fait || aujourdhui < date ? "vert" : aujourdhui === date ? "jaune" : "rouge";

/** Rubrique des factures d'agences d'intérim. */
export const RUBRIQUE_INTERIM = "Intérim";
/** Heures mensuelles d'un temps plein (35 h par semaine). */
export const HEURES_TEMPS_PLEIN = 151.67;

const JOUR = 86400000;
/** Découpe une mission par mois ; les heures suivent les jours du lundi au vendredi (tous les jours s'il n'y en a pas). */
export function decouperMission(debut: Date, fin: Date, heures: number) {
  const jours: Date[] = [];
  for (let t = debut.getTime(); t <= fin.getTime(); t += JOUR) jours.push(new Date(t));
  const ouvre = (d: Date) => d.getUTCDay() !== 0 && d.getUTCDay() !== 6;
  const comptes = jours.some(ouvre) ? jours.filter(ouvre) : jours;
  const mois = [...new Set(jours.map((d) => d.toISOString().slice(0, 7)))];
  let reste = heures;
  const parts = mois.map((m, i) => {
    const duMois = jours.filter((d) => d.toISOString().startsWith(m));
    const h = i === mois.length - 1 ? reste : heures * comptes.filter((d) => d.toISOString().startsWith(m)).length / comptes.length;
    const arrondies = Math.round(h * 100) / 100;
    reste -= arrondies;
    return { mois: m, debut: duMois[0], fin: duMois[duMois.length - 1], heures: arrondies };
  });
  return parts.filter((p) => p.heures > 0);
}

type MissionCalc = { heuresPrevues: number; tauxHT: number; heuresFacturees: number | null; ecartAccepte: boolean; depenseId: number | null };
/** Heures à retenir : celles de la facture quand elle est arrivée, sinon les heures prévues. */
export const heuresMission = (m: MissionCalc) => (m.depenseId !== null ? m.heuresFacturees ?? m.heuresPrevues : m.heuresPrevues);
export const montantMission = (m: MissionCalc) => Math.round(heuresMission(m) * m.tauxHT * 100) / 100;
export const ecartMission = (m: MissionCalc) => Math.round((heuresMission(m) - m.heuresPrevues) * 100) / 100;
export const ecartATraiter = (m: MissionCalc) => ecartMission(m) !== 0 && !m.ecartAccepte;

/** Rubrique des cessions de personnel (salarié prêté à un autre site ou reçu de lui). */
export const RUBRIQUE_PERSONNEL_CEDE = "Personnel prêté ou reçu";
/** Effet d'une cession sur les charges d'un site : en plus pour celui qui reçoit, en moins pour celui qui envoie. */
export const montantCession = (c: { versSiteId: number; montantHT: number }, siteId: number) => (c.versSiteId === siteId ? c.montantHT : -c.montantHT);

export const STOCK_NON_REPARTI = "Stock non réparti par famille";
type Inventorie = { valeurHT: number; lignes: { famille: string | null; quantite: number; prixUnitaireHT: number }[] } | null;
type Montant = { categorie: string; montantHT: number };
export type LigneDenrees = { famille: string; stockDebut: number; achats: number; cessions: number; stockFin: number; consomme: number; joursStock: number | null };

/**
 * Denrées par famille. Comme pour le total, le stock n'entre dans la consommation que si les deux inventaires existent ;
 * il n'est réparti par famille que s'ils sont tous les deux détaillés par produit.
 */
export function tableauDenrees(x: { familles: string[]; achats: Montant[]; cessions: Montant[]; debut: Inventorie; fin: Inventorie; jours: number }): { lignes: LigneDenrees[]; total: LigneDenrees } {
  const complet = x.debut !== null && x.fin !== null;
  const detaille = [x.debut, x.fin].every((i) => !i || i.lignes.length > 0 || i.valeurHT === 0);
  const parFamille = (l: Montant[]) => { const m = new Map<string, number>(); for (const e of l) m.set(e.categorie, (m.get(e.categorie) ?? 0) + e.montantHT); return m; };
  const stock = (i: Inventorie) => (!i ? new Map<string, number>() : detaille ? parFamille(i.lignes.map((l) => ({ categorie: l.famille ?? STOCK_NON_REPARTI, montantHT: l.quantite * l.prixUnitaireHT }))) : new Map([[STOCK_NON_REPARTI, i.valeurHT]]));
  const [achats, cessions, debut, fin] = [parFamille(x.achats), parFamille(x.cessions), stock(x.debut), stock(x.fin)];
  const ligne = (famille: string, a: number, c: number, d: number, f: number): LigneDenrees => {
    const consomme = a + c + (complet ? d - f : 0);
    return { famille, stockDebut: d, achats: a, cessions: c, stockFin: f, consomme, joursStock: famille !== STOCK_NON_REPARTI && x.jours && consomme > 0 && f > 0 ? f / (consomme / x.jours) : null };
  };
  const noms = [...new Set([...x.familles, ...achats.keys(), ...cessions.keys(), ...debut.keys(), ...fin.keys()])];
  const rang = (n: string) => (n === STOCK_NON_REPARTI ? 1 : 0);
  const lignes = noms.map((n) => ligne(n, achats.get(n) ?? 0, cessions.get(n) ?? 0, debut.get(n) ?? 0, fin.get(n) ?? 0)).filter((l) => l.achats || l.cessions || l.stockDebut || l.stockFin).sort((a, b) => rang(a.famille) - rang(b.famille));
  // Le total du stock vient de l'inventaire lui-même, comme dans le compte
  return { lignes, total: ligne("Total", somme([...achats.values()]), somme([...cessions.values()]), x.debut?.valeurHT ?? 0, x.fin?.valeurHT ?? 0) };
}

// Familles du catalogue produits qui portent un autre nom dans les achats
const SYNONYMES: [RegExp, string][] = [
  [/boulang|patiss|viennois/, "pain"], [/\bmer\b|maree|crustace|coquillage/, "poisson"], [/boucher|volaille|charcut|porc|boeuf|agneau/, "viande"],
  [/ovoprod|cremerie|fromage|yaourt|beurre|\bbof\b/, "laitier"], [/primeur|crudite/, "legume"], [/aide|condiment|conserve|feculent/, "epicerie"], [/\beaux?\b|jus|\bvins?\b/, "boisson"],
];
/** Famille d'achat qui correspond à la famille d'un produit du catalogue ; à défaut « Autres denrées ». */
export function familleAchat(famille: string | null, categories: string[]): string {
  const mots = (t: string) => norm(t.replace(/œ/gi, "oe")).split(" ").map((m) => m.replace(/s$/, "")).filter((m) => m.length > 2 && !["produit", "autre", "denree", "frai"].includes(m));
  const f = famille ?? "", exacte = categories.find((c) => norm(c) === norm(f));
  if (exacte) return exacte;
  const cherche = [...mots(f), ...SYNONYMES.filter(([r]) => r.test(norm(f.replace(/œ/gi, "oe")))).map(([, m]) => m)];
  const surgele = categories.find((c) => cherche.includes("surgele") && mots(c).includes("surgele"));
  return surgele ?? categories.find((c) => mots(c).some((m) => cherche.includes(m))) ?? categories.find((c) => norm(c) === "autres denrees") ?? categories.at(-1) ?? "Autres denrées";
}

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
const nombre = (t: string) => {
  const s = t.replace(/[\s\u00a0\u202f€]/g, "").replace(/\u2212/g, "-").replace(",", ".");
  return s === "" || s === "-" ? null : Number(s);
};

/**
 * Tableau N-1 importé : une ligne par poste (son nom en première colonne), puis janvier à décembre.
 * Les cases vides sont ignorées ; les charges peuvent être notées en négatif.
 */
const ANCIENS_NOMS: Record<string, string> = { ventes: "VENTES", ca: "VENTES" }; // modèles remplis avant « Chiffre d'affaires »
export function lireReference(tableau: string[][]): { valeurs: { poste: string; mois: number; montant: number }[]; erreurs: string[] } {
  const valeurs: { poste: string; mois: number; montant: number }[] = [], erreurs: string[] = [];
  for (const [i, ligne] of tableau.entries()) {
    const poste = POSTES_REFERENCE.find((p) => norm(p.libelle) === norm(ligne[0] ?? "") || p.code === ANCIENS_NOMS[norm(ligne[0] ?? "")]);
    if (!poste) { if (i > 0 && norm(ligne[0] ?? "")) erreurs.push(`Ligne « ${ligne[0]} » non reconnue.`); continue; }
    for (let m = 1; m <= 12; m++) {
      const n = nombre(ligne[m] ?? "");
      if (n === null) continue;
      if (!Number.isFinite(n)) erreurs.push(`« ${ligne[m]} » n'est pas un nombre (${poste.libelle}, mois ${m}).`);
      else valeurs.push({ poste: poste.code, mois: m, montant: Math.abs(n) });
    }
  }
  return { valeurs, erreurs };
}

/** Type réel du fichier d'après ses premiers octets (le nom et le type annoncés ne suffisent pas). */
export function typePiece(o: Uint8Array): "application/pdf" | "image/png" | "image/jpeg" | null {
  const debut = (...b: number[]) => b.every((x, i) => o[i] === x);
  if (debut(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  if (debut(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (debut(0xff, 0xd8, 0xff)) return "image/jpeg";
  return null;
}
