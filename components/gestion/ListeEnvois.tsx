import Link from "next/link";
import type { UtilisateurConnecte } from "@/lib/auth";
import { db } from "@/lib/db";
import { moisValide, moisSuivant, libelleMois, euros, DECADES, bornesDecade, decadeTerminee, LIBELLE_ENVOI, COULEUR_ENVOI } from "@/lib/gestion";

export const dynamic = "force-dynamic";
const fmt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

// Envois des factures fournisseurs par décade : tous les sites (administrateur) ou ceux du secteur (directeur)
export default async function ListeEnvois({ u, permis = null, base: b, sp }: { u: UtilisateurConnecte; permis?: number[] | null; base: string; sp: { mois?: string; ok?: string } }) {
  const directeur = u.role === "DIRECTEUR";
  const mois = moisValide(sp.mois);
  const [sites, envois] = await Promise.all([
    db.siteGestion.findMany({ where: { actif: true, ...(directeur ? { directeurId: u.id } : permis ? { id: { in: permis } } : {}) }, orderBy: { code: "asc" } }),
    db.envoiDecade.findMany({ where: { mois, ...(directeur ? { site: { directeurId: u.id } } : permis ? { siteId: { in: permis } } : {}) } }),
  ]);
  const recus = envois.filter((e) => e.statut !== "A_CORRIGER");
  const aControler = envois.filter((e) => e.statut === "ENVOYE" || (!directeur && e.statut === "VISE")).length;
  const manquants = sites.reduce((n, s) => n + DECADES.filter((d) => decadeTerminee(mois, d) && bornesDecade(mois, d).finIncluse >= new Date(s.creeLe.toISOString().slice(0, 10)) && !envois.some((e) => e.siteId === s.id && e.decade === d)).length, 0);
  return (
    <>
      <div className="entete-page">
        <div><h2>Factures fournisseurs des sites</h2>
          <p className="sous">Chaque site envoie ses factures fournisseurs (denrées et frais généraux) à la fin de chaque décade : du 1er au 10, du 11 au 20, du 21 à la fin du mois. {directeur ? "Visez chaque envoi de vos sites (il part ensuite au contrôle du siège) ou renvoyez-le pour correction." : "Les envois des sites rattachés à un directeur sont d'abord visés par lui. Contrôlez chaque envoi ou renvoyez-le au site pour correction."}</p></div>
        {!directeur && <a className="bouton second" href={`${b}/export?mois=${mois}`}>Exporter le mois (CSV)</a>}
      </div>
      <div className="ligne">
        <Link className="bouton second" href={`${b}?mois=${moisSuivant(mois, -1)}`} aria-label="Mois précédent">←</Link><strong>{libelleMois(mois)}</strong><Link className="bouton second" href={`${b}?mois=${moisSuivant(mois)}`} aria-label="Mois suivant">→</Link>
        <span style={{ flex: 1 }} />
        <span>À contrôler : <strong>{aControler}</strong></span><span>Envois manquants : <strong className={manquants ? "texte-alerte" : ""}>{manquants}</strong></span>
        <span>Reçu : <strong>{euros(recus.reduce((t, e) => t + e.totalTTC, 0), 2)} TTC</strong></span>
      </div>
      {sp.ok && <div className="ok">Envoi traité.</div>}
      <div className="tableau"><table className="table-gestion table-envois">
        <thead><tr><th>Site</th>{DECADES.map((d) => <th key={d}>{d === 1 ? "1re" : `${d}e`} décade <span className="muted">({bornesDecade(mois, d).libelle})</span></th>)}<th className="n">Total TTC reçu</th></tr></thead>
        <tbody>
          {sites.map((s) => {
            const es = envois.filter((e) => e.siteId === s.id);
            return (
              <tr key={s.id}>
                <td><strong>{s.nom}</strong><div className="muted">{s.code}</div></td>
                {DECADES.map((d) => {
                  const e = es.find((x) => x.decade === d);
                  const avantCreation = bornesDecade(mois, d).finIncluse < new Date(s.creeLe.toISOString().slice(0, 10));
                  return (
                    <td key={d}>
                      {e ? <Link href={`${b}/${e.id}`} className="cellule-envoi"><span className={`badge ${COULEUR_ENVOI[e.statut]}`}>{LIBELLE_ENVOI[e.statut]}</span> {e.nbFactures} fact. · {euros(e.totalTTC, 2)}<div className="muted">{fmt.format(e.envoyeLe)}</div></Link>
                        : avantCreation ? <span className="muted">—</span>
                        : decadeTerminee(mois, d) ? <span className="badge rouge">Non envoyée</span> : <span className="muted">En cours</span>}
                    </td>
                  );
                })}
                <td className="n">{euros(es.filter((e) => e.statut !== "A_CORRIGER").reduce((t, e) => t + e.totalTTC, 0), 2)}</td>
              </tr>
            );
          })}
          {!sites.length && <tr><td colSpan={5} className="muted">Aucun site actif.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
