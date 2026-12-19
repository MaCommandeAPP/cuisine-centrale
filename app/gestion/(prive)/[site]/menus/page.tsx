import { exigerSiteGestion } from "@/lib/gestion";
import EditeurMenus from "@/components/EditeurMenus";

export const dynamic = "force-dynamic";

// Menus attribués à ce code de gestion : le site peut les modifier
export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ semaine?: string; carte?: string; erreur?: string }> }) {
  const { site: id } = await params;
  const { u, site } = await exigerSiteGestion(Number(id) || 0);
  const sp = await searchParams;
  return <EditeurMenus u={u} base={`/gestion/${site.id}/menus`} carte={sp.carte} semaine={sp.semaine} erreur={sp.erreur} />;
}
