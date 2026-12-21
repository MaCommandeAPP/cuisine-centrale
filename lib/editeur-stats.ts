// Chiffres d'une société, lus dans sa base (espace éditeur)
import { clientPour, type Societe } from "./societes";

export type StatsSociete = { comptes: number; codes: number; cuisines: number; clients: number; derniereConnexion: Date | null } | null;

export async function statsSociete(s: Societe): Promise<StatsSociete> {
  try {
    const c = clientPour(s.urlBase);
    const [comptes, codes, cuisines, clients, dernier] = await Promise.all([
      c.utilisateur.count({ where: { actif: true, role: { in: ["ADMIN", "DIRECTEUR", "CUISINE", "GESTION"] } } }),
      c.siteGestion.count({ where: { actif: true } }),
      c.siteGestion.count({ where: { actif: true, accesCuisineCentrale: true } }),
      c.etablissement.count(),
      c.utilisateur.findFirst({ where: { derniereConnexion: { not: null } }, orderBy: { derniereConnexion: "desc" }, select: { derniereConnexion: true } }),
    ]);
    return { comptes, codes, cuisines, clients, derniereConnexion: dernier?.derniereConnexion ?? null };
  } catch {
    return null;
  }
}
