import { exigerModuleVendu } from "@/lib/modules-vendus";
import { exigerEspaceHaccp } from "@/lib/haccp";
import MenuGestion from "@/components/MenuGestion";
import { gestionActive } from "@/lib/contexte";
import MenuCuisine from "@/components/MenuCuisine";
import MenuApps from "@/components/MenuApps";
import PiedMenu from "@/components/PiedMenu";
import { espaceHaccpSeul } from "@/lib/espaces";

export const dynamic = "force-dynamic";

// Module HACCP : pour la cuisine centrale ou pour un site en gestion
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ espace: string }> }) {
  const { espace } = await params;
  await exigerModuleVendu("haccp");
  const ctx = await exigerEspaceHaccp(espace);
  const ouverte = await gestionActive(ctx.u);
  // Gestion ouverte dont c'est le HACCP (celui de la cuisine pour un site cuisine centrale)
  const site = ouverte && ctx.espace === String(ouverte.id) ? ouverte : null;
  // Code de gestion : le HACCP est une app de son espace
  if (site) return <div className="app gs-app"><MenuGestion u={ctx.u} site={site} /><main>{children}</main></div>;
  // HACCP de la cuisine centrale : une app de la cuisine (ou du profil), sans changer d'écran
  if (ctx.cuisine && ctx.u.role !== "GESTION") return <div className="app"><MenuCuisine u={ctx.u} profil /><main>{children}</main></div>;
  return (
    <div className="app">
      <MenuApps espace={await espaceHaccpSeul(ctx)}><PiedMenu nom={ctx.u.nom} role={ctx.u.email} /></MenuApps>
      <main>{children}</main>
    </div>
  );
}
