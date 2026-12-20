import Link from "next/link";
import type { SiteGestion } from "@prisma/client";
import { analyseSite, alertes, euros, pct, libelleMois, OBJECTIFS_EGALIM, moisCourant } from "@/lib/gestion";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import Kpi from "@/components/gestion/Kpi";

const e2 = (n: number | null) => (n === null ? "—" : euros(n, 2));

// Analyse consolidée de plusieurs sites (administrateur : tous ; directeur : son secteur)
export default async function VueConsolidee({ sites: tous, mois, cumul, base, lienCodes, code }: { sites: SiteGestion[]; mois: string; cumul: boolean; base: string; lienCodes: string; code?: number }) {
  const debut = cumul ? `${mois.slice(0, 4)}-01` : mois;
  // Vue cumulée de tous les codes, ou code par code
  const choisi = code ? tous.find((s) => s.id === code) : undefined;
  const sites = choisi ? [choisi] : tous;
  const q = (x: Record<string, string | number | undefined>) => "?" + Object.entries({ mois, cumul: cumul ? 1 : undefined, code: choisi?.id, ...x }).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v}`).join("&");
  const lignes = await Promise.all(sites.map(async (s) => { const a = await analyseSite(s.id, debut, mois); return { s, a, al: alertes(a, s) }; }));
  const tot = lignes.reduce((t, { a }) => ({
    repas: t.repas + a.repas, ventes: t.ventes + a.ventesHT, denrees: t.denrees + a.denrees, personnel: t.personnel + a.personnel,
    frais: t.frais + a.fraisHT, achats: t.achats + a.egalim.total, durable: t.durable + a.egalim.durable, bio: t.bio + a.egalim.bio, etp: t.etp + a.etp,
  }), { repas: 0, ventes: 0, denrees: 0, personnel: 0, frais: 0, achats: 0, durable: 0, bio: 0, etp: 0 });
  const cout = tot.denrees + tot.personnel + tot.frais;
  const parRepas = (v: number) => (tot.repas ? v / tot.repas : null);
  const classes = [...lignes].filter((l) => l.a.coutRepas !== null).sort((x, y) => x.a.coutRepas! - y.a.coutRepas!);
  const periode = cumul ? `janvier à ${libelleMois(mois).toLowerCase()}` : libelleMois(mois);
  return (
    <>
        <h2>{choisi ? `${choisi.code} · ${choisi.nom}` : "Analyse consolidée"} · {periode}</h2>
        <p className="sous">{choisi ? "Indicateurs de ce code de gestion seul." : `${tous.length} code(s) de gestion cumulés.`} Cliquez sur un site pour entrer dans sa gestion.</p>
        {tous.length >= 1 && (
          <div className="puces choix-codes" role="tablist" aria-label="Vue cumulée ou code par code">
            <Link className={`bouton ${choisi ? "second" : ""}`} href={`${base}${q({ code: undefined })}`}>Tous mes codes (cumulé)</Link>
            {tous.map((s) => <Link key={s.id} className={`bouton ${choisi?.id === s.id ? "" : "second"}`} href={`${base}${q({ code: s.id })}`} title={s.nom}>{s.code}</Link>)}
          </div>
        )}
        <div className="ligne">
          <SelecteurMois mois={mois} base={base} extra={`${cumul ? "&cumul=1" : ""}${choisi ? `&code=${choisi.id}` : ""}`} />
          <div className="puces"><Link className={`bouton ${cumul ? "second" : ""}`} href={`${base}${q({ cumul: undefined })}`}>Mois</Link><Link className={`bouton ${cumul ? "" : "second"}`} href={`${base}${q({ cumul: 1 })}`}>Cumul depuis janvier</Link></div>
        </div>
        <div className="gs-kpis">
          <Kpi titre="Repas servis" valeur={tot.repas.toLocaleString("fr-FR")} detail={`${tot.etp.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ETP en moyenne`} />
          <Kpi titre="Chiffre d'affaires HT" valeur={euros(tot.ventes)} />
          <Kpi titre="Coût de revient moyen" valeur={e2(parRepas(cout))} detail={choisi ? "par repas" : "par repas, tous sites"} />
          <Kpi titre="Denrées par repas" valeur={e2(parRepas(tot.denrees))} />
          <Kpi titre="Masse salariale chargée" valeur={euros(tot.personnel)} detail={`${pct(tot.ventes ? (tot.personnel / tot.ventes) * 100 : null)} du CA`} />
          <Kpi titre="Frais généraux" valeur={euros(tot.frais)} detail={`${e2(parRepas(tot.frais))} par repas`} />
          <Kpi titre={choisi ? "Résultat" : "Résultat consolidé"} valeur={euros(tot.ventes - cout)} ton={tot.repas ? (tot.ventes - cout < 0 ? "alerte" : "bon") : undefined} />
          <Kpi titre="EGalim consolidé" valeur={pct(tot.achats ? (tot.durable / tot.achats) * 100 : null)} detail={`dont bio ${pct(tot.achats ? (tot.bio / tot.achats) * 100 : null)} · objectifs ${OBJECTIFS_EGALIM.durable} % / ${OBJECTIFS_EGALIM.bio} %`} />
        </div>
        <div className="tableau"><table className="table-gestion table-consolidee">
          <thead><tr><th>Code</th><th>Site</th><th className="n">Repas</th><th className="n">CA HT</th><th className="n">Denrées / repas</th><th className="n">Personnel / repas</th><th className="n">Frais / repas</th><th className="n">Coût / repas</th><th className="n">MS / CA</th><th className="n">Résultat</th><th className="n">EGalim</th><th>Alertes</th></tr></thead>
          <tbody>
            {lignes.map(({ s, a, al }) => (
              <tr key={s.id}>
                <td><code>{s.code}</code></td>
                <td><Link href={`/gestion/${s.id}?mois=${mois}`}><strong>{s.nom}</strong></Link><div className="muted">{s.type}</div></td>
                <td className="n">{a.repas.toLocaleString("fr-FR")}</td><td className="n">{euros(a.ventesHT)}</td>
                <td className={`n${s.coutDenreeCible && a.denreeRepas && a.denreeRepas > s.coutDenreeCible ? " depasse" : ""}`}>{e2(a.denreeRepas)}</td>
                <td className="n">{e2(a.personnelRepas)}</td><td className="n">{e2(a.fraisRepas)}</td><td className="n"><strong>{e2(a.coutRepas)}</strong></td>
                <td className="n">{pct(a.ratioMasseSalariale)}</td>
                <td className={`n${a.resultat < 0 ? " negatif" : ""}`}>{euros(a.resultat)}</td>
                <td className={`n${a.egalim.partDurable !== null && a.egalim.partDurable < OBJECTIFS_EGALIM.durable ? " depasse" : ""}`}>{pct(a.egalim.partDurable)}</td>
                <td>{al.length ? <details className="alertes-site"><summary><span className="badge orange">{al.length}</span></summary><ul>{al.map((x) => <li key={x}>{x}</li>)}</ul></details> : <span className="badge vert">OK</span>}</td>
              </tr>
            ))}
            {!lignes.length && <tr><td colSpan={12} className="muted">Aucun site en gestion. <Link href={lienCodes}>Créer un code de gestion</Link></td></tr>}
          </tbody>
        </table></div>
        {classes.length > 1 && (
          <section className="carte">
            <h3 style={{ marginTop: 0 }}>Classement par coût de revient du repas</h3>
            {classes.map(({ s, a }, i) => (
              <div key={s.id} className="barre-repartition"><span>{i + 1}. {s.nom}</span><div><i style={{ width: `${(a.coutRepas! / classes[classes.length - 1].a.coutRepas!) * 100}%` }} /></div><strong>{e2(a.coutRepas)}</strong></div>
            ))}
          </section>
        )}
        <p className="muted">Période analysée : {periode}. Mois en cours : {libelleMois(moisCourant())}.</p>
    </>
  );
}
