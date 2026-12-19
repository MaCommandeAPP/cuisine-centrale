import Link from "next/link";
import { db } from "@/lib/db";
import { exigerSiteGestion, euros, moisCourant, moisValide, moisSuivant, libelleMois, repasAFacturer } from "@/lib/gestion";
import { aujourdhuiISO } from "@/lib/dates";
import { creerFacture, genererFactureRepas } from "@/lib/actions-gestion";
import { totauxFacture, LIBELLE_TYPE_FACTURE, LIBELLE_STATUT_FACTURE, COULEUR_STATUT_FACTURE } from "@/lib/factures";

export const dynamic = "force-dynamic";
const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" });

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ annee?: string; mois?: string; erreur?: string; ok?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "factures");
  const sp = await searchParams;
  const annee = Number(sp.annee) || Number(moisCourant().slice(0, 4));
  const factures = await db.facture.findMany({
    where: { siteId: site.id, date: { gte: new Date(Date.UTC(annee, 0, 1)), lt: new Date(Date.UTC(annee + 1, 0, 1)) } },
    include: { lignes: true }, orderBy: [{ date: "desc" }, { id: "desc" }],
  });
  const liste = factures.map((f) => ({ ...f, t: totauxFacture(f.lignes) }));
  const emises = liste.filter((f) => f.statut !== "BROUILLON");
  const totalHT = emises.reduce((s, f) => s + f.t.ht, 0);
  const aEncaisser = liste.filter((f) => f.statut === "EMISE" && f.type !== "AVOIR").reduce((s, f) => s + f.t.ttc, 0);
  const b = `/gestion/${site.id}/factures`;
  // Facture mensuelle des repas : par défaut le mois qui vient de se terminer (le mois en cours à partir du 25)
  const moisDefaut = Number(aujourdhuiISO().slice(8, 10)) >= 25 ? moisCourant() : moisSuivant(moisCourant(), -1);
  const moisRepas = sp.mois ? moisValide(sp.mois) : moisDefaut;
  const repas = await repasAFacturer(site, moisRepas);
  const totalRepas = repas.lignes.reduce((n, l) => n + l.nb, 0);
  const formulaire = (type: "EXCEPTIONNELLE" | "MAD", titre: string, aide: string) => (
    <form action={creerFacture} className="carte formulaire">
      <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="type" value={type} />
      <h3 style={{ margin: 0 }}>{titre}</h3>
      <p className="muted" style={{ margin: 0 }}>{aide}</p>
      <label className="champ">Client<input name="clientNom" required placeholder="Mairie de…, association…" /></label>
      <label className="champ">Adresse du client<input name="clientAdresse" /></label>
      <label className="champ">Objet<input name="objet" placeholder={type === "MAD" ? "Mise à disposition de personnel" : "Repas de fin d'année, prestation traiteur…"} /></label>
      <button>Créer le brouillon</button>
    </form>
  );
  return (
    <>
      <h2>Factures</h2>
      <p className="sous">Facture mensuelle des repas d&apos;après les effectifs, factures exceptionnelles (prestation, repas de fête, location…) et refacturation de personnel mis à disposition. Une facture émise reçoit un numéro définitif et ne se modifie plus : pour l'annuler, on établit un avoir.</p>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sp.ok === "supprimee" && <div className="ok">Brouillon supprimé.</div>}
      {!site.siret && <div className="alerte">Complétez la raison sociale, le SIRET et le numéro de TVA dans <Link href={`/gestion/${site.id}/reglages`}>Réglages du site</Link> : ce sont des mentions obligatoires des factures.</div>}
      <section className="carte facture-mensuelle">
        <div className="entete-page">
          <div><h3 style={{ margin: 0 }}>Facture mensuelle des repas</h3><p className="muted" style={{ margin: 0 }}>Effectifs saisis du mois × prix par repas. Client : <strong>{site.clientNom ?? "non renseigné"}</strong></p></div>
          <Link className="bouton second" href={`${b}/tarifs`}>Tarifs et client</Link>
        </div>
        <div className="ligne">
          <Link className="bouton second" href={`${b}?mois=${moisSuivant(moisRepas, -1)}`} aria-label="Mois précédent">←</Link>
          <strong>{libelleMois(moisRepas)}</strong>
          <Link className="bouton second" href={`${b}?mois=${moisSuivant(moisRepas)}`} aria-label="Mois suivant">→</Link>
        </div>
        {repas.lignes.length ? (
          <div className="tableau"><table className="table-gestion">
            <thead><tr><th>Service</th><th>Convive</th><th className="n">Repas</th><th className="n">Prix HT</th><th className="n">TVA</th><th className="n">Total HT</th></tr></thead>
            <tbody>
              {repas.lignes.map((l) => (
                <tr key={l.service + l.convive}><td>{l.service}</td><td>{l.convive}</td><td className="n">{l.nb.toLocaleString("fr-FR")}</td>
                  <td className="n">{l.prixHT === null ? <span className="badge orange">tarif manquant</span> : euros(l.prixHT, 2)}</td>
                  <td className="n">{l.tauxTva.toLocaleString("fr-FR")} %</td><td className="n">{l.prixHT === null ? "—" : euros(l.nb * l.prixHT, 2)}</td></tr>
              ))}
              <tr className="total"><td colSpan={2}>Total</td><td className="n">{totalRepas.toLocaleString("fr-FR")}</td><td /><td /><td className="n">{euros(repas.totalHT, 2)}</td></tr>
            </tbody>
          </table></div>
        ) : <p className="muted">Aucun effectif saisi en {libelleMois(moisRepas).toLowerCase()}. <Link href={`/gestion/${site.id}/effectifs?mois=${moisRepas}`}>Saisir les effectifs</Link></p>}
        {repas.facture && repas.facture.statut !== "BROUILLON" ? (
          <p style={{ margin: 0 }}>Facture émise : <Link href={`${b}/${repas.facture.id}`}><strong>{repas.facture.numero}</strong></Link>. Pour la refaire, annulez-la par un avoir.</p>
        ) : repas.lignes.length > 0 && (
          <form action={genererFactureRepas} className="ligne">
            <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={moisRepas} />
            <button disabled={!!repas.manquants.length || !site.clientNom}>{repas.facture ? "Mettre à jour le brouillon d'après les effectifs" : `Préparer la facture de ${libelleMois(moisRepas).toLowerCase()}`}</button>
            {repas.facture && <Link href={`${b}/${repas.facture.id}`}>Ouvrir le brouillon</Link>}
            {(repas.manquants.length > 0 || !site.clientNom) && <span className="muted">Complétez d&apos;abord les <Link href={`${b}/tarifs`}>tarifs et le client</Link>.</span>}
          </form>
        )}
        <p className="muted" style={{ margin: 0 }}>Les repas facturés ici comptent dans le chiffre d&apos;affaires : ne les saisissez pas en plus dans « Ventes ».</p>
      </section>
      <div className="deux-colonnes">
        {formulaire("EXCEPTIONNELLE", "Nouvelle facture exceptionnelle", "Lignes libres : désignation, quantité, prix unitaire HT et TVA.")}
        {formulaire("MAD", "Nouvelle facture de mise à disposition (MAD)", "Refacturation d'un salarié au coût horaire chargé, calculé depuis sa fiche personnel, avec une majoration facultative.")}
      </div>
      <div className="ligne">
        <Link className="bouton second" href={`${b}?annee=${annee - 1}`}>← {annee - 1}</Link><strong>{annee}</strong><Link className="bouton second" href={`${b}?annee=${annee + 1}`}>{annee + 1} →</Link>
        <span style={{ flex: 1 }} />
        <span>Facturé HT : <strong>{euros(totalHT, 2)}</strong></span><span>Reste à encaisser : <strong>{euros(aEncaisser, 2)}</strong></span>
      </div>
      <div className="tableau"><table className="table-gestion">
        <thead><tr><th>Numéro</th><th>Date</th><th>Type</th><th>Client</th><th>Objet</th><th className="n">HT</th><th className="n">TTC</th><th>Statut</th></tr></thead>
        <tbody>
          {liste.map((f) => (
            <tr key={f.id}>
              <td><Link href={`${b}/${f.id}`}><strong>{f.numero ?? "Brouillon"}</strong></Link></td>
              <td>{fmt.format(f.date)}</td><td>{LIBELLE_TYPE_FACTURE[f.type]}</td><td>{f.clientNom}</td><td className="muted">{f.objet}</td>
              <td className="n">{euros(f.t.ht, 2)}</td><td className="n">{euros(f.t.ttc, 2)}</td>
              <td><span className={`badge ${COULEUR_STATUT_FACTURE[f.statut]}`}>{LIBELLE_STATUT_FACTURE[f.statut]}</span>
                {f.statut === "EMISE" && f.type !== "AVOIR" && f.echeance && f.echeance < new Date() && <span className="badge rouge">échue</span>}</td>
            </tr>
          ))}
          {!liste.length && <tr><td colSpan={8} className="muted">Aucune facture en {annee}.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
