import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import MenuAdmin from "@/components/MenuAdmin";

export const dynamic = "force-dynamic";

// Espace administration (patron) : référentiel commun à tous les sites.
// Les modules (cuisine centrale, gestion, HACCP) s'ouvrent depuis le tableau de bord, selon les codes de gestion.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerRole("ADMIN");
  // Nouvelle société (aucun client ni code de gestion) : le tableau de bord ouvre l'assistant de premier paramétrage
  if ((await headers()).get("x-chemin") === "/admin") {
    const [p, codes, clients] = await Promise.all([
      db.parametres.findUnique({ where: { id: 1 }, select: { premiersPasLe: true } }),
      db.siteGestion.count(),
      db.etablissement.count(),
    ]);
    if (!p?.premiersPasLe && codes === 0 && clients === 0) redirect("/admin/premiers-pas");
  }
  return <div className="app"><MenuAdmin u={u} /><main>{children}</main></div>;
}
