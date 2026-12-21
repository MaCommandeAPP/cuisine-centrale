import { exigerDroit } from "@/lib/auth";
import ImpressionMenu, { type ChoixImpression } from "@/components/ImpressionMenu";

export const dynamic = "force-dynamic";

// Menu de la semaine à imprimer (logo de la société, allergènes, régimes)
export default async function Page({ searchParams }: { searchParams: Promise<ChoixImpression & { carte?: string }> }) {
  const u = await exigerDroit("production", "menus");
  const sp = await searchParams;
  return <ImpressionMenu u={u} base="/admin/menus" carteId={Number(sp.carte) || 0} sp={sp} />;
}
