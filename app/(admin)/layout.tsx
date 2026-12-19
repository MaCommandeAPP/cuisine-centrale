import { exigerRole } from "@/lib/auth";
import MenuAdmin from "@/components/MenuAdmin";

export const dynamic = "force-dynamic";

// Espace administration (patron) : référentiel commun à tous les sites.
// Les modules (cuisine centrale, gestion, HACCP) s'ouvrent depuis le tableau de bord, selon les codes de gestion.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerRole("ADMIN");
  return <div className="app"><MenuAdmin u={u} /><main>{children}</main></div>;
}
