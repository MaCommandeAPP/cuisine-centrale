import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { euros, bornesDecade, libelleMois, LIBELLE_ENVOI, COULEUR_ENVOI, EGALIM } from "@/lib/gestion";
import { controlerEnvoi, renvoyerEnvoi } from "@/lib/actions-gestion";

export const dynamic = "force-dynamic";
const jour = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" });
const heure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  await exigerRole("ADMIN");
  const { id } = await params;
  const sp = await searchParams;
  const e = await db.envoiDecade.findUnique({ where: { id: Number(id) || 0 }, include: { site: true, depenses: { orderBy: [{ date: "asc" }, { id: "asc" }] } } });
  if (!e) notFound();
  const tva = e.depenses.reduce((t, d) => t + d.montantHT * d.tauxTva / 100, 0);
  return (
    <>
      <Link href={`/admin/gestion/envois?mois=${e.mois}`}>← Factures des sites</Link>
      <div className="entete-page">
        <div><h2>{e.site.nom} · {e.decade === 1 ? "1re" : `${e.decade}e`} décade de {libelleMois(e.mois).toLowerCase()}</h2>
          <p className="sous">Factures {bornesDecade(e.mois, e.decade).libelle} · envoyées le {heure.format(e.envoyeLe)} · <span className={`badge ${COULEUR_ENVOI[e.statut]}`}>{LIBELLE_ENVOI[e.statut]}</span></p></div>
      </div>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {e.commentaire && <div className={e.statut === "A_CORRIGER" ? "alerte" : "ok"}>Commentaire : {e.commentaire}</div>}
      <div className="tableau"><table className="table-gestion">
        <thead><tr><th>Date</th><th>Fournisseur</th><th>N° facture</th><th>Nature</th><th>Catégorie</th><th>Libellé</th><th>EGalim</th><th className="n">HT</th><th className="n">TVA</th><th className="n">TTC</th></tr></thead>
        <tbody>
          {e.depenses.map((d) => (
            <tr key={d.id}><td>{jour.format(d.date)}</td><td>{d.fournisseur}</td><td>{d.numeroFacture}</td><td>{d.nature === "DENREES" ? "Denrées" : "Frais"}</td><td>{d.categorie}</td><td className="muted">{d.libelle}</td>
              <td>{d.egalim ? EGALIM.find((x) => x.code === d.egalim)?.libelle.split(" (")[0] : ""}</td>
              <td className="n">{euros(d.montantHT, 2)}</td><td className="n">{d.tauxTva.toLocaleString("fr-FR")} %</td><td className="n">{euros(d.montantHT * (1 + d.tauxTva / 100), 2)}</td></tr>
          ))}
          {!e.depenses.length && <tr><td colSpan={10} className="muted">Aucune facture sur cette décade (envoi « néant »).</td></tr>}
        </tbody>
        <tfoot><tr><td colSpan={7}>Total ({e.depenses.length} facture{e.depenses.length > 1 ? "s" : ""})</td><td className="n">{euros(e.totalHT, 2)}</td><td className="n">{euros(tva, 2)}</td><td className="n">{euros(e.totalTTC, 2)}</td></tr></tfoot>
      </table></div>
      {e.statut === "ENVOYE" && (
        <form action={controlerEnvoi} className="carte ligne">
          <input type="hidden" name="id" value={e.id} />
          <label className="champ large">Commentaire pour le site<input name="commentaire" placeholder="Obligatoire pour un renvoi : facture manquante, montant erroné…" /></label>
          <button>Marquer contrôlée</button>
          <button formAction={renvoyerEnvoi} className="second">Renvoyer pour correction</button>
        </form>
      )}
    </>
  );
}
