import { redirect } from "next/navigation";
import { estLimite } from "@/lib/droits";
import { exigerSiteGestion } from "@/lib/gestion";
import EditeurMenus from "@/components/EditeurMenus";

export const dynamic = "force-dynamic";

// Menus de ce code de gestion (module « Menus » : le site les compose et reprend les menus de référence)
export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ semaine?: string; carte?: string; erreur?: string; ok?: string }> }) {
  const { site: id } = await params;
  const { u, site } = await exigerSiteGestion(Number(id) || 0);
  if (estLimite(u.droits) && !site.modules.includes("menus")) redirect(`/gestion/${site.id}?module=ferme`);
  const sp = await searchParams;
  return <EditeurMenus u={u} base={`/gestion/${site.id}/menus`} carte={sp.carte} semaine={sp.semaine} erreur={sp.erreur} ok={sp.ok} site={{ id: site.id, code: site.code, nom: site.nom, modules: site.modules }} />;
}
