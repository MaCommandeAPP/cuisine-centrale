import { partsDuGrammage } from "./grammage-partage";
import { db } from "./db";
import { commandesPrevues } from "./previsionnel";
import type { Base } from "./previsionnel-calcul";
import { parametresCuisine } from "./parametres";
import { stocksDe, espaceCuisine } from "./stock";
import { heureLimiteCommande } from "./dates";
import type { Prisma, Repas } from "@prisma/client";
import { COMPOSANTES } from "./constantes";

const rang = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };

// Tâche automatique : verrouille toutes les commandes envoyées dont l'heure limite est passée.
// Appelée à l'ouverture des pages cuisine et par le script planifié (scripts/verrouillage.ts).
export async function verrouillerCommandesEchues(maintenant = new Date()) {
  const ouvertes = await db.commande.findMany({
    where: { statut: { in: ["BROUILLON", "ENVOYEE"] }, date: { gte: new Date(maintenant.getTime() - 86400000 * 1) } },
    include: { etablissement: true },
  });
  let n = 0;
  for (const c of ouvertes) {
    const limite = heureLimiteCommande(c.date, c.etablissement.joursAvance, c.etablissement.heureLimite);
    if (limite <= maintenant) {
      // Une commande restée en brouillon à l'heure limite est quand même prise en compte
      await db.commande.update({ where: { id: c.id }, data: { statut: "VERROUILLEE", verrouilleeLe: maintenant } });
      n++;
    }
  }
  return n;
}

export type LigneBesoin = {
  produitId: number; produit: string; unite: string; fournisseur: string;
  besoin: number; stock: number; aCommander: number; nbCond: number; conditionnement: string; cout: number;
};

// filtre : limite le calcul aux clients visibles par la personne (voir filtreCommandesClients)
// cuisineId : cuisine centrale qui produit (son stock est déduit des besoins)
// base : commandes réelles, ou prévisionnel réparti sur les plats du menu
export async function calculerProduction(date: Date, repas: Repas, filtre: Prisma.CommandeWhereInput = {}, cuisineId: number | null = null, base: Base = "reel") {
  const prevues = base === "previ" ? await commandesPrevues(date, date, [repas], filtre) : null;
  const commandes = prevues?.commandes ?? await db.commande.findMany({
    where: { ...filtre, date, repas, statut: { not: "BROUILLON" }, lignes: { some: {} } },
    include: {
      etablissement: { include: { tournee: true } },
      lignes: {
        include: {
          typeConvive: true,
          recette: {
            include: {
              ingredients: { include: { produit: { include: { fournisseur: true } }, grammages: true } },
              // Fiches associées (sauce, jus…) : produites avec le plat, dans les mêmes quantités
              liees: { include: { enfant: { include: { ingredients: { include: { produit: { include: { fournisseur: true } }, grammages: true } } } } } },
            },
          },
        },
      },
    },
    orderBy: [{ etablissement: { tournee: { nom: "asc" } } }, { etablissement: { ordreTournee: "asc" } }, { etablissement: { nom: "asc" } }],
  });
  const brouillons = prevues ? 0 : await db.commande.count({ where: { ...filtre, date, repas, statut: "BROUILLON" } });

  // 1. Portions par recette, type de convive et texture
  const portions = new Map<string, { recette: string; composante: string; convive: string; texture: string; quantite: number }>();
  // 2. Besoins par produit
  const besoins = new Map<number, LigneBesoin>();
  const alertes = new Set<string>(prevues?.alertes);

  for (const c of commandes) {
    const parts = partsDuGrammage(c.lignes);
    for (const l of c.lignes) {
     for (const rec of [l.recette, ...l.recette.liees.map((x) => x.enfant)]) {
      const cle = `${rec.id}|${l.typeConviveId}|${l.texture}`;
      const p = portions.get(cle) ?? { recette: rec.id === l.recetteId ? rec.nom : `${rec.nom} (avec ${l.recette.nom})`, composante: l.recette.composante, convive: l.typeConvive.nom, texture: l.texture, quantite: 0 };
      p.quantite += l.quantite;
      portions.set(cle, p);

      if (rec.ingredients.length === 0) alertes.add(`La recette « ${rec.nom} » n'a aucun ingrédient.`);
      for (const ing of rec.ingredients) {
        const g = ing.grammages.find((x) => x.typeConviveId === l.typeConviveId);
        if (!g) {
          alertes.add(`Grammage manquant : « ${ing.produit.nom} » dans « ${rec.nom} » pour ${l.typeConvive.nom}.`);
          continue;
        }
        const qte = l.quantite * g.quantite * (parts.get(l.id) ?? 1) * c.etablissement.coefficient * (1 + rec.tauxPerte / 100);
        const pr = ing.produit;
        const b = besoins.get(pr.id) ?? {
          produitId: pr.id, produit: pr.nom, unite: pr.uniteBase, fournisseur: pr.fournisseur?.nom ?? "Sans fournisseur",
          besoin: 0, stock: 0, aCommander: 0, nbCond: 0, conditionnement: pr.conditionnement ?? `${pr.qteParCond} ${pr.uniteBase}`, cout: 0,
        };
        b.besoin += qte;
        besoins.set(pr.id, b);
      }
     }
    }
  }

  const produits = await db.produit.findMany({ where: { id: { in: [...besoins.keys()] } } });
  const stocks = await stocksDe(espaceCuisine(cuisineId), [...besoins.keys()]);
  for (const b of besoins.values()) {
    const pr = produits.find((p) => p.id === b.produitId)!;
    b.stock = stocks.get(b.produitId) ?? 0;
    b.besoin = Math.round(b.besoin);
    b.aCommander = Math.max(0, b.besoin - b.stock);
    b.nbCond = pr.qteParCond > 0 ? Math.ceil(b.aCommander / pr.qteParCond) : 0;
    b.cout = b.nbCond * pr.prixCond;
  }

  const listeBesoins = [...besoins.values()].sort((a, b) => a.fournisseur.localeCompare(b.fournisseur) || a.produit.localeCompare(b.produit));
  const parFournisseur = new Map<string, LigneBesoin[]>();
  for (const b of listeBesoins.filter((x) => x.nbCond > 0)) {
    parFournisseur.set(b.fournisseur, [...(parFournisseur.get(b.fournisseur) ?? []), b]);
  }

  return {
    commandes,
    brouillons,
    portions: [...portions.values()].sort((a, b) => rang(a.composante) - rang(b.composante) || a.recette.localeCompare(b.recette) || a.convive.localeCompare(b.convive)),
    besoins: listeBesoins,
    parFournisseur,
    alertes: [...alertes],
    totalRepas: commandes.reduce((s, c) => s + Math.max(0, ...groupeParComposante(c.lignes)), 0),
  };
}

// Nombre de repas d'une commande = la composante la plus commandée
function groupeParComposante(lignes: { quantite: number; recette: { composante: string } }[]) {
  const m = new Map<string, number>();
  for (const l of lignes) m.set(l.recette.composante, (m.get(l.recette.composante) ?? 0) + l.quantite);
  return [...m.values()];
}

// Allergènes et coût de revient d'une recette par type de convive
export function analyseRecette(recette: {
  ingredients: { produit: { allergenes: string[]; qteParCond: number; prixCond: number }; grammages: { typeConviveId: number; quantite: number }[] }[];
  tauxPerte: number;
}, convives: { id: number }[]) {
  const allergenes = [...new Set(recette.ingredients.flatMap((i) => i.produit.allergenes))].sort();
  const couts: Record<number, number | null> = {};
  for (const tc of convives) {
    let total = 0;
    let complet = recette.ingredients.length > 0;
    for (const i of recette.ingredients) {
      const g = i.grammages.find((x) => x.typeConviveId === tc.id);
      if (!g) { complet = false; continue; }
      const prixUnite = i.produit.qteParCond > 0 ? i.produit.prixCond / i.produit.qteParCond : 0;
      total += g.quantite * (1 + recette.tauxPerte / 100) * prixUnite;
    }
    couts[tc.id] = complet ? total : null;
  }
  return { allergenes, couts };
}

// ---------- Plan sous forme de données simples (affichage, impression, enregistrement) ----------
export type Instantane = {
  base?: Base; // absent des plans enregistrés avant le prévisionnel : commandes réelles
  dateISO: string; repas: Repas; totalRepas: number; nbEtablissements: number; brouillons: number; alertes: string[];
  portions: { recette: string; composante: string; convive: string; texture: string; quantite: number }[];
  besoins: LigneBesoin[];
  fournisseurs: { nom: string; total: number; lignes: { produit: string; nbCond: number; conditionnement: string; cout: number }[] }[];
  allotissement: { etablissement: string; tournee: string | null; adresse: string | null; lignes: { plat: string; composante: string; convive: string; texture: string; quantite: number }[] }[];
  etiquettes: { plat: string; etablissement: string; convive: string; texture: string; quantite: number; allergenes: string[]; fabrication: string; dlc: string; lot?: string; regimes?: string[] }[];
  coutAchats: number;
  cuisine?: { nom: string; adresse: string | null; telephone: string | null; agrement: string | null; conservation: string; mention: string | null };
};

export async function instantaneProduction(date: Date, repas: Repas, filtre: Prisma.CommandeWhereInput = {}, cuisineId: number | null = null, base: Base = "reel"): Promise<Instantane> {
  const plan = await calculerProduction(date, repas, filtre, cuisineId, base);
  const recettes = await db.recette.findMany({
    where: { id: { in: plan.commandes.flatMap((c) => c.lignes.map((l) => l.recetteId)) } },
    include: { ingredients: { include: { produit: true } }, liees: { include: { enfant: { include: { ingredients: { include: { produit: true } } } } } } },
  });
  // Identité de la cuisine qui produit (code « cuisine centrale » ouvert, sinon réglages communs) : étiquettes et documents
  const prm = await parametresCuisine(cuisineId);
  const fab = new Date(date.getTime() - 86400000);
  const jour = (n: number) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(new Date(date.getTime() + n * 86400000));
  const fournisseurs = [...plan.parFournisseur].map(([nom, lignes]) => ({
    nom, total: lignes.reduce((s, l) => s + l.cout, 0),
    lignes: lignes.map((l) => ({ produit: l.produit, nbCond: l.nbCond, conditionnement: l.conditionnement, cout: l.cout })),
  }));
  return {
    base,
    dateISO: date.toISOString().slice(0, 10), repas, totalRepas: plan.totalRepas, nbEtablissements: plan.commandes.length,
    brouillons: plan.brouillons, alertes: plan.alertes, portions: plan.portions, besoins: plan.besoins, fournisseurs,
    coutAchats: fournisseurs.reduce((s, f) => s + f.total, 0),
    cuisine: { nom: prm.nomCuisine, adresse: prm.adresse, telephone: prm.telephone, agrement: prm.numeroAgrement, conservation: prm.conservation, mention: prm.mentionEtiquette },
    allotissement: plan.commandes.map((c) => ({
      etablissement: c.etablissement.nom, tournee: c.etablissement.tournee?.nom ?? null, adresse: c.etablissement.adresse,
      lignes: [...c.lignes].sort((a, b) => rang(a.recette.composante) - rang(b.recette.composante) || a.recette.nom.localeCompare(b.recette.nom))
        .map((l) => ({ plat: l.recette.nom, composante: l.recette.composante, convive: l.typeConvive.nom, texture: l.texture, quantite: l.quantite })),
    })),
    etiquettes: plan.commandes.flatMap((c) => c.lignes.map((l) => {
      const r = recettes.find((x) => x.id === l.recetteId)!;
      return {
        plat: r.liees.length ? `${r.nom}, ${r.liees.map((x) => x.enfant.nom.toLowerCase()).join(", ")}` : r.nom, etablissement: c.etablissement.nom, convive: l.typeConvive.nom, texture: l.texture, quantite: l.quantite,
        allergenes: [...new Set([r, ...r.liees.map((x) => x.enfant)].flatMap((x) => x.ingredients.flatMap((i) => i.produit.allergenes)))].sort(), fabrication: jour(-1),
        dlc: jour(Math.min(r.dlcJours, ...r.liees.map((x) => x.enfant.dlcJours)) - 1),
        // Numéro de lot : date de fabrication + recette (traçabilité vers la fiche et le plan enregistré)
        lot: `L${fab.toISOString().slice(2, 10).replace(/-/g, "")}-${String(r.id).padStart(3, "0")}`, regimes: r.regimes,
      };
    })),
  };
}
