import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { deconnexion } from "@/lib/actions-auth";
import { analyseSite, alertes, moisValide, euros, pct, libelleMois, OBJECTIFS_EGALIM, moisCourant } from "@/lib/gestion";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import Kpi from "@/components/gestion/Kpi";

export const dynamic = "force-dynamic";
const e2 = (n: number | null) => (n === null ? "—" : euros(n, 2));

// Vue consolidée de l'administrateur : tous les codes de gestion côte à côte
export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; cumul?: string }> }) {
  const u = await exigerRole("ADMIN", "GESTION");
  if (u.role === "GESTION") {
    const s = await db.siteGestion.findUnique({ where: { utilisateurId: u.id } });
    redirect(s ? `/gestion/${s.id}` : "/gestion/connexion");
  }
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const cumul = sp.cumul === "1";
  const debut = cumul ? `${mois.slice(0, 4)}-01` : mois;
  const sites = await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" } });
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
    <div className="gs-consolide">
      <header className="gs-barre">
        <div className="marque"><div className="logo gs-logo">€</div><div><strong>Espace gestion</strong><span>Vue consolidée · administrateur</span></div></div>
        <div className="ligne" style={{ margin: 0 }}>
          <Link href="/admin/gestion">Codes de gestion</Link>
          <Link href="/admin/gestion/parametres">Taux de charges et TVA</Link>
          <Link href="/">Application cuisine</Link>
          <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
        </div>
      </header>
      <main className="gs-contenu">
        <h2>Analyse consolidée · {periode}</h2>
        <p className="sous">{sites.length} site(s) en gestion actifs. Cliquez sur un site pour entrer dans sa gestion.</p>
        <div className="ligne">
          <SelecteurMois mois={mois} base="/gestion" extra={cumul ? "&cumul=1" : ""} />
          <div className="puces"><Link className={`bouton ${cumul ? "second" : ""}`} href={`/gestion?mois=${mois}`}>Mois</Link><Link className={`bouton ${cumul ? "" : "second"}`} href={`/gestion?mois=${mois}&cumul=1`}>Cumul depuis janvier</Link></div>
        </div>
        <div className="gs-kpis">
          <Kpi titre="Repas servis" valeur={tot.repas.toLocaleString("fr-FR")} detail={`${tot.etp.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ETP en moyenne`} />
          <Kpi titre="Chiffre d'affaires HT" valeur={euros(tot.ventes)} />
          <Kpi titre="Coût de revient moyen" valeur={e2(parRepas(cout))} detail="par repas, tous sites" />
          <Kpi titre="Denrées par repas" valeur={e2(parRepas(tot.denrees))} />
          <Kpi titre="Masse salariale chargée" valeur={euros(tot.personnel)} detail={`${pct(tot.ventes ? (tot.personnel / tot.ventes) * 100 : null)} du CA`} />
          <Kpi titre="Frais généraux" valeur={euros(tot.frais)} detail={`${e2(parRepas(tot.frais))} par repas`} />
          <Kpi titre="Résultat consolidé" valeur={euros(tot.ventes - cout)} ton={tot.repas ? (tot.ventes - cout < 0 ? "alerte" : "bon") : undefined} />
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
            {!lignes.length && <tr><td colSpan={12} className="muted">Aucun site en gestion. <Link href="/admin/gestion">Créer un code de gestion</Link></td></tr>}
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
      </main>
    </div>
  );
}
