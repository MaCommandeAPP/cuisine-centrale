import Link from "next/link";

// Espace cuisine et administration (menu latéral)
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app">
      <nav className="menu">
        <h1>Cuisine centrale</h1>
        <Link href="/">Tableau de bord</Link>
        <div className="groupe">Cuisine</div>
        <Link href="/commandes">Commandes</Link>
        <Link href="/production">Plan de production</Link>
        <div className="groupe">Administration</div>
        <Link href="/admin/menus">Menus</Link>
        <Link href="/admin/recettes">Fiches recettes</Link>
        <Link href="/admin/produits">Catalogue produits</Link>
        <Link href="/admin/fournisseurs">Fournisseurs</Link>
        <Link href="/admin/convives">Types de convives</Link>
        <Link href="/admin/etablissements">Établissements</Link>
        <div className="groupe">Côté client</div>
        <Link href="/client" target="_blank">Ouvrir le site de commande ↗</Link>
      </nav>
      <main>{children}</main>
    </div>
  );
}
