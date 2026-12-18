import Link from "next/link";
import FormCommande from "@/components/FormCommande";
import EnteteClient from "@/components/EnteteClient";
import { contexteClient } from "@/lib/client";
import type { Repas } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ etab: string; date: string; repas: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { etab, date, repas } = await params;
  const { erreur } = await searchParams;
  const ctx = await contexteClient(Number(etab));
  return (
    <>
      <EnteteClient u={ctx.u} sites={ctx.sites} actif={ctx.etab} cuisine={ctx.cuisine} onglet="commandes" />
      <main className="ec-contenu">
        <Link href={`/client/${etab}`} className="ec-retour">← Toutes les commandes</Link>
        <FormCommande etabId={Number(etab)} dateISO={date} repas={repas as Repas} origine="client" retour={`/client/${etab}/${date}/${repas}`} erreur={erreur} />
      </main>
    </>
  );
}
