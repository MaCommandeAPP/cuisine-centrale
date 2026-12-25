import type { SiteGestion } from "@prisma/client";
import { euros, libelleMois, OBJECTIFS_EGALIM, pct } from "@/lib/gestion";
import { analyserSites } from "@/lib/siege";
import { bornesComparaison, ecartAvec, totaliser, totaliserBudget, type Comparaison, type Ecart, type Periode, type Totaux } from "@/lib/siege-calcul";

const e2 = (n: number | null) => (n === null ? "—" : euros(n, 2));
const nomPeriode = (b: { debut: string; fin: string }) => (b.debut === b.fin ? libelleMois(b.fin) : `${libelleMois(b.debut)} à ${libelleMois(b.fin).toLowerCase()}`);

/** Totaux des sites affichés, chacun avec son écart à la période ou au budget choisis. */
export default async function ChiffresCles({ sites, bornes, comparer, periode }: { sites: SiteGestion[]; periode: Periode; bornes: { debut: string; fin: string }; comparer: Comparaison }) {
  const autre = bornesComparaison(bornes, comparer, periode);
  const analyses = (await analyserSites(sites, bornes.debut, bornes.fin)).map((x) => x.a), t = totaliser(analyses);
  const avant = autre ? totaliser((await analyserSites(sites, autre.debut, autre.fin)).map((x) => x.a)) : null;
  const ref: Partial<Totaux> | null = comparer === "budget" ? totaliserBudget(analyses) as Partial<Totaux> : avant && (avant.repas || avant.ca) ? avant : null;
  const contre = comparer === "budget" ? "au budget" : autre ? `à ${nomPeriode(autre).toLowerCase()}` : "";
  const cases: { cle: keyof Totaux; titre: string; valeur: string; detail?: string; mode?: "ecart"; unite?: string; mieux: "hausse" | "baisse" | null }[] = [
    { cle: "resultat", titre: "Résultat", valeur: euros(t.resultat), detail: `${pct(t.ca ? (t.resultat / t.ca) * 100 : null)} du CA`, mode: "ecart", unite: "€", mieux: "hausse" },
    { cle: "ca", titre: "Chiffre d'affaires HT", valeur: euros(t.ca), mieux: "hausse" },
    { cle: "repas", titre: "Repas servis", valeur: t.repas.toLocaleString("fr-FR"), detail: `${t.etp.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ETP`, mieux: "hausse" },
    { cle: "coutRepas", titre: "Coût par repas", valeur: e2(t.coutRepas), mieux: "baisse" },
    { cle: "denrees", titre: "Denrées", valeur: euros(t.denrees), detail: `${e2(t.denreesRepas)} par repas`, mieux: "baisse" },
    { cle: "personnel", titre: "Personnel chargé", valeur: euros(t.personnel), detail: `${pct(t.partPersonnel)} du CA`, mieux: "baisse" },
    { cle: "frais", titre: "Frais généraux", valeur: euros(t.frais), detail: `${e2(t.repas ? t.frais / t.repas : null)} par repas`, mieux: "baisse" },
    { cle: "egalim", titre: "EGalim", valeur: pct(t.egalim), detail: `bio ${pct(t.bio)} · objectifs ${OBJECTIFS_EGALIM.durable} % et ${OBJECTIFS_EGALIM.bio} %`, mode: "ecart", unite: "pts", mieux: "hausse" },
  ];
  const ecrire = (e: Ecart, unite?: string) => { const v = Math.abs(e.valeur); return `${e.valeur > 0 ? "+" : e.valeur < 0 ? "-" : ""}${unite === "€" ? euros(v) : `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ${unite ?? "%"}`}`; };
  return (
    <>
      <p className="muted note-periode">{nomPeriode(bornes)}{contre && (ref ? `, comparé ${contre}` : ". Aucun chiffre sur la période de comparaison.")}{comparer === "budget" && ref && Object.values(ref).some((x) => x === null) ? ". Un poste sans budget sur l'un des sites n'est pas comparé." : ""}</p>
      <div className="gs-kpis kpis-siege">
        {cases.map((c) => {
          const e = ref ? ecartAvec(t[c.cle], ref[c.cle] ?? null, c.mode ?? "pourcent", c.mieux) : null;
          return <div key={c.cle} className="gs-kpi"><span className="gs-kpi-titre">{c.titre}</span><strong className={c.cle === "resultat" && t.resultat < 0 ? "negatif" : undefined}>{c.valeur}</strong>{e && <span className={`ecart ${e.ton}`}>{ecrire(e, c.unite)}</span>}{c.detail && <span className="gs-kpi-detail">{c.detail}</span>}</div>;
        })}
      </div>
    </>
  );
}
