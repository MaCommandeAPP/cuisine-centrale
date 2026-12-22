import { redirect } from "next/navigation";
import { estLimite } from "@/lib/droits";
import { exigerSiteGestion } from "@/lib/gestion";
import ImpressionMenu, { type ChoixImpression } from "@/components/ImpressionMenu";

export const dynamic = "force-dynamic";

// Menus du site à imprimer (logo de la société, allergènes, régimes)
export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<ChoixImpression & { carte?: string }> }) {
  const { site: id } = await params;
  const { u, site } = await exigerSiteGestion(Number(id) || 0);
  if (estLimite(u.droits) && !site.modules.includes("menus")) redirect(`/gestion/${site.id}?module=ferme`);
  const sp = await searchParams;
  return <ImpressionMenu u={u} base={`/gestion/${site.id}/menus`} carteId={Number(sp.carte) || 0} sp={sp} site={{ id: site.id, modules: site.modules }} />;
}
