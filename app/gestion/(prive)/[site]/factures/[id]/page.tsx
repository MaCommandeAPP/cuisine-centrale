import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { exigerSiteGestion, referentielsGestion, euros, tauxPatronal } from "@/lib/gestion";
import { majFacture, ajouterLigneFacture, ajouterLigneMad, supprimerLigneFacture, supprimerBrouillon, emettreFacture, marquerFacturePayee, creerAvoir } from "@/lib/actions-gestion";
import { totauxFacture, LIBELLE_TYPE_FACTURE, LIBELLE_STATUT_FACTURE, COULEUR_STATUT_FACTURE } from "@/lib/factures";
import { versISO } from "@/lib/dates";
import BoutonImprimer from "@/components/BoutonImprimer";
import { adresseLogo } from "@/lib/logo";

export const dynamic = "force-dynamic";
const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" });
const nombre = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

export default async function Page({ params, searchParams }: { params: Promise<{ site: string; id: string }>; searchParams: Promise<{ erreur?: string; ok?: string; emise?: string; generee?: string }> }) {
  const { site: sid, id } = await params;
  const { site } = await exigerSiteGestion(Number(sid) || 0, "factures");
  const sp = await searchParams;
  const f = await db.facture.findFirst({ where: { id: Number(id) || 0, siteId: site.id }, include: { lignes: { orderBy: { ordre: "asc" } } } });
  if (!f) notFound();
  const [{ tva }, salaries, origine, logo] = await Promise.all([
    referentielsGestion(),
    f.type === "MAD" ? db.salarie.findMany({ where: { siteId: site.id }, include: { profil: { include: { lignes: true } } }, orderBy: { nom: "asc" } }) : [],
    f.factureOrigineId ? db.facture.findUnique({ where: { id: f.factureOrigineId } }) : null,
    adresseLogo(),
  ]);
  const t = totauxFacture(f.lignes);
  const brouillon = f.statut === "BROUILLON";
  const cache = (n: string, v: string | number) => <input type="hidden" name={n} value={v} />;
  const ids = <>{cache("siteId", site.id)}{cache("factureId", f.id)}</>;
  const titre = f.type === "AVOIR" ? "Avoir" : "Facture";
  return (
    <>
      <div className="no-print">
        <p><Link href={`/gestion/${site.id}/factures`}>← Factures</Link></p>
        <div className="entete-page">
          <div><h2>{f.numero ? `${titre} ${f.numero}` : `${LIBELLE_TYPE_FACTURE[f.type]} · brouillon`} <span className={`badge ${COULEUR_STATUT_FACTURE[f.statut]}`}>{LIBELLE_STATUT_FACTURE[f.statut]}</span></h2>
            {origine && <p className="sous">Annule la facture <Link href={`/gestion/${site.id}/factures/${origine.id}`}>{origine.numero}</Link></p>}</div>
          <div className="ligne" style={{ margin: 0 }}>
            {!brouillon && <BoutonImprimer libelle="Imprimer / PDF" principal />}
            {(f.statut === "EMISE" || f.statut === "PAYEE") && f.type !== "AVOIR" && <form action={marquerFacturePayee}>{ids}<button className="second">{f.statut === "PAYEE" ? "Marquer non payée" : "Marquer payée"}</button></form>}
          </div>
        </div>
        {sp.erreur && <div className="erreur">{sp.erreur}</div>}
        {sp.ok && <div className="ok">Enregistré.</div>}
        {sp.generee && <div className="ok">Brouillon préparé d&apos;après les effectifs du mois. Vérifiez-le, puis cliquez sur « Émettre la facture ».</div>}
        {sp.emise && <div className="ok">{titre} émis{f.type === "AVOIR" ? "" : "e"} sous le numéro {f.numero}. Elle compte désormais dans les ventes et la TVA collectée.</div>}

        {brouillon && (
          <div className="deux-colonnes">
            <form action={majFacture} className="carte formulaire">
              {ids}
              <h3 style={{ margin: 0 }}>Client et dates</h3>
              <label className="champ">Client<input name="clientNom" defaultValue={f.clientNom} required /></label>
              <label className="champ">Adresse<input name="clientAdresse" defaultValue={f.clientAdresse ?? ""} /></label>
              <div className="ligne"><label className="champ">SIRET du client<input name="clientSiret" defaultValue={f.clientSiret ?? ""} /></label><label className="champ">TVA intracom. du client<input name="clientTva" defaultValue={f.clientTva ?? ""} /></label></div>
              <label className="champ">Objet<input name="objet" defaultValue={f.objet ?? ""} /></label>
              <div className="ligne"><label className="champ">Date<input type="date" name="date" defaultValue={versISO(f.date)} required /></label><label className="champ">Échéance<input type="date" name="echeance" defaultValue={f.echeance ? versISO(f.echeance) : ""} /></label></div>
              <label className="champ">Mentions complémentaires<input name="notes" defaultValue={f.notes ?? ""} placeholder="ex. TVA non applicable, art. 261… (si exonération)" /></label>
              <button className="second">Enregistrer</button>
            </form>
            <div className="formulaire">
              {f.type === "MAD" && (
                <form action={ajouterLigneMad} className="carte formulaire">
                  {ids}
                  <h3 style={{ margin: 0 }}>Ajouter une mise à disposition</h3>
                  <label className="champ">Salarié<select name="salarieId" required>{salaries.map((s) => {
                    const h = (s.salaireBrut * (1 + tauxPatronal(s.profil) / 100)) / (151.67 * Math.max(s.etp, 0.01));
                    return <option key={s.id} value={s.id}>{s.nom} · {s.poste} · {euros(h, 2)}/h chargé</option>;
                  })}</select></label>
                  <div className="ligne">
                    <label className="champ">Heures<input name="heures" inputMode="decimal" required className="petit" /></label>
                    <label className="champ">Majoration (%)<input name="majoration" inputMode="decimal" defaultValue="0" className="petit" /></label>
                    <label className="champ">TVA<select name="tauxTva" defaultValue="20">{tva.map((x) => <option key={x.id} value={x.taux}>{nombre(x.taux)} %</option>)}</select></label>
                  </div>
                  <label className="champ">Période<input name="periode" placeholder="ex. du 1er au 31 décembre 2026" /></label>
                  <p className="muted" style={{ margin: 0 }}>Coût horaire chargé = salaire brut × (1 + charges patronales) ÷ (151,67 h × ETP).</p>
                  <button>Ajouter la ligne</button>
                </form>
              )}
              <form action={ajouterLigneFacture} className="carte formulaire">
                {ids}
                <h3 style={{ margin: 0 }}>Ajouter une ligne libre</h3>
                <label className="champ">Désignation<input name="designation" required /></label>
                <div className="ligne">
                  <label className="champ">Quantité<input name="quantite" inputMode="decimal" defaultValue="1" required className="petit" /></label>
                  <label className="champ">Unité<input name="unite" defaultValue="unité" className="petit" /></label>
                  <label className="champ">Prix unitaire HT<input name="prixHT" inputMode="decimal" required className="moyen" /></label>
                  <label className="champ">TVA<select name="tauxTva" defaultValue={f.type === "MAD" ? "20" : "10"}>{tva.map((x) => <option key={x.id} value={x.taux}>{nombre(x.taux)} %</option>)}</select></label>
                </div>
                <button className="second">Ajouter</button>
              </form>
            </div>
          </div>
        )}
      </div>

      <article className="facture">
        <header className="facture-tete">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo && <img src={logo} alt="" className="facture-logo" />}
            <strong className="facture-emetteur">{site.raisonSociale ?? site.nom}</strong>
            {site.adresse && <div>{site.adresse}</div>}
            {site.siret && <div>SIRET {site.siret}</div>}
            {site.tvaIntra && <div>TVA intracommunautaire {site.tvaIntra}</div>}
          </div>
          <div className="facture-titre">
            <h1>{titre}</h1>
            <div>N° <strong>{f.numero ?? "(attribué à l'émission)"}</strong></div>
            <div>Date : {fmt.format(f.date)}</div>
            {f.echeance && f.type !== "AVOIR" && <div>Échéance : {fmt.format(f.echeance)}</div>}
          </div>
        </header>
        <div className="facture-client">
          <span className="muted">Facturé à</span>
          <strong>{f.clientNom}</strong>
          {f.clientAdresse && <div>{f.clientAdresse}</div>}
          {f.clientSiret && <div>SIRET {f.clientSiret}</div>}
          {f.clientTva && <div>TVA {f.clientTva}</div>}
        </div>
        {f.objet && <p><strong>Objet :</strong> {f.objet}</p>}
        <table className="facture-lignes">
          <thead><tr><th>Désignation</th><th className="n">Quantité</th><th className="n">Prix unitaire HT</th><th className="n">TVA</th><th className="n">Total HT</th>{brouillon && <th className="no-print"></th>}</tr></thead>
          <tbody>
            {f.lignes.map((l) => (
              <tr key={l.id}><td>{l.designation}</td><td className="n">{nombre(l.quantite)} {l.unite}{Math.abs(l.quantite) > 1 && !l.unite.endsWith("s") ? "s" : ""}</td><td className="n">{euros(l.prixHT, 2)}</td><td className="n">{nombre(l.tauxTva)} %</td><td className="n">{euros(l.quantite * l.prixHT, 2)}</td>
                {brouillon && <td className="no-print"><form action={supprimerLigneFacture}>{ids}{cache("ligneId", l.id)}<button className="lien-bouton danger">Retirer</button></form></td>}</tr>
            ))}
            {!f.lignes.length && <tr><td colSpan={6} className="muted">Aucune ligne pour l'instant.</td></tr>}
          </tbody>
        </table>
        <div className="facture-totaux">
          <table>
            <tbody>
              {t.ventilation.map((v) => <tr key={v.taux}><td>TVA {nombre(v.taux)} % sur {euros(v.base, 2)}</td><td className="n">{euros(v.tva, 2)}</td></tr>)}
              <tr><td>Total HT</td><td className="n">{euros(t.ht, 2)}</td></tr>
              <tr><td>Total TVA</td><td className="n">{euros(t.tva, 2)}</td></tr>
              <tr className="fort"><td>{f.type === "AVOIR" ? "Montant de l'avoir TTC" : "Net à payer TTC"}</td><td className="n">{euros(t.ttc, 2)}</td></tr>
            </tbody>
          </table>
        </div>
        <footer className="facture-pied">
          {f.notes && <p>{f.notes}</p>}
          {f.type !== "AVOIR" && <p>Paiement à {site.delaiPaiement} jours{site.iban ? ` par virement · IBAN ${site.iban}` : ""}. Pas d&apos;escompte pour paiement anticipé. En cas de retard : pénalités au taux de trois fois le taux d&apos;intérêt légal et indemnité forfaitaire pour frais de recouvrement de 40 € (clients professionnels).</p>}
        </footer>
      </article>

      <div className="no-print ligne" style={{ marginTop: 16 }}>
        {brouillon && <form action={emettreFacture}>{ids}<button>Émettre la facture</button></form>}
        {brouillon && <form action={supprimerBrouillon}>{ids}<button className="lien-bouton danger">Supprimer le brouillon</button></form>}
        {(f.statut === "EMISE" || f.statut === "PAYEE") && f.type !== "AVOIR" && (
          <form action={creerAvoir} className="ligne">{ids}<input name="motif" placeholder="Motif de l'annulation" /><button className="second">Annuler par un avoir</button></form>
        )}
      </div>
    </>
  );
}
