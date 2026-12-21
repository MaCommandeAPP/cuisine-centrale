import { exigerDroit } from "@/lib/auth";
import EditeurMenus from "@/components/EditeurMenus";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ semaine?: string; carte?: string; erreur?: string; ok?: string }> }) {
  const u = await exigerDroit("production", "menus");
  const sp = await searchParams;
  return <EditeurMenus u={u} base="/admin/menus" carte={sp.carte} semaine={sp.semaine} erreur={sp.erreur} ok={sp.ok} />;
}
