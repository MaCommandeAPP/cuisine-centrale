import { exigerSiteGestion } from "@/lib/gestion";
import MenuGestion from "@/components/MenuGestion";

// Espace d'un site : menu latéral unique avec tous les modules ouverts par le code
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ site: string }> }) {
  const { site: id } = await params;
  const { u, site } = await exigerSiteGestion(Number(id) || 0);
  return (
    <div className="app gs-app">
      <MenuGestion u={u} site={site} />
      <main>{children}</main>
    </div>
  );
}
