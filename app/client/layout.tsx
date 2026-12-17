import Link from "next/link";

// Site de commande des établissements : pas d'accès aux menus de la cuisine
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="entete-client">
        <Link href="/client"><strong>Commande de repas</strong></Link>
        <span className="muted">Cuisine centrale</span>
      </header>
      <main className="client">{children}</main>
    </>
  );
}
