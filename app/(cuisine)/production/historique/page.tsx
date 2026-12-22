import { exigerDroit } from "@/lib/auth";
import { codesClients, filtrePlans } from "@/lib/contexte";
import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate, formatDateHeure, versDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ du?: string; au?: string }> }) {
  const u = await exigerDroit("production");
  const fPlans = filtrePlans(await codesClients(u));
  const { du, au } = await searchParams;
  const plans = await db.planProduction.findMany({
    where: { ...fPlans, date: { ...(du ? { gte: versDate(du) } : {}), ...(au ? { lte: versDate(au) } : {}) } },
    orderBy: [{ date: "desc" }, { repas: "asc" }, { version: "desc" }], take: 300, include: { auteur: true },
  });
  const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  return (
    <>
      <h2>Plans de production enregistrés</h2>
      <p className="sous">Chaque plan est conservé tel qu'il a été calculé, même si les recettes ou les commandes ont changé depuis.</p>
      <form className="ligne">
        <label className="champ">Du<input type="date" name="du" defaultValue={du} /></label>
        <label className="champ">Au<input type="date" name="au" defaultValue={au} /></label>
        <button className="second">Filtrer</button>
        <Link className="bouton second" href="/production">Retour au plan du jour</Link>
      </form>
      {plans.length === 0 ? <div className="carte">Aucun plan enregistré pour cette période. Utilisez « Enregistrer ce plan » sur la page Plan de production.</div> : (
        <div className="tableau"><table>
          <thead><tr><th>Jour de service</th><th>Repas</th><th className="n">Version</th><th className="n">Repas</th><th className="n">Achats</th><th>Enregistré le</th><th>Par</th><th>Commentaire</th><th></th></tr></thead>
          <tbody>{plans.map((p) => (
            <tr key={p.id}>
              <td>{formatDate(p.date)}{(p.donnees as { base?: string }).base === "previ" && <> <span className="badge violet">prévisionnel</span></>}</td><td>{p.repas === "MIDI" ? "Midi" : "Soir"}</td><td className="n">{p.version}</td>
              <td className="n">{p.totalRepas.toLocaleString("fr-FR")}</td><td className="n">{eur.format(p.coutAchats)}</td>
              <td>{formatDateHeure(p.creeLe)}</td><td>{p.auteur?.nom ?? "—"}</td><td className="muted">{p.commentaire}</td>
              <td><Link href={`/production/historique/${p.id}`}>Ouvrir</Link></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
