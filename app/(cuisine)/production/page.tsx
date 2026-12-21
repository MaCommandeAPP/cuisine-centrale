import { exigerDroit } from "@/lib/auth";
import { codesClients, filtreCommandesClients, filtrePlans, cuisineCourante } from "@/lib/contexte";
import Link from "next/link";
import { db } from "@/lib/db";
import { instantaneProduction, verrouillerCommandesEchues } from "@/lib/production";
import { enregistrerPlan } from "@/lib/actions";
import { aujourdhuiISO, versDate, versISO, ajouterJours, formatDate, formatDateHeure } from "@/lib/dates";
import PlanProduction from "@/components/PlanProduction";
import BoutonImprimer from "@/components/BoutonImprimer";
import type { Repas } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string; repas?: string }> }) {
  const u = await exigerDroit("production");
  await verrouillerCommandesEchues();
  const sp = await searchParams;
  const dateISO = sp.date ?? versISO(ajouterJours(versDate(aujourdhuiISO()), 1));
  const repas = (sp.repas === "SOIR" ? "SOIR" : "MIDI") as Repas;
  const date = versDate(dateISO);
  const [p, enregistres] = await Promise.all([
    instantaneProduction(date, repas, await filtreCommandesClients(u), await cuisineCourante(u)),
    db.planProduction.findMany({ where: { date, repas, ...filtrePlans(await codesClients(u)) }, orderBy: { version: "desc" }, include: { auteur: true } }),
  ]);

  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Plan de production</h2>
          <p className="sous">{formatDate(date)} · {repas === "MIDI" ? "midi" : "soir"} · {p.nbEtablissements} établissement(s) · environ {p.totalRepas.toLocaleString("fr-FR")} repas</p>
        </div>
        <div className="ligne no-print" style={{ margin: 0 }}>
          <Link className="bouton" href={`/conditionnement?du=${dateISO}&au=${dateISO}&repas=${repas}`}>Feuille de production (liste des conditionnements)</Link>
          <Link className="bouton second" href={`/conditionnement?du=${dateISO}&au=${dateISO}&repas=${repas}&vue=production`}>Production en poids net</Link>
          <Link className="bouton second" href="/production/historique">Plans enregistrés</Link>
        </div>
      </div>
      <form className="ligne no-print">
        <input type="date" name="date" defaultValue={dateISO} />
        <select name="repas" defaultValue={repas}><option value="MIDI">Midi</option><option value="SOIR">Soir</option></select>
        <button className="second">Calculer</button>
        <BoutonImprimer />
      </form>
      <form action={enregistrerPlan} className="carte ligne no-print" style={{ alignItems: "flex-end" }}>
        <input type="hidden" name="date" value={dateISO} /><input type="hidden" name="repas" value={repas} />
        <label className="champ large" style={{ flex: 1 }}>Commentaire (facultatif)<input name="commentaire" placeholder="ex. plan validé par le chef, 2e version après correction EHPAD" /></label>
        <button disabled={p.nbEtablissements === 0}>Enregistrer ce plan</button>
        {enregistres.length > 0 && (
          <span className="muted" style={{ width: "100%" }}>
            Déjà enregistré : {enregistres.map((e, i) => <span key={e.id}>{i > 0 && ", "}<Link href={`/production/historique/${e.id}`}>version {e.version}</Link> ({formatDateHeure(e.creeLe)})</span>)}
          </span>
        )}
      </form>
      <PlanProduction p={p} />
    </>
  );
}
