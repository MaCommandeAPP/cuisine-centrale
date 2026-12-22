// Dates du prévisionnel (sans accès à la base : testé par tests/previsionnel.test.ts)
import { COMPOSANTES_PARTAGEES } from "./grammage-partage";
import { ajouterJours, jourSemaine, lundiDe, versDate, versISO } from "./dates";

export const estDateISO = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(versDate(s).getTime()) && versISO(versDate(s)) === s;

/** Jours à prévoir : le jour affiché, ou les sept jours de sa semaine. */
export function joursAPrevoir(date: Date, cible: "jour" | "semaine"): Date[] {
  return cible === "jour" ? [date] : Array.from({ length: 7 }, (_, i) => ajouterJours(lundiDe(date), i));
}

/**
 * Jour de référence de chaque jour à prévoir.
 * base « jour » : toujours le même jour ; base « semaine » : le même jour de la semaine choisie (lundi d'après lundi…).
 * Un jour qui ne suit pas sa référence est écarté : on ne prévoit qu'à partir du passé.
 */
export function associerReferences(jours: Date[], base: "jour" | "semaine", reference: Date): { date: Date; reference: Date }[] {
  return jours
    .map((date) => ({ date, reference: base === "jour" ? reference : ajouterJours(lundiDe(reference), jourSemaine(date) - 1) }))
    .filter((c) => c.reference < c.date);
}

/** Base de calcul de la production et des achats : commandes réelles ou prévisionnel. */
export type Base = "reel" | "previ";
export const baseDe = (v: unknown): Base => (v === "previ" ? "previ" : "reel");

type LigneReference = { recetteId: number; typeConviveId: number; texture: string; quantite: number; option: string | null; recette: { composante: string; regimes: string[] } };
type PlatPrevu = { recetteId: number; option: string | null; recette: { composante: string; textures: string[]; regimes: string[] } };
export type LignePrevue = { recetteId: number; typeConviveId: number; texture: string; quantite: number; option: string | null };

const somme = (l: { quantite: number }[]) => l.reduce((s, x) => s + x.quantite, 0);
const vegetarien = (x: { recette: { regimes: string[] } }) => x.recette.regimes.includes("Végétarien");
/** Partage un total entier en n parts égales à une unité près. */
const partager = (total: number, n: number) => Array.from({ length: n }, (_, i) => Math.floor(total / n) + (i < total % n ? 1 : 0));

/**
 * Transforme les repas prévus d'un client en portions des plats du menu du jour prévu.
 * Le menu change d'une semaine à l'autre : ce sont les habitudes du jour de référence qui sont reprises, pas ses plats.
 * - composantes : un convive qui n'a pas pris de fromage alors qu'il y en avait au menu n'en reçoit pas ;
 * - plats au choix : la part végétarienne va aux plats végétariens, le reste à parts égales entre les autres ;
 * - options de régime et textures : mêmes quantités si le menu les propose, sinon le plat standard ;
 * - garnitures servies ensemble : chacune pour tous les convives (le grammage est partagé ensuite).
 * composantesReference : composantes au menu du jour de référence ; repasReference : repas commandés ce jour-là par convive.
 */
export function repartirPrevision(
  prevus: { typeConviveId: number; quantite: number }[], plats: PlatPrevu[],
  reference: LigneReference[], composantesReference: Set<string>, repasReference: Map<number, number>,
): { lignes: LignePrevue[]; texturesRemplacees: number } {
  const lignes = new Map<string, LignePrevue>();
  let texturesRemplacees = 0;
  const ajouter = (p: PlatPrevu, typeConviveId: number, voulue: string, quantite: number) => {
    if (quantite <= 0) return;
    const texture = p.recette.textures.includes(voulue) ? voulue : p.recette.textures[0] ?? "Normale";
    if (texture !== voulue && voulue !== "Normale") texturesRemplacees += quantite;
    const cle = `${p.recetteId}|${typeConviveId}|${texture}`;
    const l = lignes.get(cle);
    if (l) l.quantite += quantite;
    else lignes.set(cle, { recetteId: p.recetteId, typeConviveId, texture, quantite, option: p.option });
  };

  for (const { typeConviveId, quantite: n } of prevus) {
    const nRef = repasReference.get(typeConviveId) ?? 0;
    for (const composante of new Set(plats.map((p) => p.recette.composante))) {
      const duMenu = plats.filter((p) => p.recette.composante === composante);
      const standards = duMenu.filter((p) => !p.option);
      const cibles = standards.length ? standards : duMenu;
      const partagee = COMPOSANTES_PARTAGEES.includes(composante);
      const refs = nRef > 0 ? reference.filter((l) => l.typeConviveId === typeConviveId && l.recette.composante === composante) : [];
      if (!refs.length) {
        // Pas pris alors que c'était proposé : rien ; pas proposé ce jour-là : tous les convives
        if (nRef > 0 && composantesReference.has(composante)) continue;
        const choix = cibles.filter((p) => !vegetarien(p));
        const retenus = partagee || !choix.length ? cibles : choix;
        const parts = partager(n, retenus.length);
        retenus.forEach((p, i) => ajouter(p, typeConviveId, "Normale", partagee ? n : parts[i]));
        continue;
      }
      const repartir = (total: number, vers: PlatPrevu[], texture: string) => {
        const parts = partager(Math.round((total * n) / nRef), vers.length);
        vers.forEach((p, i) => ajouter(p, typeConviveId, texture, parts[i]));
      };
      for (const texture of new Set(refs.map((l) => l.texture))) {
        const reste: LigneReference[] = [];
        const parOption = new Map<string, LigneReference[]>();
        for (const l of refs.filter((x) => x.texture === texture)) {
          if (l.option && duMenu.some((p) => p.option === l.option)) parOption.set(l.option, [...(parOption.get(l.option) ?? []), l]);
          else reste.push(l);
        }
        for (const [option, ls] of parOption) repartir(somme(ls), duMenu.filter((p) => p.option === option), texture);
        if (partagee) {
          const nb = new Set(reste.filter((l) => !l.option).map((l) => l.recetteId)).size || 1;
          for (const p of cibles) repartir(somme(reste) / nb, [p], texture);
        } else {
          for (const v of [true, false]) {
            const choix = cibles.filter((p) => vegetarien(p) === v);
            repartir(somme(reste.filter((l) => vegetarien(l) === v)), choix.length ? choix : cibles, texture);
          }
        }
      }
    }
  }
  return { lignes: [...lignes.values()], texturesRemplacees };
}
