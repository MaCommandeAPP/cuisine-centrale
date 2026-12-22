import Link from "next/link";
import type { SiteGestion } from "@prisma/client";
import { db } from "@/lib/db";
import { COULEUR_ENVOI, depensesDesMois, euros, libelleMois, moisSuivant, referentielsGestion, type Analyse } from "@/lib/gestion";
import { tableauDenrees } from "@/lib/compte-calcul";
import { changerFamilleAchat, supprimerDepense } from "@/lib/actions-gestion";
import Kpi from "./Kpi";
import ListeCessions from "./ListeCessions";

const jour = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const ETAT: Record<string, string> = { ENVOYE: "À contrôler", VISE: "Visée", CONTROLE: "Contrôlée", A_CORRIGER: "À corriger" };
const entier = (n: number) => (Math.abs(n) < 0.5 ? "—" : euros(n));
const montant = (n: number) => (Math.abs(n) < 0.005 ? "—" : euros(n, 2));

/** Denrées d'un mois : stock, achats, cessions et consommation par famille, puis les pièces. */
export default async function DetailDenrees({ site, a, onglet: demande, ouvert, modifiable }: { site: SiteGestion; a: Analyse; onglet?: string; ouvert: (module: string) => boolean; modifiable: boolean }) {
  const mois = a.mois[0], avant = moisSuivant(mois, -1), b = `/gestion/${site.id}`;
  const [{ familles }, achats, inventaires, nbCessions] = await Promise.all([
    referentielsGestion(),
    db.depense.findMany({ where: { siteId: site.id, nature: "DENREES", ...depensesDesMois([mois]) }, include: { envoi: { select: { statut: true } } }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
    db.inventaire.findMany({ where: { siteId: site.id, mois: { in: [avant, mois] } }, include: { lignes: true } }),
    db.cession.count({ where: { mois, nature: "DENREES", OR: [{ deSiteId: site.id }, { versSiteId: site.id }] } }),
  ]);
  const inv = (m: string) => inventaires.find((i) => i.mois === m) ?? null, debut = inv(avant), fin = inv(mois);
  const { lignes, total } = tableauDenrees({ familles, achats, cessions: a.cessions.filter((c) => c.nature === "DENREES"), debut, fin, jours: a.jours });
  const cible = site.coutDenreeCible, budget = cible ? cible * a.repas : null, marge = budget === null ? null : budget - a.denrees;
  const manquants = [!debut && avant, !fin && mois].filter(Boolean) as string[];
  const parFournisseur = [...Map.groupBy(achats, (d) => d.fournisseur ?? "Sans fournisseur")].map(([nom, l]) => ({ nom, nb: l.length, ht: l.reduce((t, d) => t + d.montantHT, 0) })).sort((x, y) => y.ht - x.ht);
  const ONGLETS = [{ cle: "achats", titre: "Achats", nb: achats.length }, { cle: "cessions", titre: "Cessions", nb: nbCessions }, { cle: "fournisseurs", titre: "Par fournisseur", nb: parFournisseur.length }];
  const onglet = ONGLETS.find((o) => o.cle === demande)?.cle ?? "achats";
  const jours = (n: number | null) => (n === null ? "—" : n.toLocaleString("fr-FR", { maximumFractionDigits: 1 }));
  return (
    <>
      <div className="gs-kpis cm-kpis">
        <Kpi titre="Consommation" valeur={euros(a.denrees)} detail={a.stockComplet ? "stock compris" : "sans variation de stock"} />
        <Kpi titre="Coût par repas" valeur={a.denreeRepas === null ? "—" : euros(a.denreeRepas, 2)} detail={cible ? `objectif ${euros(cible, 2)}` : undefined} ton={cible && a.denreeRepas !== null ? (a.denreeRepas > cible ? "alerte" : "bon") : undefined} />
        <Kpi titre={marge !== null && marge < 0 ? "Dépassement" : "Marge sur objectif"} valeur={marge === null || !a.repas ? "—" : euros(Math.abs(marge))} detail={budget === null ? "objectif à fixer dans les réglages" : `budget ${euros(budget)}`} ton={marge === null || !a.repas ? undefined : marge < 0 ? "alerte" : "bon"} />
        <Kpi titre="Jours de stock" valeur={jours(total.joursStock)} detail="au rythme du mois" />
      </div>
      {manquants.length > 0 && <div className="alerte"><span>Inventaire manquant : {manquants.map((m, i) => <span key={m}>{i > 0 && " et "}<Link href={`${b}/stocks?mois=${m}`}>fin {libelleMois(m).toLowerCase()}</Link></span>)}. La consommation ne tient compte que des achats et des cessions.</span></div>}
      <div className="tableau"><table className="table-gestion cm-familles">
        <thead><tr><th>Famille</th><th className="n">Stock début</th><th className="n">Achats</th><th className="n">Cessions</th><th className="n">Stock fin</th><th className="n">Consommé</th><th className="n" title="Jours de stock au rythme du mois">Jours</th><th className="n">€ / repas</th></tr></thead>
        <tbody>
          {lignes.map((l) => <tr key={l.famille}><td><strong>{l.famille}</strong>{!familles.includes(l.famille) && achats.some((d) => d.categorie === l.famille) && <small>famille à préciser</small>}</td><td className="n">{entier(l.stockDebut)}</td><td className="n">{entier(l.achats)}</td><td className="n">{entier(l.cessions)}</td><td className="n">{entier(l.stockFin)}</td><td className="n"><strong>{entier(l.consomme)}</strong></td><td className="n">{jours(l.joursStock)}</td><td className="n">{a.repas ? montant(l.consomme / a.repas) : "—"}</td></tr>)}
          {!lignes.length && <tr><td colSpan={8} className="muted">Aucun achat ni stock en {libelleMois(mois).toLowerCase()}.</td></tr>}
        </tbody>
        {lignes.length > 0 && <tfoot><tr><td>Total</td><td className="n">{entier(total.stockDebut)}</td><td className="n">{entier(total.achats)}</td><td className="n">{entier(total.cessions)}</td><td className="n">{entier(total.stockFin)}</td><td className="n">{entier(total.consomme)}</td><td className="n">{jours(total.joursStock)}</td><td className="n">{a.repas ? montant(total.consomme / a.repas) : "—"}</td></tr></tfoot>}
      </table></div>
      {lignes.some((l) => l.famille.startsWith("Stock non réparti")) && <p className="muted">Pour répartir le stock par famille, faites l&apos;inventaire produit par produit au début et à la fin du mois.</p>}
      <nav className="onglets" aria-label="Denrées">{ONGLETS.map((o) => <Link key={o.cle} href={`${b}/compte?mois=${mois}&poste=DENREES&onglet=${o.cle}`} className={`onglet${o.cle === onglet ? " actif" : ""}`} aria-current={o.cle === onglet ? "page" : undefined}>{o.titre}<span className="compte">{o.nb}</span></Link>)}</nav>
      {onglet === "achats" && (
        <div className="tableau"><table className="table-gestion">
          <thead><tr><th>Date</th><th>Fournisseur</th><th>Famille</th><th>Facture</th><th className="n">HT</th><th>État</th>{modifiable && <th></th>}</tr></thead>
          <tbody>
            {achats.map((d) => {
              const statut = d.envoi?.statut, caches = <><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="id" value={d.id} /><input type="hidden" name="retour" value="compte" /></>;
              return (
                <tr key={d.id}><td>{jour.format(d.date)}</td><td><strong>{d.fournisseur}</strong>{d.libelle && <small>{d.libelle}</small>}</td>
                  <td>{modifiable && !familles.includes(d.categorie) ? <form action={changerFamilleAchat} className="cm-classer">{caches}<select name="categorie" required defaultValue="" aria-label={`Famille de l'achat ${d.numeroFacture ?? d.id}`}><option value="" disabled>{d.categorie} : à préciser</option>{familles.map((x) => <option key={x}>{x}</option>)}</select><button className="second">OK</button></form> : d.categorie}</td>
                  <td>{d.numeroFacture}</td><td className="n">{euros(d.montantHT, 2)}</td><td><span className={`badge ${statut ? COULEUR_ENVOI[statut] : "gris"}`}>{statut ? ETAT[statut] : "À envoyer"}</span></td>
                  {modifiable && <td>{(!statut || statut === "A_CORRIGER") && <form action={supprimerDepense}>{caches}<button className="lien-bouton danger">Supprimer</button></form>}</td>}</tr>
              );
            })}
            {!achats.length && <tr><td colSpan={7} className="muted">Aucun achat en {libelleMois(mois).toLowerCase()}.</td></tr>}
          </tbody>
        </table></div>
      )}
      {onglet === "cessions" && <ListeCessions siteId={site.id} mois={mois} poste="DENREES" ouvert={ouvert} />}
      {onglet === "fournisseurs" && (
        <div className="tableau"><table className="table-gestion">
          <thead><tr><th>Fournisseur</th><th className="n">Achats</th><th className="n">HT</th><th className="n">Part</th></tr></thead>
          <tbody>{parFournisseur.map((f) => <tr key={f.nom}><td>{f.nom}</td><td className="n">{f.nb}</td><td className="n">{euros(f.ht, 2)}</td><td className="n">{total.achats ? `${Math.round((f.ht / total.achats) * 100)} %` : "—"}</td></tr>)}
            {!parFournisseur.length && <tr><td colSpan={4} className="muted">Aucun achat.</td></tr>}</tbody>
        </table></div>
      )}
    </>
  );
}
