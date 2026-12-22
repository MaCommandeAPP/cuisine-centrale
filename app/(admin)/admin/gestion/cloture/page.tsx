import { exigerSiege } from "@/lib/auth";
import ListeClotures from "@/components/gestion/ListeClotures";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; ok?: string; erreur?: string }> }) {
  const { u, sites } = await exigerSiege("siege_cloture");
  return <ListeClotures u={u} permis={sites} base="/admin/gestion/cloture" sp={await searchParams} />;
}
