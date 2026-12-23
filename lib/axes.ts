// Axes d'amélioration du tableau de bord : lit les chiffres de la gestion et laisse lib/axes-calcul.ts les comparer.
import type { SiteGestion } from "@prisma/client";
import { axesAmelioration, type LigneVendue, type MoisAnalyse } from "./axes-calcul";
import { compteDuMois } from "./compte";
import { aujourdhuiISO } from "./dates";
import { db } from "./db";
import { type Analyse, libelleMois, livraisonsAFacturer, moisCourant } from "./gestion";

/** Jour du mois à partir duquel les achats du mois en cours se comparent aux repas servis. */
const JOUR_COMPARABLE = 10;

const versAnalyse = (a: Analyse): MoisAnalyse => ({ mois: a.mois[0], repas: a.repas, denrees: a.denrees, personnel: a.personnel, interim: a.interim, familles: a.achatsParFamille, frais: a.fraisParCategorie });

/** `analyses` : les mois jusqu'à celui affiché, du plus ancien au plus récent. Null si aucun mois fini n'a de repas. */
export async function axesDuSite(site: SiteGestion, analyses: Analyse[]) {
  const mois = analyses.map(versAnalyse), courant = moisCourant();
  const base = mois.findLast((m) => m.mois < courant && m.repas > 0);
  if (!base) return null;
  const [compte, factures, livres] = await Promise.all([
    compteDuMois(site, base.mois),
    db.facture.findMany({ where: { siteId: site.id, type: "LIVRAISONS", mois: base.mois, statut: { in: ["EMISE", "PAYEE"] } }, select: { clientNom: true, etablissement: { select: { nom: true } }, lignes: { where: { unite: "repas" } } } }),
    site.accesCuisineCentrale ? livraisonsAFacturer(site, base.mois) : null,
  ]);
  const ventes: LigneVendue[] = [
    ...factures.flatMap((f) => f.lignes.map((l) => ({ client: f.etablissement?.nom ?? f.clientNom, designation: l.designation, quantite: l.quantite, prixHT: l.prixHT }))),
    ...(livres?.clients ?? []).flatMap((c) => c.lignes.flatMap((l) => (l.prixHT === null || l.unite !== "repas" ? [] : [{ client: c.etab.nom, designation: `${l.service} · ${l.convive}`, quantite: l.nb, prixHT: l.prixHT }]))),
  ];
  const enCours = mois.find((m) => m.mois === courant && m.repas > 0 && Number(aujourdhuiISO().slice(8, 10)) >= JOUR_COMPARABLE) ?? null;
  const nomMois = libelleMois(base.mois).toLowerCase(), ca = compte.postes.find((p) => p.code === "VENTES")!.fdm;
  return {
    nomMois, ca, resultat: compte.resultat.fdm,
    axes: axesAmelioration({
      base, nomMois, avant: mois.filter((m) => m.mois < base.mois), enCours, ca, resultat: compte.resultat.fdm, repasN1: compte.repas.n1, coutDenreeCible: site.coutDenreeCible,
      ventes, sansPrix: (livres?.clients ?? []).filter((c) => c.manquants.length).map((c) => c.etab.nom),
    }),
    mois: base.mois,
  };
}
