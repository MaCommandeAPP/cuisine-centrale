import { exigerSiege } from "@/lib/auth";
import ListeEnvois from "@/components/gestion/ListeEnvois";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; ok?: string }> }) {
  const { u, sites } = await exigerSiege("siege_factures");
  return <ListeEnvois u={u} permis={sites} base="/admin/gestion/envois" sp={await searchParams} />;
}
