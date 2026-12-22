import Link from "next/link";
import { appsVisibles, type EspaceApps } from "@/lib/apps";
import Icone from "./Icone";

// Accueil : une tuile par app ouverte à la personne. Chaque app s'ouvre dans son onglet, avec son menu à gauche.
export default function GrilleApps({ espace }: { espace: EspaceApps }) {
  return (
    <nav className="apps no-print" aria-label="Applications">
      {appsVisibles(espace).map((a) => (
        <Link key={a.cle} href={a.pages[0].href} className="app-tuile">
          <span className="app-icone"><Icone nom={a.icone} /></span>
          <strong>{a.titre}</strong>
          <small>{a.detail}</small>
          {a.badge && <span className="badge rouge app-badge">{a.badge}</span>}
        </Link>
      ))}
    </nav>
  );
}
