// Cessions : ce qui peut passer d'un site à un autre, et le module qui donne le droit de s'en occuper.
import { redirect } from "next/navigation";
import { moduleDuGroupe, rubriquesFrais } from "./compte";
import { GROUPES_RUBRIQUES, RUBRIQUE_PERSONNEL_CEDE } from "./compte-calcul";
import { exigerSiteGestion, referentielsGestion } from "./gestion";
import { estVendu } from "./modules-vendus";

export const LIBELLE_CESSION: Record<string, string> = { PROPOSEE: "En attente", ACCEPTEE: "Acceptée", REFUSEE: "Refusée" };
export const COULEUR_CESSION: Record<string, string> = { PROPOSEE: "orange", ACCEPTEE: "vert", REFUSEE: "rouge" };

const MODULES = ["achats", "personnel", "frais"];

/** Les cessions s'ouvrent avec un module de charges ; chaque cession demande celui de sa rubrique. */
export async function exigerCession(siteId: number, modifier = false) {
  const r = await exigerSiteGestion(siteId, undefined, modifier);
  const ouvert = (m: string) => r.site.modules.includes(m) && estVendu(r.u.vendus, m);
  if (!MODULES.some(ouvert)) redirect(`/gestion/${siteId}?module=ferme`);
  return { ...r, ouvert };
}

export async function moduleCession(c: { nature: string; categorie: string }) {
  return c.nature === "DENREES" ? "achats" : moduleDuGroupe((await rubriquesFrais()).groupeDe(c.categorie));
}

export type PosteCession = { valeur: string; nature: "DENREES" | "FRAIS"; categorie: string; groupe: string; module: string };

/** Familles de denrées, personnel, puis rubriques de frais. */
export async function postesCession(): Promise<PosteCession[]> {
  const [{ familles }, { rubriques }] = await Promise.all([referentielsGestion(), rubriquesFrais()]);
  const poste = (nature: "DENREES" | "FRAIS", categorie: string, groupe: string, module: string) => ({ valeur: `${nature}|${categorie}`, nature, categorie, groupe, module });
  return [
    ...familles.map((x) => poste("DENREES", x, "Denrées", "achats")),
    poste("FRAIS", RUBRIQUE_PERSONNEL_CEDE, "Personnel", "personnel"),
    ...GROUPES_RUBRIQUES.filter((g) => g.code !== "PERSONNEL").flatMap((g) => rubriques.filter((r) => r.groupe === g.code).map((r) => poste("FRAIS", r.libelle, g.libelle, "frais"))),
  ];
}
