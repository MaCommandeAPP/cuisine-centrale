import { exigerDroit } from "@/lib/auth";
import { exigerClient } from "@/lib/contexte";
import FormCommande from "@/components/FormCommande";
import type { Repas } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ etab: string; date: string; repas: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const u = await exigerDroit("production");
  const { etab, date, repas } = await params;
  await exigerClient(u, Number(etab), "/commandes");
  const { erreur } = await searchParams;
  return <FormCommande etabId={Number(etab)} dateISO={date} repas={repas as Repas} origine="cuisine" retour={`/commandes/${etab}/${date}/${repas}`} erreur={erreur} />;
}
