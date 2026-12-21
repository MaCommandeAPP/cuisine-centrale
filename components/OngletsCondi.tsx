import Link from "next/link";

const ONGLETS: [string, string][] = [
  ["/conditionnement", "Générer les conditionnements"],
  ["/conditionnement/contenants", "Mes conditionnements"],
  ["/conditionnement/modeles", "Mes modèles"],
  ["/conditionnement/attribution", "Attribution condi."],
  ["/conditionnement/formats", "Formats GN"],
  ["/conditionnement/regles", "Règles par grammage"],
];

// Onglets du module Conditionnement
export default function OngletsCondi({ actif }: { actif: string }) {
  return (
    <div className="onglets-menus no-print" style={{ marginBottom: 14 }}>
      {ONGLETS.map(([href, l]) => <Link key={href} href={href} className={`onglet-menu${href === actif ? " actif" : ""}`}>{l}</Link>)}
    </div>
  );
}
