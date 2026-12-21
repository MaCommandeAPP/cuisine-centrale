import { headers } from "next/headers";
import { exigerSiteGestion } from "@/lib/gestion";
import { exigerModuleVendu, moduleDePageGestion } from "@/lib/modules-vendus";
import MenuGestion from "@/components/MenuGestion";

// Espace d'un site : menu latéral unique avec tous les modules ouverts par le code
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ site: string }> }) {
  const { site: id } = await params;
  const { u, site } = await exigerSiteGestion(Number(id) || 0);
  // Page d'un module que la société n'a pas acheté
  const module = moduleDePageGestion((await headers()).get("x-chemin")?.split("/")[3]);
  if (module) await exigerModuleVendu(module);
  return (
    <div className="app gs-app">
      <MenuGestion u={u} site={site} />
      <main>{children}</main>
    </div>
  );
}
