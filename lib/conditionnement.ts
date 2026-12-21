import { db } from "./db";
import { partsDuGrammage } from "./grammage-partage";
import type { Prisma, Repas } from "@prisma/client";
import { COMPOSANTES } from "./constantes";
import { FORMATS_GN, REGLES_DEFAUT, choisirGn, contenance, type Choix, type Regle } from "./conditionnement-calcul";

const rang = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };

/** Crée les formats GN et les règles de départ à la première ouverture du module. */
export async function initialiserConditionnement() {
  if (await db.gnFormat.count()) return;
  await db.$transaction(async (tx) => {
    for (const [i, f] of FORMATS_GN.entries()) {
      await tx.gnFormat.upsert({ where: { code: f.code }, update: {}, create: { ...f, ordre: i } });
    }
    if (await tx.gnRegle.count()) return;
    const formats = await tx.gnFormat.findMany();
    for (const r of REGLES_DEFAUT) {
      await tx.gnRegle.create({ data: { composante: r.composante, min: r.min, max: r.max, profondeur: r.profondeur, portionsParBac: r.portionsParBac, formatId: formats.find((f) => f.code === r.format)?.id ?? null } });
    }
  });
}

export async function lireFormats() {
  await initialiserConditionnement();
  return db.gnFormat.findMany({ orderBy: { ordre: "asc" } });
}

export async function lireRegles(): Promise<Regle[]> {
  await initialiserConditionnement();
  const r = await db.gnRegle.findMany({ include: { format: true }, orderBy: [{ composante: "asc" }, { min: "asc" }] });
  return r.map((x) => ({
    id: x.id, composante: x.composante, min: x.min, max: x.max, format: x.format?.code ?? null, profondeur: x.profondeur, portionsParBac: x.portionsParBac,
    contenanceL: x.format && x.profondeur ? contenance(x.format.longueur, x.format.largeur, x.profondeur) : null,
  }));
}

export type Lot = {
  etablissementId: number; client: string; tournee: string | null;
  recette: string; composante: string; texture: string; convive: string;
  grammage: number; // grammage d'une portion (fiche recette, ce convive)
  portions: number; poids: number; choix: Choix;
};

/** Pour chaque client, plat, texture et type de convive : grammage d'une portion (fiche recette), portions et bacs GN. */
export async function planConditionnement(date: Date, repas: Repas, filtre: Prisma.CommandeWhereInput = {}) {
  const regles = await lireRegles();
  const commandes = await db.commande.findMany({
    where: { ...filtre, date, repas, statut: { not: "BROUILLON" }, lignes: { some: {} } },
    include: {
      etablissement: { include: { tournee: true } },
      lignes: {
        include: {
          typeConvive: true,
          recette: {
            include: {
              ingredients: { include: { produit: true, grammages: true } },
              liees: { include: { enfant: { include: { ingredients: { include: { produit: true, grammages: true } } } } } },
            },
          },
        },
      },
    },
    orderBy: [{ etablissement: { tournee: { nom: "asc" } } }, { etablissement: { ordreTournee: "asc" } }, { etablissement: { nom: "asc" } }],
  });

  const lots = new Map<string, Omit<Lot, "choix">>();
  const alertes = new Set<string>();
  for (const c of commandes) {
    const parts = partsDuGrammage(c.lignes);
    for (const l of c.lignes) {
      for (const rec of [l.recette, ...l.recette.liees.map((x) => x.enfant)]) {
        // Poids d'une portion : somme des grammages en g ou ml (1 ml compté 1 g) ; les ingrédients à la pièce ne pèsent pas
        let portion = 0;
        for (const ing of rec.ingredients) {
          const g = ing.grammages.find((x) => x.typeConviveId === l.typeConviveId);
          if (!g) continue;
          if (ing.produit.uniteBase === "g" || ing.produit.uniteBase === "ml") portion += g.quantite;
        }
        portion *= parts.get(l.id) ?? 1; // deux garnitures ensemble : chacune une part du grammage
        if (portion === 0) alertes.add(`« ${rec.nom} » (${l.typeConvive.nom}) : aucun grammage en g ou ml, poids inconnu.`);
        const cle = `${c.etablissementId}|${rec.id}|${l.texture}|${l.typeConviveId}`;
        const lot = lots.get(cle) ?? {
          etablissementId: c.etablissementId, client: c.etablissement.nom, tournee: c.etablissement.tournee?.nom ?? null,
          recette: rec.id === l.recetteId ? rec.nom : `${rec.nom} (avec ${l.recette.nom})`, composante: l.recette.composante, texture: l.texture,
          convive: l.typeConvive.nom, grammage: Math.round(portion), portions: 0, poids: 0,
        };
        lot.portions += l.quantite;
        lot.poids += l.quantite * portion * c.etablissement.coefficient;
        lots.set(cle, lot);
      }
    }
  }

  const liste: Lot[] = [...lots.values()].map((x) => ({ ...x, poids: Math.round(x.poids), choix: choisirGn(regles, x.composante, x.grammage, x.portions) }))
    .sort((a, b) => rang(a.composante) - rang(b.composante) || a.recette.localeCompare(b.recette) || a.texture.localeCompare(b.texture) || a.client.localeCompare(b.client) || a.grammage - b.grammage);

  // Totaux par format et profondeur (bacs et couvercles à sortir)
  const totaux = new Map<string, { format: string; profondeur: number | null; bacs: number }>();
  for (const l of liste) {
    if (!l.choix.format) continue;
    const k = `${l.choix.format}|${l.choix.profondeur ?? ""}`;
    const t = totaux.get(k) ?? { format: l.choix.format, profondeur: l.choix.profondeur, bacs: 0 };
    t.bacs += l.choix.bacs;
    totaux.set(k, t);
  }
  const formats = await db.gnFormat.findMany({ orderBy: { ordre: "asc" } });
  const ordre = (code: string) => formats.findIndex((f) => f.code === code);

  // Regroupement par plat (et texture) pour la fiche de conditionnement
  const plats = new Map<string, { recette: string; composante: string; texture: string; lots: Lot[] }>();
  for (const l of liste) {
    const k = `${l.recette}|${l.texture}`;
    const p = plats.get(k) ?? { recette: l.recette, composante: l.composante, texture: l.texture, lots: [] };
    p.lots.push(l);
    plats.set(k, p);
  }

  return {
    nbClients: new Set(commandes.map((c) => c.etablissementId)).size,
    lots: liste,
    plats: [...plats.values()],
    totaux: [...totaux.values()].sort((a, b) => ordre(a.format) - ordre(b.format) || (a.profondeur ?? 0) - (b.profondeur ?? 0)),
    sansRegle: liste.filter((l) => l.choix.hors === "SANS_REGLE").length,
    sansPoids: liste.filter((l) => l.choix.hors === "SANS_POIDS").length,
    alertes: [...alertes],
  };
}
