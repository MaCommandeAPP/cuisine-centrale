import { cookies, headers } from "next/headers";
import { exigerDroit } from "@/lib/auth";
import MenuAdmin from "@/components/MenuAdmin";
import MenuCuisine from "@/components/MenuCuisine";
import { gestionActive } from "@/lib/contexte";

export const dynamic = "force-dynamic";

// Module « Cuisine centrale » : commandes, production, menus, livraisons, fiches et HACCP.
// Ouvert à l'administrateur, à l'équipe cuisine et aux codes de gestion qui ont ce module.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerDroit();
  // Menus et « Mon compte » ouverts depuis l'administration : on garde les apps de l'administration
  const partagee = ["/admin/menus", "/compte"].includes((await headers()).get("x-chemin") ?? "");
  const admin = u.role === "ADMIN" && partagee && (await cookies()).get("espace")?.value !== "cuisine" && !(await gestionActive(u));
  return <div className="app">{admin ? <MenuAdmin u={u} /> : <MenuCuisine u={u} />}<main>{children}</main></div>;
}
