import { db } from "./db";
import { jourSemaine, versISO } from "./dates";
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
    select: { etablissementId: true, date: true, repas: true, lignes: { select: { quantite: true, typeConviveId: true, recette: { select: { composante: true } }, typeConvive: { select: { nom: true } } } } },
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
