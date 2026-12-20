import { exigerRole } from "@/lib/auth";
import DetailEnvoi from "@/components/gestion/DetailEnvoi";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const u = await exigerRole("ADMIN");
  return <DetailEnvoi u={u} base="/admin/gestion/envois" id={(await params).id} sp={await searchParams} />;
}
