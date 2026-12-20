import { exigerRole } from "@/lib/auth";
import ListeEnvois from "@/components/gestion/ListeEnvois";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; ok?: string }> }) {
  const u = await exigerRole("DIRECTEUR");
  return <ListeEnvois u={u} base="/direction/envois" sp={await searchParams} />;
}
