import { exigerDroit } from "@/lib/auth";
import MenuCuisine from "@/components/MenuCuisine";

export const dynamic = "force-dynamic";

// Module « Commandes fournisseurs » : relié aux fiches et référentiels (produits, fournisseurs, fiches recettes),
// au HACCP (lots à la réception) et aux achats des codes de gestion.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerDroit("fournisseurs");
  return <div className="app"><MenuCuisine u={u} /><main>{children}</main></div>;
}
