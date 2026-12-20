import FormCompte from "@/components/FormCompte";
import { exigerRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string }> }) {
  const u = await exigerRole("DIRECTEUR");
  return <FormCompte u={u} {...(await searchParams)} />;
}
