import { exigerDroit } from "@/lib/auth";
import { codesClients, filtrePlans } from "@/lib/contexte";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, formatDateHeure, versISO } from "@/lib/dates";
import PlanProduction from "@/components/PlanProduction";
import BoutonImprimer from "@/components/BoutonImprimer";
import type { Instantane } from "@/lib/production";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ enregistre?: string }> }) {
  const u = await exigerDroit("production");
  const fPlans = filtrePlans(await codesClients(u));
  const { id } = await params;
  const { enregistre } = await searchParams;
  const plan = await db.planProduction.findFirst({ where: { id: Number(id), ...fPlans }, include: { auteur: true } });
  if (!plan) notFound();
  const autres = await db.planProduction.findMany({ where: { date: plan.date, repas: plan.repas, ...fPlans }, orderBy: { version: "asc" } });
  const p = plan.donnees as unknown as Instantane;
  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Plan enregistré · {formatDate(plan.date)} · {plan.repas === "MIDI" ? "midi" : "soir"}</h2>
          <p className="sous">Version {plan.version} · enregistrée le {formatDateHeure(plan.creeLe)} par {plan.auteur?.nom ?? "—"} · {p.nbEtablissements} établissement(s) · environ {p.totalRepas.toLocaleString("fr-FR")} repas{plan.commentaire ? ` · « ${plan.commentaire} »` : ""}</p>
        </div>
        <div className="ligne no-print" style={{ margin: 0 }}>
          <BoutonImprimer />
          <Link className="bouton second" href="/production/historique">Tous les plans</Link>
          <Link className="bouton second" href={`/production?date=${versISO(plan.date)}&repas=${plan.repas}${p.base === "previ" ? "&base=previ" : ""}`}>Recalculer aujourd'hui</Link>
        </div>
      </div>
      {enregistre && <div className="ok no-print">Plan enregistré. Il restera consultable ici, tel quel.</div>}
      {autres.length > 1 && <p className="no-print muted">Autres versions de ce jour : {autres.filter((a) => a.id !== plan.id).map((a, i) => <span key={a.id}>{i > 0 && ", "}<Link href={`/production/historique/${a.id}`}>version {a.version}</Link></span>)}</p>}
      <PlanProduction p={p} />
    </>
  );
}
