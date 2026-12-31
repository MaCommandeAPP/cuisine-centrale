"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ongletsVisibles, sousOnglets, type AppModule, type PageApp } from "@/lib/apps";
import Menu from "./siege/Menu";

// Deuxième ligne d'onglets : les pages de l'app ouverte, précédées de ses parties quand elle en a (« Ma gestion » : compte, pilotage, saisies).
// Sur ordinateur et tablette, les pages qui ne tiennent pas dans la largeur sont rangées sous « Plus ». Sur téléphone, la ligne défile.
const PLACE_PLUS = 92;

const Contenu = ({ p }: { p: PageApp }) => <>{p.titre}{p.nouvelOnglet && <span aria-label="(nouvel onglet)"> ↗</span>}</>;

export default function OngletsPages({ app, page }: { app: AppModule; page: PageApp }) {
  const groupes = sousOnglets(app);
  const pages = app.pages.filter((p) => p.onglet === page.onglet);
  const actif = pages.indexOf(page);
  const cadre = useRef<HTMLDivElement>(null), mesure = useRef<HTMLDivElement>(null);
  const [visibles, setVisibles] = useState<number[] | null>(null);
  const cle = pages.map((p) => p.titre).join("|");

  useLayoutEffect(() => {
    const calculer = () => {
      if (!cadre.current || !mesure.current) return;
      const largeurs = Array.from(mesure.current.children, (e) => e.getBoundingClientRect().width);
      const liste = matchMedia("(max-width: 700px)").matches ? null : ongletsVisibles(largeurs, cadre.current.clientWidth, PLACE_PLUS, actif);
      setVisibles((avant) => (avant?.join() === liste?.join() ? avant : liste));
    };
    calculer();
    const o = new ResizeObserver(calculer);
    o.observe(cadre.current!);
    o.observe(mesure.current!);
    return () => o.disconnect();
  }, [cle, actif]);
  // Téléphone : l'onglet choisi est toujours visible dans la ligne qui défile
  useEffect(() => {
    for (const a of document.querySelectorAll<HTMLElement>(".onglets-pages .actif")) {
      const barre = a.parentElement!;
      if (barre.scrollWidth > barre.clientWidth) barre.scrollLeft = a.offsetLeft - barre.offsetLeft - 24;
    }
  }, [cle, actif]);

  const lien = (p: PageApp, classe = "onglet-page") => (
    <Link key={p.href} href={p.href} className={`${classe}${p === page ? " actif" : ""}`} aria-current={p === page ? "page" : undefined} target={p.nouvelOnglet ? "_blank" : undefined}><Contenu p={p} /></Link>
  );
  const affiches = visibles ? visibles.filter((i) => i < pages.length).map((i) => pages[i]) : pages;
  const caches = pages.filter((p) => !affiches.includes(p));
  if (pages.length < 2 && groupes.length === 0) return null;
  return (
    <nav className="onglets-pages no-print" aria-label={`Pages de ${app.titre}`}>
      {groupes.length > 0 && (
        <div className="groupes-pages">
          {groupes.map((g) => <Link key={g.titre} href={g.href} className={g.titre === page.onglet ? "actif" : undefined} aria-current={g.titre === page.onglet ? "true" : undefined}>{g.titre}</Link>)}
        </div>
      )}
      <div className="liste-pages" ref={cadre}>
        {pages.length > 1 && affiches.map((p) => lien(p))}
        {pages.length > 1 && caches.length > 0 && <Menu titre="Plus" etiquette={`Plus de pages (${caches.length})`} classe="onglet-page">{caches.map((p) => lien(p, ""))}</Menu>}
        <div className="mesure-pages" ref={mesure} aria-hidden="true">{pages.map((p) => <span key={p.href} className={`onglet-page${p === page ? " actif" : ""}`}><Contenu p={p} /></span>)}</div>
      </div>
    </nav>
  );
}
