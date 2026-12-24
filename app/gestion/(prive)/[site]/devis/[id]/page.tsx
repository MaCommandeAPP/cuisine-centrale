import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { exigerSiteGestion, euros } from "@/lib/gestion";
import { changerStatutDevis, dupliquerDevis, facturerDevis, supprimerDevis } from "@/lib/actions-devis";
import { COULEUR_STATUT_DEVIS, LIBELLE_STATUT_DEVIS, quantiteEnClair, statutAffiche, totauxDevis } from "@/lib/devis";
import { rubriquesRemplies } from "@/lib/prestations";
import { aujourdhuiISO, FUSEAU } from "@/lib/dates";
import { parametresCuisine } from "@/lib/parametres";
import { adresseLogo } from "@/lib/logo";
import BoutonImprimer from "@/components/BoutonImprimer";

export const dynamic = "force-dynamic";
const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" });
const jour = new Intl.DateTimeFormat("fr-FR", { timeZone: FUSEAU });
const nombre = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

export default async function Page({ params, searchParams }: { params: Promise<{ site: string; id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { site: sid, id } = await params;
  const { site } = await exigerSiteGestion(Number(sid) || 0, "devis");
  const sp = await searchParams;
  const d = await db.devis.findFirst({ where: { id: Number(id) || 0, siteId: site.id }, include: { lignes: { orderBy: { ordre: "asc" } }, facture: true } });
  if (!d) notFound();
  const [logo, cuisine] = await Promise.all([adresseLogo(), site.accesCuisineCentrale ? parametresCuisine(site.id) : null]);
  const s = statutAffiche(d, aujourdhuiISO()), t = totauxDevis(d.lignes, d.remise, d.acompte), b = `/gestion/${site.id}/devis`;
  const ids = <><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="devisId" value={d.id} /></>;
  const passer = (statut: string, libelle: string, classe?: string) => <form action={changerStatutDevis}>{ids}<input type="hidden" name="statut" value={statut} /><button className={classe}>{libelle}</button></form>;
  const adresse = site.adresse ?? cuisine?.adresse;
  return (
    <>
      <div className="no-print">
        <p><Link href={b}>← Devis</Link></p>
        <div className="entete-page">
          <h2>Devis {d.numero} <span className={`badge ${COULEUR_STATUT_DEVIS[s]}`}>{LIBELLE_STATUT_DEVIS[s]}</span></h2>
          <div className="ligne" style={{ margin: 0 }}>
            <BoutonImprimer libelle="Imprimer / PDF" principal />
            {d.statut === "BROUILLON" && <Link className="bouton second" href={`${b}/${d.id}/modifier`}>Modifier</Link>}
            {d.statut === "ENVOYE" && passer("BROUILLON", "Modifier", "second")}
            <form action={dupliquerDevis}>{ids}<button className="second">Dupliquer</button></form>
          </div>
        </div>
        {sp.erreur && <div className="erreur">{sp.erreur}</div>}
        {sp.ok === "enregistre" && <div className="ok">Devis enregistré.</div>}
        {sp.ok === "statut" && <div className="ok">Statut mis à jour.</div>}
        <section className="carte suivi-devis">
          {d.statut === "BROUILLON" && <>
            <p>Imprimez le devis ou enregistrez-le en PDF, envoyez-le à votre client, puis marquez-le envoyé pour suivre sa réponse.</p>
            <div className="ligne">{passer("ENVOYE", "Marquer comme envoyé")}{!d.envoyeLe && <form action={supprimerDevis}>{ids}<button className="lien-bouton danger">Supprimer ce brouillon</button></form>}</div>
          </>}
          {d.statut === "ENVOYE" && <>
            <p>{s === "EXPIRE" ? <>Sans réponse, et la validité est passée depuis le {fmt.format(d.validite)}. Relancez le client, ou cliquez sur « Modifier » pour prolonger la date.</> : <>Envoyé le {jour.format(d.envoyeLe!)}, valable jusqu&apos;au {fmt.format(d.validite)}.</>}</p>
            <form action={changerStatutDevis} className="ligne">{ids}
              <label className="champ">Signataire, ou motif du refus<input name="reponse" placeholder="facultatif" /></label>
              <button name="statut" value="ACCEPTE">Accepté</button><button name="statut" value="REFUSE" className="second">Refusé</button>
            </form>
          </>}
          {(d.statut === "ACCEPTE" || d.statut === "REFUSE") && <>
            <p>{LIBELLE_STATUT_DEVIS[d.statut]} le {jour.format(d.reponduLe!)}{d.reponse ? ` : ${d.reponse}` : ""}.</p>
            {d.facture ? <p>Facture préparée : <Link href={`/gestion/${site.id}/factures/${d.facture.id}`}><strong>{d.facture.numero ?? "brouillon à vérifier et à émettre"}</strong></Link></p> : (
              <div className="ligne">
                {d.statut === "ACCEPTE" && site.modules.includes("factures") && <form action={facturerDevis}>{ids}<button>Préparer la facture</button></form>}
                {passer("ENVOYE", "Annuler cette réponse", "second")}
              </div>
            )}
            {d.statut === "ACCEPTE" && !d.facture && d.etablissementId && site.modules.includes("factures") && <p className="muted">Si ce client passe ses commandes de repas dans l&apos;application, elles sont déjà facturées chaque mois : ne préparez pas de facture ici pour ces repas.</p>}
          </>}
        </section>
      </div>

      <article className="facture devis">
        <header className="facture-tete">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo && <img src={logo} alt="" className="facture-logo" />}
            <strong className="facture-emetteur">{site.raisonSociale ?? site.nom}</strong>
            {adresse && <div>{adresse}</div>}
            {cuisine?.telephone && <div>Tél. {cuisine.telephone}</div>}
            {site.siret && <div>SIRET {site.siret}</div>}
            {site.tvaIntra && <div>TVA intracommunautaire {site.tvaIntra}</div>}
          </div>
          <div className="facture-titre">
            <h1>Devis</h1>
            <div>N° <strong>{d.numero}</strong></div>
            <div>Date : {fmt.format(d.date)}</div>
            <div>Valable jusqu&apos;au {fmt.format(d.validite)}</div>
          </div>
        </header>
        <div className="facture-client">
          <span className="muted">Client</span>
          <strong>{d.clientNom}</strong>
          {d.clientContact && <div>À l&apos;attention de {d.clientContact}</div>}
          {d.clientAdresse && <div>{d.clientAdresse}</div>}
          {d.clientSiret && <div>SIRET {d.clientSiret}</div>}
          {d.clientTva && <div>TVA {d.clientTva}</div>}
        </div>
        {d.objet && <p><strong>Objet :</strong> {d.objet}</p>}
        {d.periode && <p><strong>Prestation :</strong> {d.periode}</p>}
        <div className="cadre-lignes"><table className="facture-lignes" data-tableau="defile">
          <thead><tr><th>Désignation</th><th className="n">Quantité</th><th className="n">Prix unitaire HT</th><th className="n">TVA</th><th className="n">Total HT</th></tr></thead>
          <tbody>{d.lignes.map((l) => (
            <tr key={l.id}><td>{l.designation}{rubriquesRemplies(l.menu).map((x) => <div key={x.titre} className="menu-devis"><span>{x.titre} :</span> {x.plats.map((y) => y.nom).join(", ")}</div>)}</td><td className="n">{quantiteEnClair(l.quantite, l.unite)}</td><td className="n">{euros(l.prixHT, Number.isInteger(Math.round(l.prixHT * 1e6) / 1e4) ? 2 : 4)}</td><td className="n">{nombre(l.tauxTva)} %</td><td className="n">{euros(l.quantite * l.prixHT, 2)}</td></tr>
          ))}</tbody>
        </table></div>
        <div className="facture-totaux">
          <table><tbody>
            {t.montantRemise > 0 && <><tr><td>Total HT avant remise</td><td className="n">{euros(t.brut, 2)}</td></tr><tr><td>Remise {nombre(d.remise)} %</td><td className="n">- {euros(t.montantRemise, 2)}</td></tr></>}
            <tr><td>Total HT</td><td className="n">{euros(t.ht, 2)}</td></tr>
            {t.ventilation.map((v) => <tr key={v.taux}><td>TVA {nombre(v.taux)} % sur {euros(v.base, 2)}</td><td className="n">{euros(v.tva, 2)}</td></tr>)}
            <tr className="fort"><td>Total TTC</td><td className="n">{euros(t.ttc, 2)}</td></tr>
            {t.montantAcompte > 0 && <tr><td>Acompte à la commande ({nombre(d.acompte)} %)</td><td className="n">{euros(t.montantAcompte, 2)}</td></tr>}
          </tbody></table>
        </div>
        <footer className="facture-pied devis-pied">
          <div>
            {d.conditions && <p className="devis-conditions">{d.conditions}</p>}
            <p>Paiement à {site.delaiPaiement} jours à réception de la facture{site.iban ? ` par virement · IBAN ${site.iban}` : ""}.</p>
          </div>
          <div className="devis-accord"><strong>Bon pour accord</strong><span>Date, nom, signature et cachet du client</span></div>
        </footer>
      </article>
    </>
  );
}
