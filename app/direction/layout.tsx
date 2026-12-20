import { exigerRole } from "@/lib/auth";
import MenuDirection from "@/components/MenuDirection";

export const dynamic = "force-dynamic";

// Espace Direction : réservé aux directeurs de secteur
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerRole("DIRECTEUR");
  return <div className="app gs-app"><MenuDirection u={u} /><main>{children}</main></div>;
}
