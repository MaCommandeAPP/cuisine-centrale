import { exigerRole } from "@/lib/auth";
import FormCommande from "@/components/FormCommande";
import type { Repas } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ etab: string; date: string; repas: string }>; searchParams: Promise<{ erreur?: string }> }) {
  await exigerRole("ADMIN", "CUISINE");
  const { etab, date, repas } = await params;
  const { erreur } = await searchParams;
  return <FormCommande etabId={Number(etab)} dateISO={date} repas={repas as Repas} origine="cuisine" retour={`/commandes/${etab}/${date}/${repas}`} erreur={erreur} />;
}
