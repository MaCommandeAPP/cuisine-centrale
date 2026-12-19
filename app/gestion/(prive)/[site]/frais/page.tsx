import { db } from "@/lib/db";
import { exigerSiteGestion, referentielsGestion, moisValide, debutMois, moisSuivant, analyseSite, euros } from "@/lib/gestion";
import { ajouterDepense } from "@/lib/actions-gestion";
import { aujourdhuiISO } from "@/lib/dates";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import ListeDepenses from "@/components/gestion/ListeDepenses";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; ok?: string; erreur?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "frais");
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const [{ frais, tva }, lignes, a] = await Promise.all([
    referentielsGestion(),
    db.depense.findMany({ where: { siteId: site.id, nature: "FRAIS", date: { gte: debutMois(mois), lt: debutMois(moisSuivant(mois)) } }, include: { envoi: { select: { statut: true } } }, orderBy: [{ date: "desc" }, { id: "desc" }] }),
    analyseSite(site.id, mois, mois),
  ]);
  const dateDefaut = aujourdhuiISO().startsWith(mois) ? aujourdhuiISO() : `${mois}-01`;
  const repartition = [...a.fraisParCategorie.entries()].sort((x, y) => y[1] - x[1]);
  return (
    <>
      <h2>Frais généraux</h2>
      <p className="sous">Énergie, eau, entretien, assurances, loyers, amortissements… Saisissez les factures ou une quote-part mensuelle (par exemple 1/12 de l'assurance annuelle).</p>
      <SelecteurMois mois={mois} base={`/gestion/${site.id}/frais`} />
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={ajouterDepense} className="carte">
        <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="nature" value="FRAIS" />
        <div className="ligne">
          <label className="champ">Date<input type="date" name="date" defaultValue={dateDefaut} required /></label>
          <label className="champ">Catégorie<select name="categorie">{frais.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="champ">Fournisseur<input name="fournisseur" /></label>
          <label className="champ">N° de facture<input name="numeroFacture" className="moyen" /></label>
          <label className="champ large">Libellé<input name="libelle" /></label>
        </div>
        <div className="ligne">
          <label className="champ">Montant HT<input name="montantHT" inputMode="decimal" className="moyen" /></label>
          <label className="champ">ou TTC<input name="montantTTC" inputMode="decimal" className="moyen" /></label>
          <label className="champ">TVA<select name="tauxTva" defaultValue="20">{tva.map((t) => <option key={t.id} value={t.taux}>{t.taux.toLocaleString("fr-FR")} %</option>)}</select></label>
          <button>Ajouter</button>
        </div>
      </form>
      {repartition.length > 0 && (
        <div className="carte repartition">
          <h3 style={{ marginTop: 0 }}>Répartition du mois · {euros(a.fraisHT)} HT{a.repas ? ` · ${euros(a.fraisHT / a.repas, 2)} par repas` : ""}</h3>
          {repartition.map(([c, v]) => (
            <div key={c} className="barre-repartition"><span>{c}</span><div><i style={{ width: `${(v / a.fraisHT) * 100}%` }} /></div><strong>{euros(v)}</strong></div>
          ))}
        </div>
      )}
      <ListeDepenses siteId={site.id} lignes={lignes} />
    </>
  );
}
