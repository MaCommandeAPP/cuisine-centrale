// Données du formulaire de devis : clients du site avec leurs prix, tarifs généraux, taux de TVA et lignes déjà chiffrées
import { db } from "./db";
import { ligneSaisie } from "./devis";
import { clientsDesEffectifs, referentielsGestion, SERVICES_GESTION } from "./gestion";

export async function donneesFormDevis(site: { id: number; accesCuisineCentrale: boolean; services: string[]; convives: string[] }, etablissementId: number | null = null) {
  const [clients, tarifs, ref, anciennes, fiches] = await Promise.all([
    db.etablissement.findMany({ where: { OR: [{ actif: true, ...clientsDesEffectifs(site) }, ...(etablissementId ? [{ id: etablissementId }] : [])] }, include: { tarifs: true }, orderBy: { nom: "asc" } }),
    db.tarifRepas.findMany({ where: { siteId: site.id } }),
    referentielsGestion(),
    db.ligneDevis.findMany({ where: { devis: { siteId: site.id } }, orderBy: { id: "desc" }, take: 500 }),
    db.recette.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true, composante: true } }),
  ]);
  const vues = new Set<string>();
  return {
    fiches,
    clients: clients.map((c) => ({
      id: c.id, nom: c.nom, type: c.type, mode: c.facturation,
      clientNom: c.factureNom ?? c.nom, clientContact: c.contact ?? "", clientAdresse: c.factureAdresse ?? c.adresse ?? "", clientSiret: c.factureSiret ?? "", clientTva: c.factureTva ?? "",
      tarifs: c.tarifs.map(({ mode, element, convive, prixHT, tauxTva }) => ({ mode, element, convive, prixHT, tauxTva })),
    })),
    services: SERVICES_GESTION.filter((s) => site.services.includes(s)),
    // Colonnes d'effectifs du site, plus les convives déjà tarifés ; à défaut, tous
    convives: ((x) => (x.length ? x : ref.convives))([...new Set([...site.convives, ...tarifs.map((t) => t.convive), ...clients.flatMap((c) => c.tarifs.map((t) => t.convive))])]),
    tarifs: tarifs.map(({ service, convive, prixHT, tauxTva }) => ({ service, convive, prixHT, tauxTva })),
    tva: ref.tva.map((t) => t.taux),
    dejaChiffres: anciennes.filter((l) => l.unite !== "repas" && !vues.has(l.designation) && vues.add(l.designation)).slice(0, 80)
      .map(ligneSaisie),
  };
}
