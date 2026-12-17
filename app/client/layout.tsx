import Link from "next/link";
import { exigerRole } from "@/lib/auth";
import { deconnexion } from "@/lib/actions-auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Site de commande des établissements : pas d'accès aux menus de la cuisine
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerRole("ADMIN", "CUISINE", "ETABLISSEMENT");
  const etab = u.etablissementId ? await db.etablissement.findUnique({ where: { id: u.etablissementId } }) : null;
  return (
    <>
      <header className="entete-client">
        <Link href="/client" className="marque" style={{ textDecoration: "none", color: "inherit" }}>
          <div className="logo">CC</div><div><strong>Commande de repas</strong><span>{etab?.nom ?? "Cuisine centrale"}</span></div>
        </Link>
        <div className="droite">
          {u.role !== "ETABLISSEMENT" && <Link href="/">Retour à l'espace cuisine</Link>}
          <span>{u.nom}</span>
          <Link href="/client/compte">Mon compte</Link>
          <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
        </div>
      </header>
      <main className="client">{children}</main>
    </>
  );
}
