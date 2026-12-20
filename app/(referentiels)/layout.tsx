import { cookies } from "next/headers";
import { exigerDroit } from "@/lib/auth";
import MenuAdmin from "@/components/MenuAdmin";
import MenuCuisine from "@/components/MenuCuisine";
import { gestionActive } from "@/lib/contexte";

export const dynamic = "force-dynamic";

// Fiches recettes et référentiels : partagés entre l'administration et le module cuisine centrale.
// Le menu affiché suit l'espace d'où l'on vient (cookie posé par components/MemoEspace.tsx).
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerDroit("referentiels", "clients");
  const espace = (await cookies()).get("espace")?.value;
  const admin = u.role === "ADMIN" && espace !== "cuisine" && !(await gestionActive(u));
  return <div className="app">{admin ? <MenuAdmin u={u} /> : <MenuCuisine u={u} />}<main>{children}</main></div>;
}
