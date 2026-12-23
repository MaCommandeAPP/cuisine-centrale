import Link from "next/link";
import { db } from "@/lib/db";
import { exigerSiteGestion, euros, pct } from "@/lib/gestion";
import { aujourdhuiISO } from "@/lib/dates";
import { COULEUR_STATUT_DEVIS, LIBELLE_STATUT_DEVIS, statutAffiche, totauxDevis } from "@/lib/devis";
import Kpi from "@/components/gestion/Kpi";

export const dynamic = "force-dynamic";
const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" });

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ annee?: string; statut?: string; q?: string; ok?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "devis");
  const sp = await searchParams;
  const auj = aujourdhuiISO(), annee = Number(sp.annee) || Number(auj.slice(0, 4)), q = (sp.q ?? "").trim();
  const devis = await db.devis.findMany({
    where: { siteId: site.id, date: { gte: new Date(Date.UTC(annee, 0, 1)), lt: new Date(Date.UTC(annee + 1, 0, 1)) } },
    include: { lignes: true, facture: { select: { id: true, numero: true } } }, orderBy: [{ date: "desc" }, { id: "desc" }],
  });
  const tous = devis.map((d) => ({ ...d, s: statutAffiche(d, auj), t: totauxDevis(d.lignes, d.remise) }));
  const total = (...s: string[]) => tous.filter((d) => s.includes(d.s)).reduce((n, d) => n + d.t.ht, 0);
  const nb = (...s: string[]) => tous.filter((d) => s.includes(d.s)).length;
  const reponses = nb("ACCEPTE", "REFUSE");
  const contient = (v: string | null) => !!v && v.toLocaleLowerCase("fr").includes(q.toLocaleLowerCase("fr"));
  const liste = tous.filter((d) => (!sp.statut || d.s === sp.statut) && (!q || [d.numero, d.clientNom, d.objet].some(contient)));
  const b = `/gestion/${site.id}/devis`;
  const lien = (x: { statut?: string; annee?: number }) => `${b}?${new URLSearchParams({ annee: String(x.annee ?? annee), ...(x.statut ? { statut: x.statut } : {}), ...(q ? { q } : {}) })}`;
  return (
    <>
      <div className="entete-page"><h2>Devis</h2><Link className="bouton" href={`${b}/nouveau`}>Nouveau devis</Link></div>
      {sp.ok === "supprime" && <div className="ok">Devis supprimé.</div>}
      {!site.siret && <div className="alerte">La raison sociale, le SIRET et le numéro de TVA s&apos;impriment sur les devis : complétez-les dans <Link href={`/gestion/${site.id}/reglages`}>Réglages du site</Link>.</div>}
      <div className="gs-kpis">
        <Kpi titre="En attente de réponse" valeur={euros(total("ENVOYE"))} detail={`${nb("ENVOYE")} devis, HT`} />
        <Kpi titre="Acceptés" valeur={euros(total("ACCEPTE"))} detail={`${nb("ACCEPTE")} devis, HT`} ton="bon" />
        <Kpi titre="Taux d'acceptation" valeur={pct(reponses ? (nb("ACCEPTE") / reponses) * 100 : null)} detail={`sur ${reponses} réponse${reponses > 1 ? "s" : ""}`} />
        <Kpi titre="Expirés, à relancer" valeur={String(nb("EXPIRE"))} detail={`${euros(total("EXPIRE"))} HT`} ton={nb("EXPIRE") ? "alerte" : undefined} />
      </div>
      <div className="ligne filtres-devis">
        <Link className="bouton second" href={lien({ annee: annee - 1, statut: sp.statut })}>← {annee - 1}</Link><strong>{annee}</strong><Link className="bouton second" href={lien({ annee: annee + 1, statut: sp.statut })}>{annee + 1} →</Link>
        <form className="ligne" style={{ margin: 0 }}>
          <input type="hidden" name="annee" value={annee} />
          <select name="statut" defaultValue={sp.statut ?? ""} aria-label="Statut"><option value="">Tous les statuts</option>{Object.entries(LIBELLE_STATUT_DEVIS).map(([c, l]) => <option key={c} value={c}>{l} ({nb(c)})</option>)}</select>
          <input name="q" type="search" defaultValue={q} placeholder="Client, numéro, objet" aria-label="Rechercher un devis" />
          <button className="second">Filtrer</button>
          {(sp.statut || q) && <Link href={`${b}?annee=${annee}`}>Tout afficher</Link>}
        </form>
      </div>
      <div className="tableau"><table className="table-gestion">
        <thead><tr><th>Numéro</th><th>Date</th><th>Client</th><th>Objet</th><th>Valable jusqu&apos;au</th><th className="n">HT</th><th className="n">TTC</th><th>Statut</th></tr></thead>
        <tbody>
          {liste.map((d) => (
            <tr key={d.id}>
              <td><Link href={`${b}/${d.id}`}><strong className="numero-devis">{d.numero}</strong></Link></td>
              <td>{fmt.format(d.date)}</td><td>{d.clientNom}</td><td className="muted">{d.objet}</td><td>{fmt.format(d.validite)}</td>
              <td className="n">{euros(d.t.ht, 2)}</td><td className="n">{euros(d.t.ttc, 2)}</td>
              <td><span className={`badge ${COULEUR_STATUT_DEVIS[d.s]}`}>{LIBELLE_STATUT_DEVIS[d.s]}</span>{d.facture && <> <span className="badge violet">{d.facture.numero ? "facturé" : "facture à émettre"}</span></>}</td>
            </tr>
          ))}
          {!liste.length && <tr><td colSpan={8} className="muted">{tous.length ? "Aucun devis ne correspond." : <>Aucun devis en {annee}. <Link href={`${b}/nouveau`}>Créer un devis</Link></>}</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
