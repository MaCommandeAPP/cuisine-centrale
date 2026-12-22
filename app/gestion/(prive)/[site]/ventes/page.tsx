import { db } from "@/lib/db";
import { exigerSiteGestion, referentielsGestion, moisValide, debutMois, moisSuivant, euros } from "@/lib/gestion";
import { ajouterVente, supprimerVente } from "@/lib/actions-gestion";
import { aujourdhuiISO } from "@/lib/dates";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import Verrou from "@/components/gestion/Verrou";

export const dynamic = "force-dynamic";
const fmt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; ok?: string; erreur?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "ventes");
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const [{ ventes: categories, tva }, ventes] = await Promise.all([
    referentielsGestion(),
    db.vente.findMany({ where: { siteId: site.id, date: { gte: debutMois(mois), lt: debutMois(moisSuivant(mois)) } }, orderBy: [{ date: "desc" }, { id: "desc" }] }),
  ]);
  const ht = ventes.reduce((t, v) => t + v.montantHT, 0);
  const tv = ventes.reduce((t, v) => t + v.montantHT * v.tauxTva / 100, 0);
  const tvaDefaut = site.type === "Restaurant scolaire" ? 5.5 : 10;
  return (
    <>
      <h2>Ventes et recettes</h2>
      <p className="sous">Repas vendus (nombre × prix unitaire TTC) ou montant global (subventions, participations). Le HT et la TVA collectée sont calculés.</p>
      <SelecteurMois mois={mois} base={`/gestion/${site.id}/ventes`} />
      <Verrou siteId={site.id} mois={mois} compte={site.modules.includes("frais") || site.modules.includes("pilotage")}>
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={ajouterVente} className="carte">
        <input type="hidden" name="siteId" value={site.id} />
        <div className="ligne">
          <label className="champ">Date<input type="date" name="date" defaultValue={aujourdhuiISO().startsWith(mois) ? aujourdhuiISO() : `${mois}-01`} required /></label>
          <label className="champ">Catégorie<select name="categorie">{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="champ large">Libellé<input name="libelle" placeholder="Facturation du mois, subvention CAF…" /></label>
        </div>
        <div className="ligne">
          <label className="champ">Nombre de repas<input name="nbRepas" type="number" min="0" className="moyen" /></label>
          <label className="champ">Prix unitaire TTC<input name="prixTTC" inputMode="decimal" className="moyen" /></label>
          <span className="muted">ou</span>
          <label className="champ">Montant total TTC<input name="montantTTC" inputMode="decimal" className="moyen" /></label>
          <label className="champ">TVA<select name="tauxTva" defaultValue={String(tvaDefaut)}>{tva.map((t) => <option key={t.id} value={t.taux}>{t.taux.toLocaleString("fr-FR")} %</option>)}</select></label>
          <button>Ajouter</button>
        </div>
      </form>
      <div className="tableau"><table className="table-gestion">
        <thead><tr><th>Date</th><th>Catégorie</th><th>Libellé</th><th className="n">Repas</th><th className="n">HT</th><th className="n">TVA</th><th className="n">TTC</th><th></th></tr></thead>
        <tbody>
          {ventes.map((v) => (
            <tr key={v.id}><td>{fmt.format(v.date)}</td><td>{v.categorie}</td><td>{v.libelle}</td><td className="n">{v.nbRepas?.toLocaleString("fr-FR") ?? ""}</td>
              <td className="n">{euros(v.montantHT, 2)}</td><td className="n">{v.tauxTva.toLocaleString("fr-FR")} %</td><td className="n">{euros(v.montantHT * (1 + v.tauxTva / 100), 2)}</td>
              <td><form action={supprimerVente}><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="id" value={v.id} /><button className="lien-bouton danger">Supprimer</button></form></td></tr>
          ))}
          {!ventes.length && <tr><td colSpan={8} className="muted">Aucune vente ce mois-ci.</td></tr>}
        </tbody>
        {ventes.length > 0 && <tfoot><tr><td colSpan={3}>Total</td><td className="n">{ventes.reduce((t, v) => t + (v.nbRepas ?? 0), 0).toLocaleString("fr-FR")}</td><td className="n">{euros(ht, 2)}</td><td className="n">{euros(tv, 2)}</td><td className="n">{euros(ht + tv, 2)}</td><td></td></tr></tfoot>}
      </table></div>
      </Verrou>
    </>
  );
}
