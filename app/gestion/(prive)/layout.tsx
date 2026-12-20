import { redirect } from "next/navigation";
import { exigerRole, utilisateurConnecte } from "@/lib/auth";

// Espace réservé : administrateur (tous les sites) ou code de gestion (son site)
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!(await utilisateurConnecte())) redirect("/gestion/connexion");
  await exigerRole("ADMIN", "GESTION", "DIRECTEUR", "CUISINE");
  return <>{children}</>;
}
