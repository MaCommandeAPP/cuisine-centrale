"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { chercherApps, type AppModule } from "@/lib/apps";
import Icone from "./Icone";

// Accueil : une recherche et une tuile par app ouverte à la personne. Chaque app s'ouvre dans son onglet, avec ses pages en dessous.
// La couleur de l'icône est propre à chaque app (app/globals.css, « .app-tuile[data-app=…] »).
export default function GrilleApps({ apps }: { apps: AppModule[] }) {
  const [q, setQ] = useState("");
  const router = useRouter();
  const vues = chercherApps(apps, q);
  return (
    <>
      <form className="bureau-recherche no-print" role="search" onSubmit={(e) => { e.preventDefault(); if (q.trim() && vues[0]) router.push(vues[0].pages[0].href); }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher une application" aria-label="Chercher une application" autoComplete="off" />
      </form>
      <nav className="apps no-print" aria-label="Applications">
        {vues.map((a) => (
          <Link key={a.cle} href={a.pages[0].href} className="app-tuile" data-app={a.cle} title={a.detail || undefined}>
            <span className="app-icone"><Icone nom={a.icone} /></span>
            <strong>{a.titre}</strong>
            {a.badge && <span className="badge rouge app-badge">{a.badge}</span>}
          </Link>
        ))}
        {!vues.length && <p className="apps-vide" role="status">Aucune application ne correspond.</p>}
      </nav>
    </>
  );
}
