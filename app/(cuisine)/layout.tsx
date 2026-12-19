import { exigerRole } from "@/lib/auth";
import MenuCuisine from "@/components/MenuCuisine";

export const dynamic = "force-dynamic";

// Module « Cuisine centrale » : commandes, production, menus, livraisons, fiches et HACCP.
// Ouvert à l'administrateur, à l'équipe cuisine et aux codes de gestion qui ont ce module.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerRole("ADMIN", "CUISINE");
  return <div className="app"><MenuCuisine u={u} /><main>{children}</main></div>;
}
