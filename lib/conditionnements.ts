// Conditionnements par modèle (Mes conditionnements, Mes modèles, Attribution condi.) et récapitulatifs de production.
import { db } from "./db";
import { commandesPrevues } from "./previsionnel";
import type { Base } from "./previsionnel-calcul";
import { repasDeCommande } from "./repas";
import { partsDuGrammage } from "./grammage-partage";
import type { Prisma, Repas } from "@prisma/client";
import { COMPOSANTES } from "./constantes";
import { lireRegles, lireFormats } from "./conditionnement";
import { choisirGn, contenance, libelleGn, repartir } from "./conditionnement-calcul";
import { ajouterJours, versISO } from "./dates";

export const ATELIERS = ["Atelier chaud", "Atelier froid", "Pâtisserie", "Légumerie", "Expédition"];
export const GROUPES_CONTENANT = ["GN", "Barquette", "Sachet", "Seau", "Unité"];

/** Atelier d'une fiche : le sien, sinon d'après sa composante. */
export function atelierDe(r: { atelier: string | null; composante: string }) {
  if (r.atelier) return r.atelier;
  if (r.composante === "Entrée") return "Atelier froid";
  if (r.composante === "Dessert" || r.composante === "Goûter") return "Pâtisserie";
  if (r.composante === "Fromage / laitage" || r.composante === "Pain") return "Expédition";
  return "Atelier chaud";
}

const arrondi = (g: number) => Math.round(g / 10) * 10;

/** Contenants et modèles de départ, créés à la première ouverture (modifiables ensuite). */
export async function initialiserContenants() {
  if (await db.contenant.count()) return;
  const formats = (await lireFormats()).filter((f) => f.actif);
  let ordre = 0;
  const crees: { id: number; code: string; profondeur: number }[] = [];
  for (const f of formats) {
    for (const prof of [65, 100].filter((p) => f.profondeurs.includes(p))) {
      // Remplissage maximal : bac rempli à 90 %, 1 ml compté 1 g
      const max = arrondi(contenance(f.longueur, f.largeur, prof) * 900);
      const c = await db.contenant.create({
        data: { groupe: "GN", libelle: `GN ${f.code}${prof === 65 ? "" : ` · ${prof} mm`}`, libelleSite: `GN ${f.code}`, formatId: f.id, profondeur: prof, consigne: true, recyclable: true, lavageClient: true, collectif: true, poidsMax: max, ordre: ordre++ },
      });
      crees.push({ id: c.id, code: f.code, profondeur: prof });
    }
  }
  const barquette = await db.contenant.create({ data: { groupe: "Barquette", libelle: "Barquette individuelle", collectif: false, recyclable: true, ordre: ordre++ } });
  const unite = await db.contenant.create({ data: { groupe: "Unité", libelle: "À l'unité (pot, portion emballée)", collectif: false, ordre: ordre++ } });
  const gn = (codes: string[], prof = 65) => crees.filter((c) => codes.includes(c.code) && c.profondeur === prof).map((c) => c.id);
  const modeles: { nom: string; dossier: string; melange?: boolean; contenants: number[] }[] = [
    { nom: "Entrée collective", dossier: "Entrée", contenants: gn(["1/1", "1/2", "1/3", "1/4"]) },
    { nom: "Plat collectif", dossier: "Plat", contenants: gn(["1/1", "1/2", "1/3", "1/4"], 100) },
    { nom: "Garniture collective", dossier: "Garniture", contenants: gn(["1/1", "1/2", "1/3", "1/4"]) },
    { nom: "Mélange légumes + féculents", dossier: "Garniture", melange: true, contenants: gn(["1/1", "1/2", "1/3"], 100) },
    { nom: "Dessert collectif", dossier: "Dessert", contenants: gn(["1/2", "1/3", "1/4", "1/6"]) },
    { nom: "Dessert individuel", dossier: "Dessert", contenants: [barquette.id] },
    { nom: "Laitage à l'unité", dossier: "Fromage / laitage", contenants: [unite.id] },
    { nom: "Pain à l'unité", dossier: "Pain", contenants: [unite.id] },
  ];
  for (const m of modeles) {
    if (await db.modeleCondi.findUnique({ where: { nom: m.nom } })) continue;
    await db.modeleCondi.create({ data: { nom: m.nom, dossier: m.dossier, melange: m.melange ?? false, contenants: { create: m.contenants.map((contenantId, i) => ({ contenantId, ordre: i })) } } });
  }
}

/** Repas et clients d'une production (pour l'enregistrer). */
export async function comptesProduction(du: Date, au: Date, repas: Repas[], filtre: Prisma.CommandeWhereInput, base: Base) {
  const commandes = base === "previ" ? (await commandesPrevues(du, au, repas, filtre)).commandes : await db.commande.findMany({
    where: { ...filtre, date: { gte: du, lte: au }, repas: { in: repas }, statut: { not: "BROUILLON" }, lignes: { some: {} } },
    include: { lignes: { include: { recette: { select: { composante: true } }, typeConvive: { select: { nom: true } } } } },
  });
  return { totalRepas: commandes.reduce((t, c) => t + [...repasDeCommande(c.lignes).values()].reduce((a, b) => a + b, 0), 0), nbEtablissements: new Set(commandes.map((c) => c.etablissementId)).size };
}

export type LigneCmd = { date: string; repas: Repas; client: string; etablissementId: number; recette: string; recetteId: number; composante: string; convive: string; texture: string; grammage: number; portions: number; poids: number; atelier: string };
export type LigneCondi = { contenant: string; nb: number; poids: number; recettes: { nom: string; poids: number }[] };
export type GroupeCondi = { cle: string; libelle: string; modele: string | null; texture: string; atelier: string; poidsTotal: number; lignes: LigneCondi[]; parClient: { client: string; lignes: LigneCondi[] }[] };
/** Feuille de production gardée dans un plan enregistré. */
export type FeuilleEnregistree = { du: string; au: string; auPoids: boolean; clients: string[]; jours: JourRecap[] };
export type JourRecap = { date: string; groupes: GroupeCondi[]; production: { recette: string; poids: number; atelier: string; produitLe: string }[]; commandes: LigneCmd[] };

const rang = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };

/**
 * Génère les conditionnements : pour chaque jour de consommation, les commandes, les contenants à préparer
 * (par modèle, avec le poids de chaque bac et la part de chaque plat) et la production totale en poids net.
 */
export async function genererConditionnements(du: Date, au: Date, repas: Repas[], filtre: Prisma.CommandeWhereInput = {}, base: Base = "reel"): Promise<JourRecap[]> {
  await initialiserContenants();
  const [regles, parDefaut, commandes] = await Promise.all([
    lireRegles(),
    // Fiche sans modèle attribué : le premier modèle (hors mélange) du dossier de sa composante
    db.modeleCondi.findMany({ where: { actif: true, melange: false }, orderBy: { id: "asc" }, include: { contenants: { include: { contenant: true }, orderBy: { ordre: "asc" } } } }),
    base === "previ" ? commandesPrevues(du, au, repas, filtre).then((r) => r.commandes) : db.commande.findMany({
      where: { ...filtre, date: { gte: du, lte: au }, repas: { in: repas }, statut: { not: "BROUILLON" }, lignes: { some: {} } },
      include: {
        etablissement: true,
        lignes: {
          include: {
            typeConvive: true,
            recette: {
              include: {
                ingredients: { include: { produit: true, grammages: true } },
                modeleCondi: { include: { contenants: { include: { contenant: true }, orderBy: { ordre: "asc" } } } },
                liees: { include: { enfant: { include: { ingredients: { include: { produit: true, grammages: true } }, modeleCondi: { include: { contenants: { include: { contenant: true }, orderBy: { ordre: "asc" } } } } } } } },
              },
            },
          },
        },
      },
      orderBy: [{ date: "asc" }, { etablissement: { nom: "asc" } }],
    }),
  ]);

  type Rec = (typeof commandes)[number]["lignes"][number]["recette"] | (typeof commandes)[number]["lignes"][number]["recette"]["liees"][number]["enfant"];
  // Lots : un client, un repas, un modèle (en mélange : tous ses plats ensemble), une texture
  type Lot = { date: string; client: string; libelle: string; modele: Rec["modeleCondi"]; composante: string; texture: string; atelier: string; recettes: Map<string, { poids: number; portions: number; grammage: number }> };
  const lots = new Map<string, Lot>();
  const cmds: LigneCmd[] = [];
  for (const c of commandes) {
    const date = versISO(c.date);
    const parts = partsDuGrammage(c.lignes);
    for (const l of c.lignes) {
      for (const rec of [l.recette as Rec, ...l.recette.liees.map((x) => x.enfant as Rec)]) {
        let portion = 0;
        for (const ing of rec.ingredients) {
          const g = ing.grammages.find((x) => x.typeConviveId === l.typeConviveId);
          if (g && (ing.produit.uniteBase === "g" || ing.produit.uniteBase === "ml")) portion += g.quantite;
        }
        portion *= parts.get(l.id) ?? 1; // deux garnitures ensemble : chacune une part du grammage
        const poids = l.quantite * portion * c.etablissement.coefficient;
        const composante = rec.id === l.recetteId ? l.recette.composante : rec.composante;
        const atelier = atelierDe({ atelier: rec.atelier, composante });
        cmds.push({ date, repas: c.repas, client: c.etablissement.nom, etablissementId: c.etablissementId, recette: rec.nom, recetteId: rec.id, composante, convive: l.typeConvive.nom, texture: l.texture, grammage: Math.round(portion), portions: l.quantite, poids, atelier });
        const m = rec.modeleCondi ?? parDefaut.find((x) => x.dossier === composante && x.contenants.length) ?? null;
        const cle = `${date}|${c.repas}|${c.etablissementId}|${l.texture}|${m ? (m.melange ? `m${m.id}` : `m${m.id}|r${rec.id}`) : `r${rec.id}`}`;
        const lot = lots.get(cle) ?? { date, client: c.etablissement.nom, libelle: "", modele: m, composante, texture: l.texture, atelier, recettes: new Map() };
        const r = lot.recettes.get(rec.nom) ?? { poids: 0, portions: 0, grammage: 0 };
        r.poids += poids; r.portions += l.quantite; r.grammage = Math.max(r.grammage, portion);
        lot.recettes.set(rec.nom, r);
        lots.set(cle, lot);
      }
    }
  }

  // Contenants de chaque lot, puis regroupement par jour et par plat (ou mélange de plats)
  const jours = new Map<string, Map<string, GroupeCondi>>();
  for (const lot of lots.values()) {
    const noms = [...lot.recettes.keys()].sort();
    const libelle = noms.join(" + ");
    const total = [...lot.recettes.values()].reduce((s, r) => s + r.poids, 0);
    const portions = Math.max(...[...lot.recettes.values()].map((r) => r.portions));
    const grammage = [...lot.recettes.values()].reduce((s, r) => s + r.grammage, 0);
    let bacs: { contenant: string; poids: number; nb: number }[];
    if (total <= 0) {
      bacs = [{ contenant: "Poids inconnu : grammages à saisir dans la fiche", poids: 0, nb: portions }];
    } else if (lot.modele && lot.modele.contenants.length) {
      bacs = repartir(total, portions, grammage, lot.modele.contenants.map((x) => x.contenant)).map((b) => ({ contenant: b.c.libelle, poids: b.poids, nb: b.nb }));
    } else {
      // Sans modèle attribué : règles par grammage (bacs GN de même remplissage)
      const ch = choisirGn(regles, lot.composante, grammage, portions);
      bacs = ch.bacs > 0 ? [{ contenant: libelleGn(ch.format, ch.profondeur), poids: total / ch.bacs, nb: ch.bacs }] : [{ contenant: ch.hors === "INDIVIDUEL" ? "À l'unité" : "Contenant à choisir", poids: grammage, nb: portions }];
    }
    const lignes: LigneCondi[] = bacs.map((b) => ({ contenant: b.contenant, nb: b.nb, poids: b.poids, recettes: noms.map((n) => ({ nom: n, poids: total > 0 ? (b.poids * lot.recettes.get(n)!.poids) / total : 0 })) }));
    const j = jours.get(lot.date) ?? new Map<string, GroupeCondi>();
    const k = `${libelle}|${lot.texture}`;
    const g = j.get(k) ?? { cle: k, libelle, modele: lot.modele?.nom ?? null, texture: lot.texture, atelier: lot.atelier, poidsTotal: 0, lignes: [], parClient: [] };
    g.poidsTotal += total;
    g.parClient.push({ client: lot.client, lignes });
    for (const l of lignes) {
      const ex = g.lignes.find((x) => x.contenant === l.contenant && Math.abs(x.poids - l.poids) < 5);
      if (ex) {
        // Même contenant et même remplissage : on additionne, la part de chaque plat est moyennée
        for (const r of l.recettes) { const er = ex.recettes.find((x) => x.nom === r.nom); if (er) er.poids = (er.poids * ex.nb + r.poids * l.nb) / (ex.nb + l.nb); else ex.recettes.push({ ...r }); }
        ex.nb += l.nb;
      } else g.lignes.push({ ...l, recettes: l.recettes.map((r) => ({ ...r })) });
    }
    j.set(k, g);
    jours.set(lot.date, j);
  }

  const dates = [...new Set([...jours.keys(), ...cmds.map((c) => c.date)])].sort();
  return dates.map((date) => {
    const du = cmds.filter((c) => c.date === date);
    const prod = new Map<string, { recette: string; poids: number; atelier: string; produitLe: string }>();
    for (const c of du) {
      const p = prod.get(c.recette) ?? { recette: c.recette, poids: 0, atelier: c.atelier, produitLe: versISO(ajouterJours(new Date(`${date}T00:00:00Z`), -1)) };
      p.poids += c.poids;
      prod.set(c.recette, p);
    }
    const groupes = [...(jours.get(date)?.values() ?? [])];
    for (const g of groupes) g.lignes.sort((a, b) => b.poids - a.poids || a.contenant.localeCompare(b.contenant));
    return {
      date,
      groupes: groupes.sort((a, b) => a.atelier.localeCompare(b.atelier) || a.libelle.localeCompare(b.libelle)),
      production: [...prod.values()].sort((a, b) => a.atelier.localeCompare(b.atelier) || a.recette.localeCompare(b.recette)),
      commandes: du.sort((a, b) => a.client.localeCompare(b.client) || a.repas.localeCompare(b.repas) || rang(a.composante) - rang(b.composante) || a.recette.localeCompare(b.recette)),
    };
  });
}
