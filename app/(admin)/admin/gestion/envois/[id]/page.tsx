import { exigerSiege } from "@/lib/auth";
import DetailEnvoi from "@/components/gestion/DetailEnvoi";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { u, sites } = await exigerSiege("siege_factures");
  return <DetailEnvoi u={u} permis={sites} base="/admin/gestion/envois" id={(await params).id} sp={await searchParams} />;
}
