"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sousOnglets, trouverPage, type EspaceApps } from "@/lib/apps";

// Sous-onglets d'une app, en haut de ses pages (ex. « Ma gestion » : compte du mois, pilotage, saisies).
export default function SousOnglets({ espace }: { espace: EspaceApps }) {
  const chemin = usePathname();
  const ici = chemin === espace.accueil ? null : trouverPage(espace.apps, chemin);
  const onglets = ici ? sousOnglets(ici.app) : [];
  if (!ici || onglets.length === 0) return null;
  return (
    <nav className="onglets sous-onglets no-print" aria-label={ici.app.titre}>
      {onglets.map((o) => <Link key={o.titre} href={o.href} className={`onglet${o.titre === ici.page.onglet ? " actif" : ""}`} aria-current={o.titre === ici.page.onglet ? "true" : undefined}>{o.titre}</Link>)}
    </nav>
  );
}
