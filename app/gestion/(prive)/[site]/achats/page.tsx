import { db } from "@/lib/db";
import { exigerSiteGestion, referentielsGestion, moisValide, debutMois, moisSuivant, analyseSite, euros, pct, EGALIM, OBJECTIFS_EGALIM, libelleMois } from "@/lib/gestion";
import { ajouterDepense, enregistrerInventaire } from "@/lib/actions-gestion";
import { aujourdhuiISO } from "@/lib/dates";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import ListeDepenses from "@/components/gestion/ListeDepenses";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; ok?: string; erreur?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0);
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const [{ familles, tva }, achats, a, fournisseurs] = await Promise.all([
    referentielsGestion(),
    db.depense.findMany({ where: { siteId: site.id, nature: "DENREES", date: { gte: debutMois(mois), lt: debutMois(moisSuivant(mois)) } }, orderBy: [{ date: "desc" }, { id: "desc" }] }),
    analyseSite(site.id, mois, mois),
    db.depense.findMany({ where: { siteId: site.id, fournisseur: { not: null } }, distinct: ["fournisseur"], select: { fournisseur: true }, take: 100 }),
  ]);
  const dateDefaut = aujourdhuiISO().startsWith(mois) ? aujourdhuiISO() : `${mois}-01`;
  return (
    <>
      <h2>Achats de denrées et stocks</h2>
      <p className="sous">Saisissez chaque facture fournisseur (en HT, ou en TTC : le HT est calculé). La qualité EGalim alimente le bilan annuel à télédéclarer sur « ma cantine ».</p>
      <SelecteurMois mois={mois} base={`/gestion/${site.id}/achats`} />
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={ajouterDepense} className="carte">
        <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="nature" value="DENREES" />
        <div className="ligne">
          <label className="champ">Date<input type="date" name="date" defaultValue={dateDefaut} required /></label>
          <label className="champ">Fournisseur<input name="fournisseur" list="fournisseurs" /></label>
          <label className="champ">Famille<select name="categorie">{familles.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="champ">Qualité EGalim<select name="egalim" defaultValue="NON">{EGALIM.map((e) => <option key={e.code} value={e.code}>{e.libelle}</option>)}</select></label>
        </div>
        <div className="ligne">
          <label className="champ large">Libellé<input name="libelle" placeholder="N° de facture, produits…" /></label>
          <label className="champ">Montant HT<input name="montantHT" inputMode="decimal" className="moyen" /></label>
          <label className="champ">ou TTC<input name="montantTTC" inputMode="decimal" className="moyen" /></label>
          <label className="champ">TVA<select name="tauxTva" defaultValue="5.5">{tva.map((t) => <option key={t.id} value={t.taux}>{t.taux.toLocaleString("fr-FR")} %</option>)}</select></label>
          <button>Ajouter l'achat</button>
        </div>
        <datalist id="fournisseurs">{fournisseurs.map((f) => <option key={f.fournisseur} value={f.fournisseur!} />)}</datalist>
      </form>

      <div className="gs-kpis">
        <div className="gs-kpi"><span className="gs-kpi-titre">Achats du mois</span><strong>{euros(a.achatsHT)}</strong><span className="gs-kpi-detail">HT</span></div>
        <div className="gs-kpi"><span className="gs-kpi-titre">Denrées consommées</span><strong>{euros(a.denrees)}</strong><span className="gs-kpi-detail">{a.stockComplet ? "stock début + achats − stock fin" : "inventaires incomplets : achats seuls"}</span></div>
        <div className={`gs-kpi ${a.egalim.partDurable !== null && a.egalim.partDurable < OBJECTIFS_EGALIM.durable ? "alerte" : "bon"}`}><span className="gs-kpi-titre">Produits durables et de qualité</span><strong>{pct(a.egalim.partDurable)}</strong><span className="gs-kpi-detail">objectif {OBJECTIFS_EGALIM.durable} %</span></div>
        <div className={`gs-kpi ${a.egalim.partBio !== null && a.egalim.partBio < OBJECTIFS_EGALIM.bio ? "alerte" : "bon"}`}><span className="gs-kpi-titre">dont bio</span><strong>{pct(a.egalim.partBio)}</strong><span className="gs-kpi-detail">objectif {OBJECTIFS_EGALIM.bio} %</span></div>
        <div className="gs-kpi"><span className="gs-kpi-titre">Viandes et poissons durables</span><strong>{pct(a.egalim.partViandesPoissons)}</strong><span className="gs-kpi-detail">objectif {OBJECTIFS_EGALIM.viandesPoissons} %</span></div>
      </div>

      <ListeDepenses siteId={site.id} lignes={achats} denrees />

      <h3 id="inventaire">Inventaire de fin de mois</h3>
      <form action={enregistrerInventaire} className="carte ligne">
        <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} />
        <span>Stock au début du mois (fin {libelleMois(moisSuivant(mois, -1)).toLowerCase()}) : <strong>{a.stockDebut !== null ? euros(a.stockDebut, 2) : "non saisi"}</strong></span>
        <label className="champ">Valeur du stock fin {libelleMois(mois).toLowerCase()} (HT)<input name="valeurHT" inputMode="decimal" defaultValue={a.stockFin !== null ? String(a.stockFin).replace(".", ",") : ""} className="moyen" /></label>
        <button className="second">Enregistrer l'inventaire</button>
      </form>
    </>
  );
}
