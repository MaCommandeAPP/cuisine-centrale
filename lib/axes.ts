// Axes d'amélioration du tableau de bord : lit les chiffres de la gestion et laisse lib/axes-calcul.ts les comparer.
import type { SiteGestion } from "@prisma/client";
import { axesAmelioration, type LigneVendue, type MoisAnalyse } from "./axes-calcul";
import { cuisineDuMois } from "./axes-cuisine";
import { compteDuMois } from "./compte";
import { aujourdhuiISO, versDate, versISO } from "./dates";
import { db } from "./db";
import { totauxFacture } from "./factures";
import { type Analyse, debutMois, libelleMois, livraisonsAFacturer, moisCourant, moisSuivant } from "./gestion";

/** Jour du mois à partir duquel les achats du mois en cours se comparent aux repas servis. */
const JOUR_COMPARABLE = 10;

const versAnalyse = (a: Analyse): MoisAnalyse => ({ mois: a.mois[0], repas: a.repas, denrees: a.denrees, personnel: a.personnel, interim: a.interim, familles: a.achatsParFamille, frais: a.fraisParCategorie });

/** `analyses` : les mois jusqu'à celui affiché, du plus ancien au plus récent. Null si aucun mois fini n'a de repas. */
export async function axesDuSite(site: SiteGestion, analyses: Analyse[]) {
  const mois = analyses.map(versAnalyse), courant = moisCourant();
  const base = mois.findLast((m) => m.mois < courant && m.repas > 0);
  if (!base) return null;
  const analyse = analyses.find((a) => a.mois[0] === base.mois)!;
  const [compte, factures, livres, cuisine, port, echues] = await Promise.all([
    compteDuMois(site, base.mois),
    db.facture.findMany({ where: { siteId: site.id, type: "LIVRAISONS", mois: base.mois, statut: { in: ["EMISE", "PAYEE"] } }, select: { clientNom: true, etablissement: { select: { nom: true } }, lignes: true } }),
    site.accesCuisineCentrale ? livraisonsAFacturer(site, base.mois) : null,
    site.accesCuisineCentrale ? cuisineDuMois(site.id, base.mois) : null,
    db.commandeFournisseur.aggregate({ where: { OR: [{ siteId: site.id }, { siteId: null, cuisineId: site.id }], statut: { notIn: ["BROUILLON", "ANNULEE"] }, dateLivraison: { gte: debutMois(base.mois), lt: debutMois(moisSuivant(base.mois)) } }, _sum: { fraisPort: true } }),
    db.facture.findMany({ where: { siteId: site.id, statut: "EMISE", type: { not: "AVOIR" }, echeance: { lt: versDate(aujourdhuiISO()) } }, include: { lignes: true } }),
  ]);
  const vendues = [
    ...factures.flatMap((f) => f.lignes.map((l) => ({ unite: l.unite, client: f.etablissement?.nom ?? f.clientNom, designation: l.designation, quantite: l.quantite, prixHT: l.prixHT }))),
    ...(livres?.clients ?? []).flatMap((c) => c.lignes.flatMap((l) => (l.prixHT === null ? [] : [{ unite: l.unite ?? "repas", client: c.etab.nom, designation: `${l.service} · ${l.convive}`, quantite: l.nb, prixHT: l.prixHT }]))),
  ];
  const ventes: LigneVendue[] = vendues.filter((v) => v.unite === "repas");
  for (const c of cuisine?.clients ?? []) c.ca = vendues.reduce((t, v) => (v.client === c.nom ? t + v.quantite * v.prixHT : t), 0);
  const fdm = (code: string) => compte.postes.find((p) => p.code === code)!.fdm;
  const enCours = mois.find((m) => m.mois === courant && m.repas > 0 && Number(aujourdhuiISO().slice(8, 10)) >= JOUR_COMPARABLE) ?? null;
  const nomMois = libelleMois(base.mois).toLowerCase(), ca = fdm("VENTES");
  return {
    nomMois, ca, resultat: compte.resultat.fdm,
    axes: axesAmelioration({
      base, nomMois, avant: mois.filter((m) => m.mois < base.mois), enCours, ca, resultat: compte.resultat.fdm, repasN1: compte.repas.n1, coutDenreeCible: site.coutDenreeCible,
      ventes, sansPrix: (livres?.clients ?? []).filter((c) => c.manquants.length).map((c) => c.etab.nom),
      cuisine, transports: -fdm("TRANSPORTS"), heuresSup: analyse.paies[0].autresVariables, fraisPort: port._sum.fraisPort ?? 0, stock: analyse.stockFin, jours: analyse.jours,
      impayes: echues.map((f) => ({ client: f.clientNom, numero: f.numero ?? "", echeance: versISO(f.echeance!).split("-").reverse().join("/"), ttc: totauxFacture(f.lignes).ttc })),
      budget: [{ poste: "Denrées", prevu: analyse.budget.DENREES, reel: analyse.denrees }, { poste: "Personnel", prevu: analyse.budget.PERSONNEL, reel: analyse.personnel }, { poste: "Frais", prevu: analyse.budget.FRAIS, reel: analyse.fraisHT }],
    }),
    mois: base.mois,
  };
}
