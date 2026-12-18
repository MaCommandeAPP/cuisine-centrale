import Link from "next/link";
import { db } from "@/lib/db";
import { exigerSiteGestion, euros, moisCourant } from "@/lib/gestion";
import { creerFacture } from "@/lib/actions-gestion";
import { totauxFacture, LIBELLE_TYPE_FACTURE, LIBELLE_STATUT_FACTURE, COULEUR_STATUT_FACTURE } from "@/lib/factures";

export const dynamic = "force-dynamic";
const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" });

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ annee?: string; erreur?: string; ok?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0);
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
      <p className="sous">Factures exceptionnelles (prestation, repas de fête, location…) et refacturation de personnel mis à disposition. Une facture émise reçoit un numéro définitif et ne se modifie plus : pour l'annuler, on établit un avoir.</p>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sp.ok === "supprimee" && <div className="ok">Brouillon supprimé.</div>}
      {!site.siret && <div className="alerte">Complétez la raison sociale, le SIRET et le numéro de TVA dans <Link href={`/gestion/${site.id}/reglages`}>Réglages du site</Link> : ce sont des mentions obligatoires des factures.</div>}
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
