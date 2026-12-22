import Link from "next/link";
import { db } from "@/lib/db";
import { exigerSiteGestion, referentielsGestion, moisValide, moisSuivant, analyseSite, euros, libelleMois, produitsAInventorier } from "@/lib/gestion";
import { enregistrerInventaire, reprendreProduitsInventaire, ajouterLigneInventaire, enregistrerLignesInventaire, supprimerLigneInventaire } from "@/lib/actions-gestion";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import Verrou from "@/components/gestion/Verrou";

export const dynamic = "force-dynamic";
const virgule = (n: number) => (n ? String(n).replace(".", ",") : "");
const UNITES = ["kg", "L", "pièce", "carton", "colis", "boîte", "sachet"];

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; ok?: string; erreur?: string; repris?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "stocks");
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const [{ familles }, a, inventaire, proposes] = await Promise.all([
    referentielsGestion(),
    analyseSite(site.id, mois, mois),
    db.inventaire.findUnique({ where: { siteId_mois: { siteId: site.id, mois } }, include: { lignes: { orderBy: [{ famille: "asc" }, { ordre: "asc" }] } } }),
    produitsAInventorier(site.id, mois),
  ]);
  const lignes = inventaire?.lignes ?? [];
  const cache = (k: string, v: string | number) => <input type="hidden" name={k} value={v} />;
  const ids = <>{cache("siteId", site.id)}{cache("mois", mois)}</>;
  return (
    <>
      <h2>Stocks et inventaire</h2>
      <p className="sous">Inventaire de fin de mois, produit par produit. La valeur du stock sert à calculer les denrées réellement consommées : stock au début + achats − stock à la fin.</p>
      <SelecteurMois mois={mois} base={`/gestion/${site.id}/stocks`} />
      <Verrou siteId={site.id} mois={mois} compte={site.modules.includes("frais") || site.modules.includes("pilotage")}>
      {sp.ok && <div className="ok">Inventaire enregistré.</div>}
      {sp.repris && <div className="ok">{sp.repris} produit(s) repris. Saisissez les quantités comptées puis enregistrez.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}

      <div className="gs-kpis">
        <div className="gs-kpi"><span className="gs-kpi-titre">Stock au début du mois</span><strong>{a.stockDebut !== null ? euros(a.stockDebut, 2) : "—"}</strong><span className="gs-kpi-detail">inventaire fin {libelleMois(moisSuivant(mois, -1)).toLowerCase()}</span></div>
        <div className="gs-kpi"><span className="gs-kpi-titre">Achats de denrées</span><strong>{euros(a.achatsHT, 2)}</strong><span className="gs-kpi-detail"><Link href={`/gestion/${site.id}/achats?mois=${mois}`}>voir les factures</Link></span></div>
        <div className="gs-kpi"><span className="gs-kpi-titre">Stock à la fin du mois</span><strong>{a.stockFin !== null ? euros(a.stockFin, 2) : "—"}</strong><span className="gs-kpi-detail">{lignes.length ? `${lignes.length} produit(s) inventorié(s)` : "non saisi"}</span></div>
        <div className="gs-kpi"><span className="gs-kpi-titre">Denrées consommées</span><strong>{euros(a.denrees, 2)}</strong><span className="gs-kpi-detail">{a.stockComplet ? `stock début + achats${a.cessionsDenrees ? ` ${a.cessionsDenrees > 0 ? "+" : "−"} cessions (${euros(Math.abs(a.cessionsDenrees), 2)})` : ""} − stock fin` : "inventaires incomplets : achats seuls"}</span></div>
      </div>

      <section className="carte">
        <div className="entete-page" style={{ margin: 0 }}>
          <div><h3 style={{ margin: 0 }}>Inventaire de fin {libelleMois(mois).toLowerCase()}</h3>
            <p className="muted" style={{ margin: 0 }}>Les produits du mois seront repris automatiquement depuis le module produits (à venir). En attendant, ceux du dernier inventaire sont proposés.</p></div>
          <form action={reprendreProduitsInventaire}>{ids}<button className="second" disabled={!proposes.length}>Reprendre les produits ({proposes.length})</button></form>
        </div>
        {lignes.length > 0 && (
          <form action={enregistrerLignesInventaire}>
            {ids}
            <div className="tableau"><table className="table-gestion table-inventaire">
              <thead><tr><th>Produit</th><th>Famille</th><th className="n">Quantité comptée</th><th>Unité</th><th className="n">Prix unitaire HT</th><th className="n">Valeur HT</th><th></th></tr></thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.id}>
                    <td>{l.produit}</td><td className="muted">{l.famille}</td>
                    <td className="n"><input name={`q_${l.id}`} inputMode="decimal" defaultValue={virgule(l.quantite)} className="petit" aria-label={`Quantité ${l.produit}`} /></td>
                    <td>{l.unite}</td>
                    <td className="n"><input name={`pu_${l.id}`} inputMode="decimal" defaultValue={virgule(l.prixUnitaireHT)} className="petit" aria-label={`Prix ${l.produit}`} /></td>
                    <td className="n">{euros(l.quantite * l.prixUnitaireHT, 2)}</td>
                    <td><button formAction={supprimerLigneInventaire.bind(null, l.id)} data-ligne={l.id} className="lien-bouton danger">Retirer</button></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={5}>Valeur du stock</td><td className="n">{euros(inventaire?.valeurHT ?? 0, 2)}</td><td></td></tr></tfoot>
            </table></div>
            <div className="barre-actions"><button>Enregistrer l&apos;inventaire</button></div>
          </form>
        )}
        <form action={ajouterLigneInventaire} className="ligne">
          {ids}
          <label className="champ large">Produit<input name="produit" required placeholder="Beurre doux, riz long…" /></label>
          <label className="champ">Famille<select name="famille"><option value="">—</option>{familles.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="champ">Quantité<input name="quantite" inputMode="decimal" className="petit" /></label>
          <label className="champ">Unité<select name="unite">{UNITES.map((u) => <option key={u}>{u}</option>)}</select></label>
          <label className="champ">Prix unitaire HT<input name="prixUnitaireHT" inputMode="decimal" className="petit" /></label>
          <button className="second">Ajouter le produit</button>
        </form>
      </section>

      {!lignes.length && (
        <details className="carte">
          <summary>Pas d&apos;inventaire détaillé ? Saisir seulement la valeur totale du stock</summary>
          <form action={enregistrerInventaire} className="ligne">
            {ids}
            <label className="champ">Valeur du stock fin {libelleMois(mois).toLowerCase()} (HT)<input name="valeurHT" inputMode="decimal" defaultValue={a.stockFin !== null ? virgule(a.stockFin) : ""} className="moyen" /></label>
            <button className="second">Enregistrer</button>
          </form>
        </details>
      )}
      </Verrou>
    </>
  );
}
