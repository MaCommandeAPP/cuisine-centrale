import Link from "next/link";
import { notFound } from "next/navigation";
import type { UtilisateurConnecte } from "@/lib/auth";
import { db } from "@/lib/db";
import { euros, bornesDecade, libelleMois, LIBELLE_ENVOI, COULEUR_ENVOI, EGALIM } from "@/lib/gestion";
import { ecartMission, heuresMission } from "@/lib/compte-calcul";
import { controlerEnvoi, renvoyerEnvoi } from "@/lib/actions-gestion";

const heures = (n: number) => `${n.toLocaleString("fr-FR")} h`;
export const dynamic = "force-dynamic";
const jour = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" });
const heure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });

export default async function DetailEnvoi({ u, permis = null, base, id, sp }: { u: UtilisateurConnecte; permis?: number[] | null; base: string; id: string; sp: { erreur?: string } }) {
  const directeur = u.role === "DIRECTEUR";
  const e = await db.envoiDecade.findFirst({ where: { id: Number(id) || 0, ...(directeur ? { site: { directeurId: u.id } } : permis ? { siteId: { in: permis } } : {}) }, include: { site: true, depenses: { include: { missions: true }, orderBy: [{ date: "asc" }, { id: "asc" }] } } });
  if (!e) notFound();
  const tva = e.depenses.reduce((t, d) => t + d.montantHT * d.tauxTva / 100, 0);
  return (
    <>
      <Link href={`${base}?mois=${e.mois}`}>← Factures des sites</Link>
      <div className="entete-page">
        <div><h2>{e.site.nom} · {e.decade === 1 ? "1re" : `${e.decade}e`} décade de {libelleMois(e.mois).toLowerCase()}</h2>
          <p className="sous">Factures {bornesDecade(e.mois, e.decade).libelle} · envoyées le {heure.format(e.envoyeLe)} · <span className={`badge ${COULEUR_ENVOI[e.statut]}`}>{LIBELLE_ENVOI[e.statut]}</span>{e.viseLe && <> · visée par {e.visePar} le {heure.format(e.viseLe)}</>}</p></div>
      </div>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {e.commentaire && <div className={e.statut === "A_CORRIGER" ? "alerte" : "ok"}>Commentaire : {e.commentaire}</div>}
      <div className="tableau"><table className="table-gestion">
        <thead><tr><th>Date</th><th>Fournisseur</th><th>N° facture</th><th>Nature</th><th>Catégorie</th><th>Libellé</th><th>EGalim</th><th className="n">HT</th><th className="n">TVA</th><th className="n">TTC</th></tr></thead>
        <tbody>
          {e.depenses.map((d) => (
            <tr key={d.id}><td>{jour.format(d.date)}</td><td>{d.fournisseur}</td><td>{d.pieceId ? <a href={`/pieces/${d.pieceId}`} target="_blank" rel="noreferrer">{d.numeroFacture ?? "Ouvrir"}</a> : d.numeroFacture}</td><td>{d.nature === "DENREES" ? "Denrées" : "Frais"}</td><td>{d.categorie}</td><td className="muted">{d.libelle}{d.missions.filter((m) => ecartMission(m) !== 0).map((m) => <div key={m.id} className="depasse">{m.nom} : {heures(heuresMission(m))} facturées pour {heures(m.heuresPrevues)} prévues{m.ecartAccepte ? " (accepté par le site)" : ""}</div>)}</td>
              <td>{d.egalim ? EGALIM.find((x) => x.code === d.egalim)?.libelle.split(" (")[0] : ""}</td>
              <td className="n">{euros(d.montantHT, 2)}</td><td className="n">{d.tauxTva.toLocaleString("fr-FR")} %</td><td className="n">{euros(d.montantHT * (1 + d.tauxTva / 100), 2)}</td></tr>
          ))}
          {!e.depenses.length && <tr><td colSpan={10} className="muted">Aucune facture sur cette décade (envoi « néant »).</td></tr>}
        </tbody>
        <tfoot><tr><td colSpan={7}>Total ({e.depenses.length} facture{e.depenses.length > 1 ? "s" : ""})</td><td className="n">{euros(e.totalHT, 2)}</td><td className="n">{euros(tva, 2)}</td><td className="n">{euros(e.totalTTC, 2)}</td></tr></tfoot>
      </table></div>
      {(e.statut === "ENVOYE" || (!directeur && e.statut === "VISE")) && (
        <form action={controlerEnvoi} className="carte ligne">
          <input type="hidden" name="id" value={e.id} /><input type="hidden" name="retour" value={base} />
          <label className="champ large">Commentaire pour le site<input name="commentaire" placeholder="Obligatoire pour un renvoi : facture manquante, montant erroné…" /></label>
          <button>{directeur ? "Viser et transmettre au siège" : "Marquer contrôlée"}</button>
          <button formAction={renvoyerEnvoi} className="second">Renvoyer pour correction</button>
        </form>
      )}
    </>
  );
}
