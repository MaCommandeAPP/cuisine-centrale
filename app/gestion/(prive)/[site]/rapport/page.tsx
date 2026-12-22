import { exigerSiteGestion, analyseSite, moisValide, moisCourant, euros, pct, libelleMois, OBJECTIFS_EGALIM } from "@/lib/gestion";
import { lireParametres } from "@/lib/parametres";
import BoutonImprimer from "@/components/BoutonImprimer";

export const dynamic = "force-dynamic";
const e2 = (n: number | null) => (n === null ? "—" : euros(n, 2));

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ debut?: string; fin?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "pilotage");
  const sp = await searchParams;
  const fin = moisValide(sp.fin);
  let debut = moisValide(sp.debut ?? `${moisCourant().slice(0, 4)}-01`);
  if (debut > fin) debut = fin;
  const [a, prm] = await Promise.all([analyseSite(site.id, debut, fin), lireParametres()]);
  const lignes = [
    ["Denrées consommées", a.denrees], ["Salaires bruts", a.masseBrute], ["Charges patronales", a.chargesPatronales], ...(a.interim ? [["Intérim", a.interim] as const] : []), ...(a.autresPersonnel ? [["Médecine du travail, formation, primes à verser", a.autresPersonnel] as const] : []), ["Frais (provisions comprises)", a.fraisHT],
  ] as const;
  return (
    <div className="rapport">
      <div className="no-print ligne">
        <form className="ligne" style={{ margin: 0 }}>
          <label className="champ">Du<input type="month" name="debut" defaultValue={debut} /></label>
          <label className="champ">Au<input type="month" name="fin" defaultValue={fin} /></label>
          <button className="second">Afficher</button>
        </form>
        <span style={{ flex: 1 }} />
        <BoutonImprimer libelle="Imprimer / PDF" principal />
      </div>
      <header className="rapport-tete">
        <div><div className="muted">{prm.nomCuisine} · espace gestion</div><h1>Rapport de gestion</h1><div>{site.nom} ({site.code}) · {site.type}</div></div>
        <div className="rapport-periode">{debut === fin ? libelleMois(debut) : `${libelleMois(debut)} → ${libelleMois(fin)}`}</div>
      </header>

      <section>
        <h2>Activité</h2>
        <div className="rapport-chiffres">
          <div><span>Repas servis</span><strong>{a.repas.toLocaleString("fr-FR")}</strong></div>
          <div><span>Jours de service</span><strong>{a.jours}</strong></div>
          <div><span>Moyenne par jour</span><strong>{a.moyenneJour !== null ? Math.round(a.moyenneJour).toLocaleString("fr-FR") : "—"}</strong></div>
          <div><span>Repas par ETP et par mois</span><strong>{a.repasParEtp !== null ? Math.round(a.repasParEtp).toLocaleString("fr-FR") : "—"}</strong></div>
        </div>
        <table className="table-gestion"><thead><tr><th>Catégorie de convives</th><th className="n">Repas</th><th className="n">Part</th></tr></thead>
          <tbody>{[...a.parCategorie.entries()].map(([c, n]) => <tr key={c}><td>{c}</td><td className="n">{n.toLocaleString("fr-FR")}</td><td className="n">{pct(a.repas ? (n / a.repas) * 100 : null)}</td></tr>)}</tbody></table>
      </section>

      <section>
        <h2>Compte de résultat simplifié (HT)</h2>
        <table className="table-gestion">
          <thead><tr><th></th><th className="n">Montant</th><th className="n">Par repas</th><th className="n">% du CA</th></tr></thead>
          <tbody>
            {a.facturesHT !== 0 && <tr><td className="muted">dont factures exceptionnelles et MAD</td><td className="n">{euros(a.facturesHT)}</td><td></td><td></td></tr>}
            <tr className="fort"><td>Chiffre d&apos;affaires</td><td className="n">{euros(a.ventesHT)}</td><td className="n">{e2(a.prixMoyen)}</td><td className="n">100 %</td></tr>
            {lignes.map(([l, v]) => <tr key={l}><td>{l}</td><td className="n">− {euros(v)}</td><td className="n">{a.repas ? euros(v / a.repas, 2) : "—"}</td><td className="n">{pct(a.ventesHT ? (v / a.ventesHT) * 100 : null)}</td></tr>)}
          </tbody>
          <tfoot>
            <tr><td>Coût de revient complet</td><td className="n">{euros(a.coutTotal)}</td><td className="n">{e2(a.coutRepas)}</td><td className="n">{pct(a.ventesHT ? (a.coutTotal / a.ventesHT) * 100 : null)}</td></tr>
            <tr className={a.resultat < 0 ? "negatif" : ""}><td>Résultat</td><td className="n">{euros(a.resultat)}</td><td className="n">{e2(a.margeRepas)}</td><td className="n">{pct(a.ventesHT ? (a.resultat / a.ventesHT) * 100 : null)}</td></tr>
          </tfoot>
        </table>
        <p className="muted">Seuil de rentabilité sur la période : {a.seuil !== null ? `${a.seuil.toLocaleString("fr-FR")} repas` : "non calculable"}. Denrées : {a.stockComplet ? "consommation réelle (achats corrigés de la variation de stock)" : "achats de la période (inventaires de début et de fin incomplets)"}.</p>
      </section>

      <section>
        <h2>Frais généraux par catégorie</h2>
        <table className="table-gestion"><tbody>{[...a.fraisParCategorie.entries()].sort((x, y) => y[1] - x[1]).map(([c, v]) => <tr key={c}><td>{c}</td><td className="n">{euros(v)}</td><td className="n">{pct(a.fraisHT ? (v / a.fraisHT) * 100 : null)}</td></tr>)}</tbody></table>
      </section>

      <section>
        <h2>TVA (indicatif)</h2>
        <table className="table-gestion"><tbody>
          <tr><td>TVA collectée sur les ventes</td><td className="n">{euros(a.tvaCollectee, 2)}</td></tr>
          <tr><td>TVA déductible sur les achats et frais</td><td className="n">{euros(a.tvaDeductible, 2)}</td></tr>
          <tr className="fort"><td>{a.tvaAReverser >= 0 ? "TVA à reverser" : "Crédit de TVA"}</td><td className="n">{euros(Math.abs(a.tvaAReverser), 2)}</td></tr>
        </tbody></table>
      </section>

      <section>
        <h2>Bilan EGalim (pour la télédéclaration « ma cantine »)</h2>
        <table className="table-gestion">
          <thead><tr><th></th><th className="n">Montant HT</th><th className="n">Part des achats</th><th className="n">Objectif</th></tr></thead>
          <tbody>
            <tr><td>Total des achats alimentaires</td><td className="n">{euros(a.egalim.total, 2)}</td><td className="n">100 %</td><td></td></tr>
            <tr><td>Produits bio</td><td className="n">{euros(a.egalim.bio, 2)}</td><td className="n">{pct(a.egalim.partBio)}</td><td className="n">{OBJECTIFS_EGALIM.bio} %</td></tr>
            <tr><td>Produits durables et de qualité (bio inclus)</td><td className="n">{euros(a.egalim.durable, 2)}</td><td className="n">{pct(a.egalim.partDurable)}</td><td className="n">{OBJECTIFS_EGALIM.durable} %</td></tr>
            <tr><td>Viandes et poissons durables</td><td className="n"></td><td className="n">{pct(a.egalim.partViandesPoissons)}</td><td className="n">{OBJECTIFS_EGALIM.viandesPoissons} %</td></tr>
          </tbody>
        </table>
      </section>
    </div>
  );
}
