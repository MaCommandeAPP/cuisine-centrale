import Link from "next/link";
import { db } from "@/lib/db";
import { exigerSiteGestion, referentielsGestion, moisValide, debutMois, moisSuivant, analyseSite, euros, pct, EGALIM, OBJECTIFS_EGALIM, DECADES, bornesDecade, decadeTerminee, LIBELLE_ENVOI, COULEUR_ENVOI } from "@/lib/gestion";
import { ajouterDepense, envoyerDecade } from "@/lib/actions-gestion";
import { aujourdhuiISO } from "@/lib/dates";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import Verrou from "@/components/gestion/Verrou";
import ListeDepenses from "@/components/gestion/ListeDepenses";

export const dynamic = "force-dynamic";
const fmt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; ok?: string; erreur?: string; envoye?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "achats");
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const [{ familles, tva }, achats, a, fournisseurs, envois, toutes] = await Promise.all([
    referentielsGestion(),
    db.depense.findMany({ where: { siteId: site.id, nature: "DENREES", date: { gte: debutMois(mois), lt: debutMois(moisSuivant(mois)) } }, include: { envoi: { select: { statut: true } } }, orderBy: [{ date: "desc" }, { id: "desc" }] }),
    analyseSite(site.id, mois, mois),
    db.depense.findMany({ where: { siteId: site.id, fournisseur: { not: null } }, distinct: ["fournisseur"], select: { fournisseur: true }, take: 100 }),
    db.envoiDecade.findMany({ where: { siteId: site.id, mois } }),
    db.depense.findMany({ where: { siteId: site.id, date: { gte: debutMois(mois), lt: debutMois(moisSuivant(mois)) } }, select: { date: true, montantHT: true, tauxTva: true } }),
  ]);
  const dateDefaut = aujourdhuiISO().startsWith(mois) ? aujourdhuiISO() : `${mois}-01`;
  const decades = DECADES.map((d) => {
    const b = bornesDecade(mois, d);
    const lignes = toutes.filter((x) => x.date >= b.debut && x.date < b.fin);
    return { d, b, envoi: envois.find((e) => e.decade === d), terminee: decadeTerminee(mois, d), nb: lignes.length, ttc: lignes.reduce((t, x) => t + x.montantHT * (1 + x.tauxTva / 100), 0) };
  });
  return (
    <>
      <h2>Achats · factures fournisseurs</h2>
      <p className="sous">Saisissez chaque facture fournisseur de denrées (en HT, ou en TTC : le HT est calculé). À la fin de chaque décade, envoyez les factures au siège. La qualité EGalim alimente le bilan annuel à télédéclarer sur « ma cantine ». Les stocks et l&apos;inventaire sont dans <Link href={`/gestion/${site.id}/stocks?mois=${mois}`}>Stocks et inventaire</Link>.</p>
      <SelecteurMois mois={mois} base={`/gestion/${site.id}/achats`} />
      <Verrou siteId={site.id} mois={mois} compte={site.modules.includes("frais") || site.modules.includes("pilotage")}>
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.envoye && <div className="ok">Factures de la {sp.envoye === "1" ? "1re" : `${sp.envoye}e`} décade envoyées au siège. Elles ne sont plus modifiables, sauf si le siège vous les renvoie pour correction.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}

      <section className="carte envois-decade">
        <h3 style={{ margin: 0 }}>Envoi au siège par décade</h3>
        <p className="muted" style={{ margin: 0 }}>Toutes les factures fournisseurs de la décade (denrées et frais généraux). Après l&apos;envoi, la période est close.</p>
        <div className="decades">
          {decades.map(({ d, b, envoi, terminee, nb, ttc }) => (
            <div key={d} className={`decade ${envoi ? `envoi-${envoi.statut.toLowerCase()}` : terminee ? "a-envoyer" : ""}`}>
              <div className="decade-titre"><strong>{d === 1 ? "1re" : `${d}e`} décade</strong><span className="muted">{b.libelle}</span></div>
              <div>{nb} facture{nb > 1 ? "s" : ""} · {euros(ttc, 2)} TTC</div>
              {envoi ? (
                <>
                  <div><span className={`badge ${COULEUR_ENVOI[envoi.statut]}`}>{LIBELLE_ENVOI[envoi.statut]}</span> <span className="muted">le {fmt.format(envoi.envoyeLe)}</span></div>
                  {envoi.commentaire && <div className={envoi.statut === "A_CORRIGER" ? "alerte" : "muted"}>Siège : {envoi.commentaire}</div>}
                  {envoi.statut === "A_CORRIGER" && <form action={envoyerDecade}><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} /><input type="hidden" name="decade" value={d} /><button>Renvoyer au siège</button></form>}
                </>
              ) : terminee ? (
                <form action={envoyerDecade}><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} /><input type="hidden" name="decade" value={d} /><button>Envoyer au siège</button></form>
              ) : <span className="muted">Envoi possible après le {b.finIncluse.getUTCDate()}</span>}
            </div>
          ))}
        </div>
      </section>

      <form action={ajouterDepense} className="carte">
        <input type="hidden" name="siteId" value={site.id} />
        <div className="ligne">
          <label className="champ">Date<input type="date" name="date" defaultValue={dateDefaut} required /></label>
          <label className="champ">Fournisseur<input name="fournisseur" list="fournisseurs" /></label>
          <label className="champ">N° de facture<input name="numeroFacture" className="moyen" /></label>
          <label className="champ">Famille<select name="categorie">{familles.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="champ">Qualité EGalim<select name="egalim" defaultValue="NON">{EGALIM.map((e) => <option key={e.code} value={e.code}>{e.libelle}</option>)}</select></label>
        </div>
        <div className="ligne">
          <label className="champ large">Libellé<input name="libelle" placeholder="Produits, remarque…" /></label>
          <label className="champ">Montant HT<input name="montantHT" inputMode="decimal" className="moyen" /></label>
          <label className="champ">ou TTC<input name="montantTTC" inputMode="decimal" className="moyen" /></label>
          <label className="champ">TVA<select name="tauxTva" defaultValue="5.5">{tva.map((t) => <option key={t.id} value={t.taux}>{t.taux.toLocaleString("fr-FR")} %</option>)}</select></label>
          <button>Ajouter l&apos;achat</button>
        </div>
        <datalist id="fournisseurs">{fournisseurs.map((f) => <option key={f.fournisseur} value={f.fournisseur!} />)}</datalist>
      </form>

      <div className="gs-kpis">
        <div className="gs-kpi"><span className="gs-kpi-titre">Achats du mois</span><strong>{euros(a.achatsHT)}</strong><span className="gs-kpi-detail">HT</span></div>
        <div className={`gs-kpi ${a.egalim.partDurable !== null && a.egalim.partDurable < OBJECTIFS_EGALIM.durable ? "alerte" : "bon"}`}><span className="gs-kpi-titre">Produits durables et de qualité</span><strong>{pct(a.egalim.partDurable)}</strong><span className="gs-kpi-detail">objectif {OBJECTIFS_EGALIM.durable} %</span></div>
        <div className={`gs-kpi ${a.egalim.partBio !== null && a.egalim.partBio < OBJECTIFS_EGALIM.bio ? "alerte" : "bon"}`}><span className="gs-kpi-titre">dont bio</span><strong>{pct(a.egalim.partBio)}</strong><span className="gs-kpi-detail">objectif {OBJECTIFS_EGALIM.bio} %</span></div>
        <div className="gs-kpi"><span className="gs-kpi-titre">Viandes et poissons durables</span><strong>{pct(a.egalim.partViandesPoissons)}</strong><span className="gs-kpi-detail">objectif {OBJECTIFS_EGALIM.viandesPoissons} %</span></div>
      </div>

      <ListeDepenses siteId={site.id} lignes={achats} denrees />
      </Verrou>
    </>
  );
}
