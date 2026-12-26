"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { appsVisibles, enLecture, trouverPage, type EspaceApps } from "@/lib/apps";
import Icone from "./Icone";
import LienMenu from "./LienMenu";
import { publierEspace } from "./espaceOuvert";

// Menu de gauche d'une app ouverte : seulement les pages de cette app (et du sous-onglet choisi, components/SousOnglets.tsx).
// Sur l'accueil, pas de menu : les apps sont dans la page (components/GrilleApps.tsx).
export default function MenuApps({ espace, entete, children }: { espace: EspaceApps; entete?: React.ReactNode; children: React.ReactNode }) {
  const chemin = usePathname();
  useEffect(() => publierEspace(espace), [espace]);
  // Consultation seule : le style retire les boutons d'enregistrement ; le serveur les refuse de toute façon
  const lecture = enLecture(espace, chemin);
  useEffect(() => { document.body.toggleAttribute("data-lecture", lecture); return () => document.body.removeAttribute("data-lecture"); }, [lecture]);
  if (chemin === espace.accueil) return null;
  const ici = trouverPage(espace.apps, chemin);
  const autres = ici ? appsVisibles(espace).filter((a) => a !== ici.app) : [];
  return (
    <nav className="menu" aria-label={ici ? ici.app.titre : "Applications"}>
      {entete}
      <div className="marque">
        <div className="logo logo-app"><Icone nom={ici?.app.icone ?? "accueil"} /></div>
        <div><strong>{ici?.app.titre ?? "Applications"}</strong>{!entete && <span>{espace.nom}</span>}</div>
      </div>
      <Link href={espace.accueil} className="retour-admin">← Toutes les apps</Link>
      {ici
        ? ici.app.pages.filter((p) => p.onglet === ici.page.onglet).map((p) => <LienMenu key={p.href} href={p.href} icone={p.icone} nouvelOnglet={p.nouvelOnglet} actif={p === ici.page}>{p.titre}</LienMenu>)
        // Page qui n'appartient à aucune app de la personne : on lui propose ses apps
        : appsVisibles(espace).map((a) => <LienMenu key={a.cle} href={a.pages[0].href} icone={a.icone} actif={false}>{a.titre}</LienMenu>)}
      {/* Téléphone : passer d'une app à l'autre sans revenir à l'accueil */}
      {autres.length > 0 && (
        <div className="menu-apps">
          <div className="groupe">Autres apps</div>
          <div className="menu-apps-grille">
            {autres.map((a) => <Link key={a.cle} href={a.pages[0].href}><span className="menu-apps-icone"><Icone nom={a.icone} /></span>{a.titre}</Link>)}
          </div>
        </div>
      )}
      {children}
    </nav>
  );
}
