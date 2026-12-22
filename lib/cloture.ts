// Clôture du mois : le site termine, le directeur du secteur valide, le siège verrouille.
import type { SiteGestion } from "@prisma/client";
import { db } from "./db";
import { bornesDecade, DECADES, libelleMois } from "./gestion";

export const LIBELLE_CLOTURE: Record<string, string> = { SOUMIS: "Saisies terminées", VALIDE: "Validé par le directeur", CLOTURE: "Clôturé", A_CORRIGER: "À corriger" };
export const COULEUR_CLOTURE: Record<string, string> = { SOUMIS: "bleu", VALIDE: "violet", CLOTURE: "vert", A_CORRIGER: "orange" };

/** Pourquoi une saisie est refusée entre ces deux mois (sans fin : tous les suivants), ou null si elle est possible. */
export async function moisVerrouille(siteId: number, debut: string, fin: string | null = debut): Promise<string | null> {
  const c = await db.clotureMois.findFirst({ where: { siteId, mois: { gte: debut, ...(fin ? { lte: fin } : {}) }, statut: { not: "A_CORRIGER" } }, orderBy: { mois: "asc" } });
  if (!c) return null;
  const nom = libelleMois(c.mois);
  return c.statut === "CLOTURE" ? `${nom} est clôturé : seul l'administrateur peut le rouvrir.`
    : `Les saisies de ${nom.toLowerCase()} sont terminées et en contrôle : elles ne se modifient plus.`;
}

/** Ce qui empêche de terminer le mois (site) puis de le clôturer (siège). */
export async function etatDuMois(site: SiteGestion, mois: string, achats: boolean) {
  const [envois, cessions] = await Promise.all([
    db.envoiDecade.findMany({ where: { siteId: site.id, mois } }),
    db.cession.findMany({ where: { mois, statut: "PROPOSEE", OR: [{ deSiteId: site.id }, { versSiteId: site.id }] } }),
  ]);
  const creeLe = site.creeLe.toISOString().slice(0, 10);
  // L'envoi des factures passe par le module Achats ; les décades d'avant la création du site ne comptent pas
  const decades = !achats ? [] : DECADES.map((d) => ({ d, statut: envois.find((e) => e.decade === d)?.statut ?? null })).filter(({ d, statut }) => statut || bornesDecade(mois, d).finIncluse.toISOString().slice(0, 10) >= creeLe);
  const nom = (d: number) => (d === 1 ? "1re" : `${d}e`);
  const aRepondre = cessions.filter((c) => c.versSiteId === site.id).length, enAttente = cessions.length - aRepondre;
  const s = (n: number) => (n > 1 ? "s" : "");
  return {
    decades,
    site: [
      ...decades.filter((x) => !x.statut || x.statut === "A_CORRIGER").map((x) => ({ texte: `${nom(x.d)} décade de factures à ${x.statut ? "corriger" : "envoyer"}`, page: "achats" })),
      ...(aRepondre ? [{ texte: `${aRepondre} cession${s(aRepondre)} à accepter ou à refuser`, page: "cessions" }] : []),
      ...(enAttente ? [{ texte: `${enAttente} cession${s(enAttente)} en attente de l'autre site`, page: "cessions" }] : []),
    ],
    siege: decades.filter((x) => x.statut !== "CONTROLE").map((x) => `${nom(x.d)} décade de factures à contrôler`),
  };
}
