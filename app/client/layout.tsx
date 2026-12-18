import { exigerRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Site de commande des établissements (connexion obligatoire)
export default async function Layout({ children }: { children: React.ReactNode }) {
  await exigerRole("ADMIN", "CUISINE", "ETABLISSEMENT");
  return <div className="ec">{children}</div>;
}
