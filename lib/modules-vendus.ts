// Modules vendus à la société (mode plusieurs sociétés) : l'éditeur les coche sur la fiche de la société.
// Installation classique, ou société sans liste : tous les modules.
import { redirect } from "next/navigation";
import { multiSocietes } from "./hote";
import { societeCourante } from "./societes";
import { DROITS_GESTION } from "./droits";
import { MODULE_CUISINE, MODULES_GESTION } from "./modules";

/** Tous les modules, dans l'ordre d'affichage (cuisine centrale puis modules des codes de gestion). */
export const MODULES_VENDABLES: { cle: string; libelle: string; detail: string }[] = [MODULE_CUISINE, ...MODULES_GESTION];

/** null : tout est ouvert. Sinon la liste des clés vendues. */
export async function modulesVendus(): Promise<string[] | null> {
  if (!multiSocietes()) return null;
  const s = await societeCourante();
  return s?.modules ?? null;
}

/** « stocks » et « prix_clients » se vendent avec leur module (achats, facturation). */
export const estVendu = (vendus: string[] | null | undefined, cle: string) => !vendus || vendus.includes(DROITS_GESTION.find((d) => d.cle === cle)?.module ?? cle);

/** Module dont dépend un droit de l'équipe (production, livraisons, clients : la cuisine centrale). */
export function moduleDuDroit(droit: string): string | null {
  if (["production", "livraisons", "clients"].includes(droit)) return "cuisine";
  if (droit === "haccp" || droit === "haccp_site") return "haccp";
  if (["allotissement", "referentiels", "fournisseurs", "menus"].includes(droit)) return droit;
  return null; // admin, direction : toujours ouverts
}
export const droitVendu = (vendus: string[] | null | undefined, droit: string) => {
  const m = moduleDuDroit(droit);
  // Fiches et commandes fournisseurs font aussi partie de la cuisine centrale
  if (m === "referentiels" || m === "fournisseurs") return estVendu(vendus, m) || estVendu(vendus, "cuisine");
  return !m || estVendu(vendus, m);
};

/** Bloque une page d'un module non vendu à la société. */
export async function exigerModuleVendu(cle: string) {
  if (!estVendu(await modulesVendus(), cle)) redirect(`/module-indisponible?module=${encodeURIComponent(cle)}`);
}

/** Module concerné par une page de l'espace d'un code de gestion (/gestion/<id>/<page>). */
export function moduleDePageGestion(page: string | undefined): string | null {
  const m: Record<string, string> = { menus: "menus", effectifs: "effectifs", achats: "achats", stocks: "achats", frais: "frais", personnel: "personnel", ventes: "ventes", factures: "factures", devis: "devis", clients: "factures", budget: "pilotage", rapport: "pilotage" };
  return page ? m[page] ?? null : null;
}
