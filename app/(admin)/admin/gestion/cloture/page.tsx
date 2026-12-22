import { exigerRole } from "@/lib/auth";
import ListeClotures from "@/components/gestion/ListeClotures";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; ok?: string; erreur?: string }> }) {
  const u = await exigerRole("ADMIN");
  return <ListeClotures u={u} base="/admin/gestion/cloture" sp={await searchParams} />;
}
