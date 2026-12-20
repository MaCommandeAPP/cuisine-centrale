import FormCompte from "@/components/FormCompte";
import { redirect } from "next/navigation";
import { exigerDroit } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string }> }) {
  const u = await exigerDroit();
  if (u.role === "GESTION") redirect("/gestion"); // mot de passe délivré par l'administrateur uniquement
  const sp = await searchParams;
  return <FormCompte u={u} {...sp} />;
}
