"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { appsTelephone, appsVisibles, enLecture, estAccueil, trouverPage, type AppModule, type EspaceApps } from "@/lib/apps";
import Icone from "./Icone";
import LogoLogiciel from "./LogoLogiciel";
import OngletsPages from "./OngletsPages";
import OngletsTravail from "./OngletsTravail";
import RechercheRapide from "./RechercheRapide";
import Menu from "./siege/Menu";

// Toute la navigation d'un espace, en haut de l'écran et sans menu à gauche :
// 1re ligne, l'espace ouvert, un onglet par app ouverte, la recherche et le compte ; 2e ligne, un onglet par page de l'app (OngletsPages).
// Sur téléphone, les apps sont dans la barre du bas, dont le bouton « Menu » ouvre un panneau avec toutes les apps et le compte.
// choix : liste des établissements, pour les comptes qui en ont plusieurs. children : la personne connectée (PiedMenu).
export default function MenuApps({ espace, choix, children }: { espace: EspaceApps; choix?: React.ReactNode; children: React.ReactNode }) {
  const chemin = usePathname();
  const surAccueil = estAccueil(espace, chemin);
  const ici = surAccueil ? null : trouverPage(espace.apps, chemin);
  const apps = appsVisibles(espace);
  // Consultation seule : le style retire les boutons d'enregistrement ; le serveur les refuse de toute façon
  const lecture = enLecture(espace, chemin);
  useEffect(() => { document.body.toggleAttribute("data-lecture", lecture); return () => document.body.removeAttribute("data-lecture"); }, [lecture]);

  // Titre de l'onglet du navigateur : la page, puis le profil ou la gestion ouverte. Next.js le réécrit après la navigation : on le remet.
  const voulu = useRef("");
  const titrePage = surAccueil ? "Accueil" : ici?.page.titre;
  useEffect(() => {
    const t = setTimeout(() => {
      const page = titrePage ?? document.querySelector("main h1, main h2")?.textContent?.trim();
      voulu.current = page ? `${page} · ${espace.contexte}` : espace.contexte;
      document.title = voulu.current;
    }, 30);
    return () => clearTimeout(t);
  }, [chemin, titrePage, espace.contexte]);
  useEffect(() => {
    const o = new MutationObserver(() => { if (voulu.current && document.title !== voulu.current) document.title = voulu.current; });
    o.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => o.disconnect();
  }, []);

  // Téléphone : les sous-menus des pages défilent de côté, l'élément choisi doit être visible à l'ouverture
  useEffect(() => {
    document.querySelectorAll<HTMLElement>("main :is(.puces, .onglets-menus, .onglets) .actif").forEach((a) => {
      const barre = a.parentElement!;
      if (barre.scrollWidth > barre.clientWidth) barre.scrollLeft = a.offsetLeft - barre.offsetLeft - 24;
    });
  }, [chemin]);

  return (
    <>
      <header className="barre-haut no-print">
        <div className={`identite${choix && !surAccueil ? " avec-choix" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {espace.logo ? <img src={espace.logo} alt="" className="logo logo-image" /> : espace.sigle ? <div className="logo">{espace.sigle}</div> : <LogoLogiciel />}
          <div className="identite-nom"><strong>{espace.nom}</strong><span>{espace.sousTitre}</span></div>
          {!surAccueil && choix}
        </div>
        {!espace.sansAccueil && <OngletsTravail chemin={chemin} espace={espace} />}
        {apps.length > 1 && (
          <Menu titre={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>} etiquette="Ouvrir une application" classe="barre-bouton bouton-lanceur">
            <ListeApps apps={apps} />
          </Menu>
        )}
        <RechercheRapide espace={espace} />
        {/* Adresse simple, sans préchargement : elle referme la gestion ouverte */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        {!espace.estProfil && <a href="/profil" className="barre-bouton bouton-profil" title="Revenir à mon profil (choisir un autre établissement)">← Mon profil</a>}
        <Menu titre={<Icone nom="personne" />} etiquette="Mon compte et déconnexion" classe="barre-bouton bouton-compte">{children}</Menu>
      </header>
      {ici && <OngletsPages key={`${ici.app.cle}|${ici.page.onglet ?? ""}`} app={ici.app} page={ici.page} />}
      <BarreTelephone espace={espace} chemin={chemin} ici={ici?.app} apps={apps} choix={choix}>{children}</BarreTelephone>
    </>
  );
}

function ListeApps({ apps }: { apps: AppModule[] }) {
  return <div className="liste-apps">{apps.map((a) => <Link key={a.cle} href={a.pages[0].href}><span className="pastille-app" data-app={a.cle}><Icone nom={a.icone} /></span>{a.titre}</Link>)}</div>;
}

/** Téléphone : accueil et apps principales en bas de l'écran, et un panneau pour tout le reste. */
function BarreTelephone({ espace, chemin, ici, apps, choix, children }: { espace: EspaceApps; chemin: string; ici?: AppModule; apps: AppModule[]; choix?: React.ReactNode; children: React.ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => { setOuvert(false); }, [chemin]);
  useEffect(() => {
    document.body.classList.toggle("panneau-ouvert", ouvert);
    if (!ouvert) return;
    const clavier = (e: KeyboardEvent) => { if (e.key === "Escape") setOuvert(false); };
    window.addEventListener("keydown", clavier);
    return () => { window.removeEventListener("keydown", clavier); document.body.classList.remove("panneau-ouvert"); };
  }, [ouvert]);
  const surAccueil = estAccueil(espace, chemin), page = ici && trouverPage([ici], chemin)?.page;
  const onglets = espace.sansAccueil
    ? espace.apps[0].pages.slice(0, 4).map((p) => ({ href: p.href, titre: p.titre, icone: p.icone, actif: p === page }))
    : [{ href: espace.accueil, titre: "Accueil", icone: "accueil", actif: surAccueil }, ...appsTelephone(espace).map((a) => ({ href: a.pages[0].href, titre: a.titreCourt ?? a.titre, icone: a.icone, actif: a === ici }))];
  return (
    <>
      <div className="voile-panneau no-print" onClick={() => setOuvert(false)} />
      {/* Un clic sur la page déjà affichée ne change pas l'adresse : le panneau se ferme quand même */}
      <nav className="panneau-apps no-print" aria-label="Toutes les applications" onClick={(e) => { if ((e.target as Element).closest("a")) setOuvert(false); }}>
        {choix}
        {apps.length > 1 && <><div className="groupe">Toutes les apps</div><ListeApps apps={apps} /></>}
        {!espace.estProfil && <a href="/profil" className="panneau-profil">Revenir à mon profil</a>}
        {children}
      </nav>
      <nav className="onglets-bas no-print" aria-label="Navigation rapide">
        {onglets.map((o) => <Link key={o.href} href={o.href} className={o.actif ? "actif" : ""} aria-current={o.actif ? "page" : undefined}><Icone nom={o.icone} /><span>{o.titre}</span></Link>)}
        <button type="button" className={ouvert ? "actif" : ""} aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d={ouvert ? "M6 6l12 12M18 6L6 18" : "M4 6h16M4 12h16M4 18h16"} /></svg>
          <span>{ouvert ? "Fermer" : "Menu"}</span>
        </button>
      </nav>
    </>
  );
}
