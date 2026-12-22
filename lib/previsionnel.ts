import { db } from "./db";
import { carteParDefaut } from "./menus";
import { ajouterJours, dateDansPhrase, jourSemaine, versISO } from "./dates";
import { repartirPrevision } from "./previsionnel-calcul";
import { repasDeCommande } from "./repas";
import type { Prisma, Repas } from "@prisma/client";

/**
 * Enregistre le prévisionnel des clients servis, d'après leurs commandes réelles du jour de référence (hors brouillons).
 * filtre : clients visibles par la personne ; selection : clients et repas cochés (null : tous).
 * Un client sans commande à la date de référence garde son prévisionnel actuel.
 */
export async function enregistrerPrevisions(
  filtre: Prisma.EtablissementWhereInput,
  couples: { date: Date; reference: Date }[],
  selection: { etablissementId: number; repas: Repas }[] | null,
) {
  const services = await db.serviceEtablissement.findMany({
    where: { jour: { in: couples.map((c) => jourSemaine(c.date)) }, etablissement: { AND: [filtre, { actif: true }] }, ...(selection ? { OR: selection } : {}) },
    select: { etablissementId: true, jour: true, repas: true },
  });
  const commandes = await db.commande.findMany({
    where: { date: { in: couples.map((c) => c.reference) }, etablissementId: { in: [...new Set(services.map((s) => s.etablissementId))] }, statut: { not: "BROUILLON" } },
    select: { etablissementId: true, date: true, repas: true, lignes: { select: { recetteId: true, texture: true, option: true, quantite: true, typeConviveId: true, recette: { select: { composante: true } }, typeConvive: { select: { nom: true } } } } },
  });
  const cle = (etab: number, date: Date, repas: Repas) => `${etab}|${versISO(date)}|${repas}`;
  const parCle = new Map(commandes.map((c) => [cle(c.etablissementId, c.date, c.repas), c]));

  const previsions: { etablissementId: number; date: Date; repas: Repas; reference: Date; lignes: { typeConviveId: number; quantite: number }[] }[] = [];
  let sansReference = 0;
  for (const { date, reference } of couples) {
    for (const s of services.filter((x) => x.jour === jourSemaine(date))) {
      const c = parCle.get(cle(s.etablissementId, reference, s.repas));
      if (!c?.lignes.length) { sansReference++; continue; }
      const idConvive = new Map(c.lignes.map((l) => [l.typeConvive.nom, l.typeConviveId]));
      const lignes = [...repasDeCommande(c.lignes)].map(([nom, quantite]) => ({ typeConviveId: idConvive.get(nom)!, quantite }));
      previsions.push({ etablissementId: s.etablissementId, date, repas: s.repas, reference, lignes });
    }
  }

  if (previsions.length) {
    await db.$transaction(async (tx) => {
      await tx.prevision.deleteMany({ where: { OR: previsions.map(({ etablissementId, date, repas }) => ({ etablissementId, date, repas })) } });
      const crees = await tx.prevision.createManyAndReturn({ data: previsions.map(({ lignes: _, ...p }) => p), skipDuplicates: true });
      const ids = new Map(crees.map((p) => [cle(p.etablissementId, p.date, p.repas), p.id]));
      await tx.lignePrevision.createMany({ data: previsions.flatMap((p) => {
        const previsionId = ids.get(cle(p.etablissementId, p.date, p.repas));
        return previsionId ? p.lignes.map((l) => ({ ...l, previsionId })) : [];
      }) });
    }, { timeout: 30000 });
  }
  return { crees: previsions.length, sansReference, repas: previsions.reduce((t, p) => t + p.lignes.reduce((s, l) => s + l.quantite, 0), 0) };
}

// Fiche complète, telle que la lisent la production, les besoins et les conditionnements
const FICHE = {
  ingredients: { include: { produit: { include: { fournisseur: true } }, grammages: true } },
  modeleCondi: { include: { contenants: { include: { contenant: true }, orderBy: { ordre: "asc" } } } },
} satisfies Prisma.RecetteInclude;

/**
 * Prévisionnel sous la même forme que des commandes : mêmes calculs de production, d'achats et de conditionnement.
 * filtre : celui des commandes (client, cuisine qui livre), valable aussi pour les prévisions.
 */
export async function commandesPrevues(du: Date, au: Date, repas: Repas[], filtre: Prisma.CommandeWhereInput = {}) {
  const f = filtre as Prisma.PrevisionWhereInput;
  const previsions = await db.prevision.findMany({
    where: { AND: [f, { date: { gte: du, lte: au }, repas: { in: repas }, etablissement: { actif: true } }] },
    include: { lignes: true, etablissement: { include: { tournee: true } } },
    orderBy: [{ date: "asc" }, { etablissement: { tournee: { nom: "asc" } } }, { etablissement: { ordreTournee: "asc" } }, { etablissement: { nom: "asc" } }],
  });
  const parDefaut = (await carteParDefaut()).id;
  const references = await db.commande.findMany({
    where: { etablissementId: { in: [...new Set(previsions.map((p) => p.etablissementId))] }, date: { in: previsions.map((p) => p.reference) }, repas: { in: repas }, statut: { not: "BROUILLON" } },
    include: { lignes: { include: { typeConvive: true, recette: { select: { composante: true, regimes: true } } } } },
  });
  const menus = await db.menu.findMany({
    where: { carteId: { in: [...new Set(previsions.map((p) => p.etablissement.carteId ?? parDefaut))] }, date: { in: previsions.flatMap((p) => [p.date, p.reference]) }, repas: { in: repas } },
    include: { carte: { select: { nom: true } }, plats: { orderBy: { ordre: "asc" }, include: { recette: { select: { composante: true, textures: true, regimes: true } } } } },
  });
  const cle = (id: number, date: Date, r: Repas) => `${id}|${versISO(date)}|${r}`;
  const refParCle = new Map(references.map((c) => [cle(c.etablissementId, c.date, c.repas), c]));
  const menuParCle = new Map(menus.map((m) => [cle(m.carteId, m.date, m.repas), m]));

  const sansMenu = new Map<string, number>();
  let texturesRemplacees = 0;
  const reparties = previsions.flatMap((p) => {
    const carteId = p.etablissement.carteId ?? parDefaut;
    const plats = menuParCle.get(cle(carteId, p.date, p.repas))?.plats ?? [];
    if (!plats.length) {
      const k = `${dateDansPhrase(p.date)} (${p.repas === "MIDI" ? "midi" : "soir"})`;
      sansMenu.set(k, (sansMenu.get(k) ?? 0) + 1);
      return [];
    }
    const ref = refParCle.get(cle(p.etablissementId, p.reference, p.repas));
    const repasNom = ref ? repasDeCommande(ref.lignes) : new Map<string, number>();
    const repasRef = new Map((ref?.lignes ?? []).map((l) => [l.typeConviveId, repasNom.get(l.typeConvive.nom) ?? 0]));
    const compoRef = new Set(menuParCle.get(cle(carteId, p.reference, p.repas))?.plats.map((x) => x.recette.composante) ?? []);
    const r = repartirPrevision(p.lignes, plats, ref?.lignes ?? [], compoRef, repasRef);
    texturesRemplacees += r.texturesRemplacees;
    return [{ p, lignes: r.lignes }];
  });

  const [recettes, convives] = await Promise.all([
    db.recette.findMany({ where: { id: { in: [...new Set(reparties.flatMap((x) => x.lignes.map((l) => l.recetteId)))] } }, include: { ...FICHE, liees: { include: { enfant: { include: FICHE } } } } }),
    db.typeConvive.findMany(),
  ]);
  const recette = new Map(recettes.map((r) => [r.id, r]));
  const convive = new Map(convives.map((c) => [c.id, c]));
  let id = 0;
  const commandes = reparties.map(({ p, lignes }) => ({
    etablissementId: p.etablissementId, etablissement: p.etablissement, date: p.date, repas: p.repas,
    lignes: lignes.map((l) => ({ ...l, id: ++id, recette: recette.get(l.recetteId)!, typeConvive: convive.get(l.typeConviveId)! })),
  })).filter((c) => c.lignes.length);

  // Services attendus sans prévisionnel : ils manqueraient sans bruit dans la production et les achats
  const services = await db.serviceEtablissement.findMany({
    where: { repas: { in: repas }, etablissement: { AND: [(filtre.etablissement as Prisma.EtablissementWhereInput | undefined) ?? {}, { actif: true }] } },
    select: { etablissementId: true, jour: true, repas: true },
  });
  const prevus = new Set(previsions.map((p) => cle(p.etablissementId, p.date, p.repas)));
  let sansPrevision = 0;
  // Avec une sélection de clients (filtre composé), le contrôle n'a pas de sens
  if (!filtre.AND) for (let d = du; d <= au; d = ajouterJours(d, 1)) sansPrevision += services.filter((s) => s.jour === jourSemaine(d) && !prevus.has(cle(s.etablissementId, d, s.repas))).length;

  const alertes = [...sansMenu].map(([quand, n]) => `Aucun menu le ${quand} : le prévisionnel de ${n} client(s) n'est pas compté.`);
  if (sansPrevision) alertes.push(`${sansPrevision} service(s) sans prévisionnel sur cette période ne sont pas comptés. Générez-le dans Commandes reçues.`);
  if (texturesRemplacees) alertes.push(`${texturesRemplacees} portion(s) hachées ou mixées comptées dans une autre texture : la fiche du plat ne propose pas la texture demandée.`);
  return { commandes, alertes };
}
