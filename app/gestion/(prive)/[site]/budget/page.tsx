import { db } from "@/lib/db";
import { exigerSiteGestion, analyseSite, euros, pct, POSTES_BUDGET, moisCourant } from "@/lib/gestion";
import { enregistrerBudget } from "@/lib/actions-gestion";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ annee?: string; ok?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "pilotage");
  const sp = await searchParams;
  const annee = Number(sp.annee) || Number(moisCourant().slice(0, 4));
  const finReal = `${annee}` === moisCourant().slice(0, 4) ? moisCourant() : `${annee}-12`;
  const [budgets, a] = await Promise.all([db.budget.findMany({ where: { siteId: site.id, annee } }), analyseSite(site.id, `${annee}-01`, finReal)]);
  const realise: Record<string, number> = { VENTES: a.ventesHT, DENREES: a.denrees, PERSONNEL: a.personnel, FRAIS: a.fraisHT };
  const nbMois = a.mois.length;
  const b = `/gestion/${site.id}/budget`;
  return (
    <>
      <h2>Budget {annee}</h2>
      <p className="sous">Budget annuel par poste, comparé au réalisé de janvier à {nbMois === 12 ? "décembre" : "ce mois-ci"} (budget proratisé sur {nbMois} mois).</p>
      <div className="ligne"><Link className="bouton second" href={`${b}?annee=${annee - 1}`}>← {annee - 1}</Link><Link className="bouton second" href={`${b}?annee=${annee + 1}`}>{annee + 1} →</Link></div>
      {sp.ok && <div className="ok">Budget enregistré.</div>}
      <form action={enregistrerBudget} className="carte">
        <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="annee" value={annee} />
        <table className="table-gestion">
          <thead><tr><th>Poste</th><th className="n">Budget annuel (€ HT)</th><th className="n">Budget sur {nbMois} mois</th><th className="n">Réalisé</th><th className="n">Écart</th><th className="n">Consommé</th></tr></thead>
          <tbody>{POSTES_BUDGET.map((p) => {
            const bud = budgets.find((x) => x.poste === p.code)?.montant;
            const prorata = bud !== undefined ? (bud * nbMois) / 12 : null;
            const r = realise[p.code];
            const ecart = prorata !== null ? r - prorata : null;
            const mauvais = ecart !== null && (p.code === "VENTES" ? ecart < 0 : ecart > 0);
            return (
              <tr key={p.code}><td>{p.libelle}</td>
                <td className="n"><input name={p.code} inputMode="decimal" defaultValue={bud !== undefined ? String(bud).replace(".", ",") : ""} className="moyen" /></td>
                <td className="n">{prorata !== null ? euros(prorata) : "—"}</td><td className="n">{euros(r)}</td>
                <td className={`n${mauvais ? " depasse" : ""}`}>{ecart !== null ? `${ecart > 0 ? "+" : ""}${euros(ecart)}` : "—"}</td>
                <td className="n">{bud ? pct((r / bud) * 100) : "—"}</td></tr>
            );
          })}</tbody>
        </table>
        <button>Enregistrer le budget</button>
      </form>
    </>
  );
}
