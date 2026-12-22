import { exigerDroit } from "@/lib/auth";
import { codesClients, filtrePlans } from "@/lib/contexte";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, formatDateHeure, versISO } from "@/lib/dates";
import PlanProduction from "@/components/PlanProduction";
import BoutonImprimer from "@/components/BoutonImprimer";
import type { Instantane } from "@/lib/production";
import type { FeuilleEnregistree } from "@/lib/conditionnements";
import FeuilleProduction, { ateliersDe, ImpressionFeuille, periodeFeuille, vueImprimee } from "@/components/FeuilleProduction";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ enregistre?: string; atelier?: string; par?: string; imprimer?: string }> }) {
  const u = await exigerDroit("production");
  const fPlans = filtrePlans(await codesClients(u));
  const { id } = await params;
  const sp = await searchParams, enregistre = sp.enregistre;
  const plan = await db.planProduction.findFirst({ where: { id: Number(id), ...fPlans }, include: { auteur: true } });
  if (!plan) notFound();
  const autres = await db.planProduction.findMany({ where: { date: plan.date, au: plan.au, repas: plan.repas, ...fPlans }, omit: { donnees: true }, orderBy: { version: "asc" } });
  // Plan détaillé pour un seul repas ; feuille de production depuis « Générer la production » (absente des anciens plans)
  const p = plan.donnees as unknown as Pick<Instantane, "base" | "nbEtablissements" | "totalRepas"> & Partial<Instantane> & { feuille?: FeuilleEnregistree };
  const f = p.feuille;
  const ateliers = f ? ateliersDe(f.jours) : [];
  const atelier = sp.atelier && ateliers.includes(sp.atelier) ? sp.atelier : "";
  const parProd = sp.par === "prod";
  const lien = (q: Record<string, string>) => `/production/historique/${plan.id}?${new URLSearchParams({ atelier, par: parProd ? "prod" : "conso", ...q })}`;
  const feuille = f && { jours: f.jours, auPoids: f.auPoids, previ: p.base === "previ", atelier, parProd, lien };
  const imprimer = vueImprimee(sp.imprimer);
  if (feuille && imprimer) return <ImpressionFeuille {...feuille} vue={imprimer} periode={periodeFeuille(f.du, f.au)} />;
  const detaille = p.portions ? (p as Instantane) : null;
  const service = plan.repas === null ? "midi et soir" : plan.repas === "MIDI" ? "midi" : "soir";
  return (
    <>
      <div className="entete-page">
        <div>
          <h2>{f ? "Production enregistrée" : "Plan enregistré"} · {formatDate(plan.date)}{plan.au && ` au ${formatDate(plan.au)}`} · {service}</h2>
          <p className="sous">Version {plan.version} · enregistrée le {formatDateHeure(plan.creeLe)} par {plan.auteur?.nom ?? "—"} · {p.nbEtablissements} établissement(s) · environ {p.totalRepas.toLocaleString("fr-FR")} repas{plan.commentaire ? ` · « ${plan.commentaire} »` : ""}</p>
        </div>
        <div className="ligne no-print" style={{ margin: 0 }}>
          <BoutonImprimer />
          <Link className="bouton second" href="/production/historique">Tous les plans</Link>
          <Link className="bouton second" href={`${f ? `/conditionnement?du=${f.du}&au=${f.au}&mode=${f.auPoids ? "poids" : "condi"}` : `/production?date=${versISO(plan.date)}`}&repas=${plan.repas ?? ""}${p.base === "previ" ? "&base=previ" : ""}`}>Recalculer aujourd'hui</Link>
        </div>
      </div>
      {enregistre && <div className="ok no-print">Plan enregistré. Il restera consultable ici, tel quel.</div>}
      {autres.length > 1 && <p className="no-print muted">Autres versions de ce jour : {autres.filter((a) => a.id !== plan.id).map((a, i) => <span key={a.id}>{i > 0 && ", "}<Link href={`/production/historique/${a.id}`}>version {a.version}</Link></span>)}</p>}
      {f && f.clients.length > 0 && <p className="muted">Uniquement pour : {f.clients.join(", ")}.</p>}
      {feuille && (
        <>
          {ateliers.length > 1 && <div className="onglets-menus no-print">{["", ...ateliers].map((a) => <Link key={a} href={lien({ atelier: a })} className={`onglet-menu${a === atelier ? " actif" : ""}`}>{a || "Tous les ateliers"}</Link>)}</div>}
          <FeuilleProduction {...feuille} />
        </>
      )}
      {detaille && (feuille ? <><h3 style={{ marginTop: 24 }}>Portions, achats, allotissement et étiquettes</h3><PlanProduction p={detaille} /></> : <PlanProduction p={detaille} />)}
    </>
  );
}
