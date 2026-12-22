import { exigerRole } from "@/lib/auth";
import ListeClotures from "@/components/gestion/ListeClotures";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; ok?: string; erreur?: string }> }) {
  const u = await exigerRole("DIRECTEUR");
  return <ListeClotures u={u} base="/direction/cloture" sp={await searchParams} />;
}
