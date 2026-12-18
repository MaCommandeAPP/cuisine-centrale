import { db } from "./db";
import { exigerAccesEtablissement, sitesAccessibles } from "./auth";
import { lireParametres } from "./parametres";

// Données communes aux pages d'un site client (en-tête, choix du site)
export async function contexteClient(etabId: number) {
  const u = await exigerAccesEtablissement(etabId);
  const [etab, sites, p] = await Promise.all([
    db.etablissement.findUniqueOrThrow({ where: { id: etabId }, include: { services: true } }),
    sitesAccessibles(u), lireParametres(),
  ]);
  return { u, etab, sites, cuisine: p.nomCuisine, parametres: p };
}
