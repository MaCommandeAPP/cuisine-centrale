import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerEspaceHaccp, parametresHaccp } from "@/lib/haccp";
import { db } from "@/lib/db";
import { aujourdhuiISO, versDate, versISO, ajouterJours, formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";
const h = (d: Date | null) => (d ? d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }) : "—");

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<{ du?: string; au?: string }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  if (!ctx.cuisine) redirect(`/haccp/${ctx.espace}`);
  const sp = await searchParams;
  const iso = (s?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s ?? "") ? s! : null);
  const au = iso(sp.au) ?? aujourdhuiISO();
  const du = iso(sp.du) ?? versISO(ajouterJours(versDate(au), -7));
  const p = await parametresHaccp(ctx.espace);
  const tournees = await db.tourneeJour.findMany({
    where: { date: { gte: versDate(du), lte: versDate(au) } },
    include: { tournee: true, chauffeur: true, vehicule: true, arrets: { include: { etablissement: true }, orderBy: { ordre: "asc" } } },
    orderBy: [{ date: "desc" }, { heureDepart: "asc" }],
  });
  const arrets = tournees.flatMap((t) => t.arrets.filter((a) => a.livreLe));
  const mesures = arrets.filter((a) => a.temperature !== null);
  const nc = mesures.filter((a) => a.temperature! > p.tLivraisonMax).length;
  return (
    <>
      <h2>Températures de livraison (liaison froide)</h2>
      <p className="sous">Températures saisies par les chauffeurs sur leur téléphone au départ (caisson) et à chaque livraison. Seuil : {p.tLivraisonMax} °C maximum. Une livraison au-dessus du seuil ouvre une non-conformité.</p>
      <form className="ligne no-print">
        <label className="champ">Du<input type="date" name="du" defaultValue={du} /></label>
        <label className="champ">Au<input type="date" name="au" defaultValue={au} /></label>
        <button className="second">Afficher</button>
      </form>
      <div className="kpis">
        <div className="kpi"><span>Livraisons</span><strong>{arrets.length}</strong></div>
        <div className="kpi"><span>Températures relevées</span><strong>{mesures.length}</strong></div>
        <div className="kpi"><span>Au-dessus de {p.tLivraisonMax} °C</span><strong style={{ color: nc ? "var(--rouge, #b91c1c)" : undefined }}>{nc}</strong></div>
      </div>
      {tournees.map((t) => (
        <div key={t.id} className="carte">
          <div className="entete-menu">
            <strong>{formatDate(t.date)} · {t.tournee.nom}</strong>
            <span className="muted">{t.chauffeur?.nom ?? "sans chauffeur"}{t.vehicule ? ` · ${t.vehicule.nom}` : ""} · départ {t.departLe ? h(t.departLe) : t.heureDepart}
              {" · caisson au départ : "}{t.tempDepart !== null ? <span className={`badge ${t.tempDepart > p.tLivraisonMax ? "rouge" : "vert"}`}>{t.tempDepart} °C</span> : "non relevé"}</span>
          </div>
          <div className="tableau"><table className="table-haccp">
            <thead><tr><th>Établissement</th><th>Livré à</th><th>Température</th><th>Réceptionnaire</th><th>Réserves</th></tr></thead>
            <tbody>{t.arrets.map((a) => (
              <tr key={a.id} className={a.temperature !== null && a.temperature > p.tLivraisonMax ? "nc" : ""}>
                <td>{a.etablissement.nom}</td><td>{h(a.livreLe)}</td>
                <td>{a.temperature !== null ? `${a.temperature} °C` : a.livreLe ? <span className="badge orange">non relevée</span> : "—"}</td>
                <td>{a.receptionnaire}</td><td>{a.reserves}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </div>
      ))}
      {tournees.length === 0 && <p className="muted">Aucune tournée sur cette période. <Link href="/livraisons">Voir les livraisons</Link></p>}
    </>
  );
}
