// Ce que la production d'une cuisine centrale dit de son coût : commandes d'un mois × fiches recettes × prix des produits.
import type { ClientCuisine, Cuisine, PlatServi } from "./axes-calcul";
import { versDate } from "./dates";
import { db } from "./db";
import { moisSuivant, STATUTS_FACTURABLES } from "./gestion";
import { partsDuGrammage } from "./grammage-partage";
import { repasDeCommande } from "./repas";

/** Une hausse se mesure sur les prix enregistrés depuis un an. */
const HISTORIQUE_PRIX = 365 * 86400000;

/** Null si la cuisine n'a pas de commande ce mois-là. */
export async function cuisineDuMois(siteId: number, mois: string): Promise<Cuisine | null> {
  const [debut, fin] = [versDate(`${mois}-01`), versDate(`${moisSuivant(mois)}-01`)];
  const commandes = await db.commande.findMany({
    where: { date: { gte: debut, lt: fin }, statut: { in: [...STATUTS_FACTURABLES, "FACTUREE"] }, etablissement: { cuisineId: siteId }, lignes: { some: {} } },
    select: {
      date: true, repas: true, etablissement: { select: { id: true, nom: true, coefficient: true } },
      lignes: { select: { id: true, recetteId: true, typeConviveId: true, texture: true, quantite: true, option: true, recette: { select: { composante: true } }, typeConvive: { select: { nom: true } } } },
    },
  });
  if (!commandes.length) return null;
  const ingredients = { select: { tauxPerte: true, nom: true, ingredients: { select: { produitId: true, grammages: { select: { typeConviveId: true, quantite: true } } } } } } as const;
  const recettes = new Map((await db.recette.findMany({
    where: { id: { in: [...new Set(commandes.flatMap((c) => c.lignes.map((l) => l.recetteId)))] } },
    select: { id: true, composante: true, ...ingredients.select, liees: { select: { enfant: ingredients } } },
  })).map((r) => [r.id, r]));
  const fiches = [...recettes.values()].flatMap((r) => [r, ...r.liees.map((x) => x.enfant)]);
  const produits = new Map((await db.produit.findMany({
    where: { id: { in: [...new Set(fiches.flatMap((r) => r.ingredients.map((i) => i.produitId)))] } },
    select: { id: true, nom: true, prixCond: true, qteParCond: true, conditionnement: true, uniteBase: true, historiquePrix: { where: { le: { gte: new Date(Date.now() - HISTORIQUE_PRIX) } }, orderBy: { le: "asc" }, take: 1, select: { prixCond: true } } },
  })).map((p) => [p.id, p]));

  // Quantités d'une portion par recette et type de convive (pertes et fiches associées comprises) ; null si un grammage manque
  const portions = new Map<string, Map<number, number> | null>();
  const portion = (recetteId: number, convive: number) => {
    const cle = `${recetteId}|${convive}`;
    if (!portions.has(cle)) {
      const r = recettes.get(recetteId)!, q = new Map<number, number>();
      let complet = r.ingredients.length > 0;
      for (const f of [r, ...r.liees.map((x) => x.enfant)]) for (const i of f.ingredients) {
        const g = i.grammages.find((x) => x.typeConviveId === convive);
        if (!g) { complet = false; continue; }
        q.set(i.produitId, (q.get(i.produitId) ?? 0) + g.quantite * (1 + f.tauxPerte / 100));
      }
      portions.set(cle, complet ? q : null);
    }
    return portions.get(cle)!;
  };
  const prixUnite = (id: number) => { const p = produits.get(id)!; return p.qteParCond > 0 ? p.prixCond / p.qteParCond : 0; };

  const conso = new Map<number, number>(), plats = new Map<string, PlatServi>(), clients = new Map<number, ClientCuisine & { jours: Set<number> }>();
  let connues = 0, toutes = 0, theorique = 0, repas = 0;
  for (const c of commandes) {
    const e = c.etablissement, x = clients.get(e.id) ?? { nom: e.nom, repas: 0, livraisons: 0, denrees: 0, ca: 0, jours: new Set<number>() };
    clients.set(e.id, x);
    x.jours.add(c.date.getTime());
    const n = [...repasDeCommande(c.lignes).values()].reduce((t, v) => t + v, 0), parts = partsDuGrammage(c.lignes);
    x.repas += n; repas += n;
    for (const l of c.lignes) {
      const q = portion(l.recetteId, l.typeConviveId), part = (parts.get(l.id) ?? 1) * e.coefficient;
      toutes += l.quantite;
      if (!q) continue;
      let cout = 0;
      for (const [id, quantite] of q) { conso.set(id, (conso.get(id) ?? 0) + quantite * l.quantite * part); cout += quantite * prixUnite(id); }
      if ([...q.keys()].some((id) => !prixUnite(id))) continue;
      connues += l.quantite;
      theorique += cout * l.quantite * part; x.denrees += cout * l.quantite * part;
      const r = recettes.get(l.recetteId)!, cle = `${l.recetteId}|${l.typeConviveId}`, p = plats.get(cle) ?? { nom: r.nom, composante: r.composante, convive: l.typeConvive.nom, quantite: 0, cout };
      p.quantite += l.quantite * part;
      plats.set(cle, p);
    }
  }
  return {
    repas, theorique, couverture: toutes ? connues / toutes : 0,
    produitsSansPrix: [...conso].filter(([id]) => !prixUnite(id)).sort((a, b) => b[1] - a[1]).map(([id]) => produits.get(id)!.nom),
    plats: [...plats.values()],
    clients: [...clients.values()].map(({ jours, ...x }) => ({ ...x, livraisons: jours.size })),
    hausses: [...conso].flatMap(([id, q]) => {
      const p = produits.get(id)!, avant = p.historiquePrix[0]?.prixCond ?? 0;
      return avant > 0 && p.prixCond > avant && p.qteParCond > 0 ? [{ nom: p.nom, conditionnement: p.conditionnement ?? `${p.qteParCond} ${p.uniteBase}`, avant, apres: p.prixCond, surcout: ((p.prixCond - avant) / p.qteParCond) * q }] : [];
    }),
  };
}
