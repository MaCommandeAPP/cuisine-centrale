// Installation de la bibliothèque : grands grossistes, produits de départ et 1 000 fiches recettes modèles.
import { db } from "./db";
import { FOURNISSEURS_NATIONAUX, PRODUITS_BIBLIO, type CleFournisseur } from "./bibliotheque-produits";
import { bibliothequeFiches, regimesDe, coefficientConvive, type FicheModele } from "./bibliotheque-recettes";
import type { FicheIA } from "./ia-recettes";

const PRODUITS = new Map(PRODUITS_BIBLIO.map((p) => [p.nom, p]));
const cle = (s: string) => s.toLowerCase();

/** Grammage d'un type de convive : grammage adulte × coefficient (demi-pièce au plus près pour les pièces). */
export function grammageConvive(gAdulte: number, unite: string, convive: string) {
  const q = gAdulte * coefficientConvive(convive);
  if (unite === "pièce") return Math.max(0.5, Math.round(q * 2) / 2);
  return q >= 20 ? Math.round(q) : Math.round(q * 10) / 10;
}

/** Fournisseurs nationaux (créés s'ils manquent) : clé → id. */
async function fournisseurs(creer: boolean) {
  const ids = new Map<CleFournisseur, number>();
  for (const f of FOURNISSEURS_NATIONAUX) {
    const ex = await db.fournisseur.findFirst({ where: { nom: { equals: f.nom, mode: "insensitive" } } });
    if (ex) ids.set(f.cle, ex.id);
    else if (creer) ids.set(f.cle, (await db.fournisseur.create({ data: { nom: f.nom, notes: f.notes, delaiJours: f.delaiJours, modeEnvoi: "EMAIL" } })).id);
  }
  return ids;
}

/** Produits de la bibliothèque : nom → id (créés s'ils manquent, rattachés au grossiste habituel s'il existe). */
async function produits(fourn: Map<CleFournisseur, number>, rattacher: boolean) {
  const existants = await db.produit.findMany({ select: { id: true, nom: true, fournisseurId: true } });
  const parNom = new Map(existants.map((p) => [cle(p.nom), p]));
  const ids = new Map<string, number>();
  let crees = 0, rattaches = 0;
  for (const p of PRODUITS_BIBLIO) {
    const fid = fourn.get(p.fournisseur) ?? null;
    const ex = parNom.get(cle(p.nom));
    if (ex) {
      ids.set(p.nom, ex.id);
      if (rattacher && !ex.fournisseurId && fid) { await db.produit.update({ where: { id: ex.id }, data: { fournisseurId: fid } }); rattaches++; }
      continue;
    }
    const c = await db.produit.create({
      data: { nom: p.nom, famille: p.famille, uniteBase: p.unite, conditionnement: p.cond, qteParCond: p.qte, prixCond: 0, allergenes: p.allergenes, fournisseurId: fid, tauxTva: 5.5 },
    });
    ids.set(p.nom, c.id);
    crees++;
  }
  return { ids, crees, rattaches };
}

/** Ajoute les grands grossistes et leur catalogue de départ (sans prix). */
export async function installerFournisseurs() {
  const avant = await db.fournisseur.count();
  const fourn = await fournisseurs(true);
  const { crees, rattaches } = await produits(fourn, true);
  return { fournisseurs: (await db.fournisseur.count()) - avant, produits: crees, rattaches };
}

/** Importe les fiches modèles qui n'existent pas encore (même nom) : toutes, ou seulement celles de la liste. */
export async function importerBibliotheque(noms?: string[]) {
  const fourn = await fournisseurs(false);
  const { ids, crees } = await produits(fourn, false);
  const convives = await db.typeConvive.findMany({ where: { actif: true } });
  const deja = new Set((await db.recette.findMany({ select: { nom: true } })).map((r) => cle(r.nom)));
  let n = 0;
  for (const f of bibliothequeFiches()) {
    if (noms && !noms.includes(f.nom)) continue;
    if (deja.has(cle(f.nom))) continue;
    await db.recette.create({
      data: {
        nom: f.nom, composante: f.composante, tauxPerte: 3, dlcJours: f.dlcJours, regimes: regimesDe(f), textures: f.textures,
        etapes: f.etapes.map((e, i) => `${i + 1}. ${e}`).join("\n"), cuisson: f.cuisson, generePar: "BIBLIOTHEQUE",
        ingredients: {
          create: f.ingredients.map(([p, g]) => ({
            produitId: ids.get(p)!,
            grammages: { create: convives.map((c) => ({ typeConviveId: c.id, quantite: grammageConvive(g, PRODUITS.get(p)!.unite, c.nom) })) },
          })),
        },
      },
    });
    n++;
  }
  return { fiches: n, produits: crees };
}

/** Brouillon de fiche (même format que l'assistant IA) à partir d'une fiche modèle : relu avant enregistrement. */
export async function brouillonDepuisModele(f: FicheModele): Promise<FicheIA> {
  const [convives, catalogue] = await Promise.all([
    db.typeConvive.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } }),
    db.produit.findMany({ where: { actif: true }, select: { nom: true } }),
  ]);
  const noms = new Map(catalogue.map((p) => [cle(p.nom), p.nom]));
  return {
    nom: f.nom, composante: f.composante, tauxPerte: 3, dlcJours: f.dlcJours, regimes: regimesDe(f), textures: f.textures,
    ingredients: f.ingredients.map(([nom, g]) => {
      const p = PRODUITS.get(nom)!;
      return {
        nom, produitCatalogue: noms.get(cle(nom)) ?? null, unite: p.unite, famille: p.famille, allergenes: p.allergenes, tauxPerte: 0,
        grammages: convives.map((c) => ({ convive: c.nom, quantite: grammageConvive(g, p.unite, c.nom) })),
      };
    }),
    etapes: f.etapes, cuisson: f.cuisson, recettesAssociees: [],
    remarques: "Fiche modèle de la bibliothèque : grammages indicatifs (adulte, réduits pour les enfants) à vérifier par le chef et la diététicienne.",
  };
}
