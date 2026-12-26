"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { deconnexion } from "@/lib/actions-auth";
import { appsTelephone, trouverPage, type EspaceApps } from "@/lib/apps";
import { useEspaceOuvert } from "./espaceOuvert";
import Icone from "./Icone";
import LogoLogiciel from "./LogoLogiciel";
import OngletsTravail from "./OngletsTravail";

// Barre du haut commune à tous les espaces : identité sur l'accueil des apps, fil d'Ariane dans une app,
// recherche rapide de n'importe quelle page de toutes les apps (Ctrl/⌘ + K),
// menu repliable sur ordinateur, menu tiroir sur tablette, panneau au-dessus de la barre du bas sur téléphone.
// Les espaces à apps publient leur contenu (components/espaceOuvert.ts) ; un menu simple (éditeur) est lu dans la page.
type Page = { href: string; titre: string; groupe: string; icone: string };
type Onglet = { href: string; titre: string; icone: string; actif: boolean };

// Téléphone : barre d'onglets en bas (accueil et apps principales, ou premières pages d'un menu simple)
function lireOnglets(espace: EspaceApps | null, chemin: string): Onglet[] {
  if (espace) {
    const ici = chemin === espace.accueil ? null : trouverPage(espace.apps, chemin)?.app;
    return [
      { href: espace.accueil, titre: "Accueil", icone: "accueil", actif: chemin === espace.accueil },
      ...appsTelephone(espace).map((a) => ({ href: a.pages[0].href, titre: a.titreCourt ?? a.titre, icone: a.icone, actif: a === ici })),
    ];
  }
  return lirePages(null).slice(0, 4).map((p) => ({ href: p.href, titre: p.titre, icone: p.icone, actif: p.href === chemin }));
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function lirePages(espace: EspaceApps | null): Page[] {
  if (espace) return [
    { href: espace.accueil, titre: "Accueil", groupe: "Toutes les apps", icone: "accueil" },
    ...espace.apps.flatMap((a) => a.pages.filter((p) => !p.nouvelOnglet).map((p) => ({ href: p.href, titre: p.titre, groupe: p.onglet ? `${a.titre} › ${p.onglet}` : a.titre, icone: p.icone }))),
    ...(espace.raccourcis ?? []),
  ];
  return Array.from(document.querySelectorAll<HTMLAnchorElement>("nav.menu a.lien"))
    .filter((a) => a.target !== "_blank" && a.getAttribute("href"))
    .map((a) => ({ href: a.getAttribute("href")!, titre: (a.textContent ?? "").trim(), groupe: "", icone: a.dataset.icone ?? "" }));
}

export default function Ergonomie() {
  const chemin = usePathname();
  const router = useRouter();
  const espace = useEspaceOuvert();
  const surAccueil = !!espace && chemin === espace.accueil;
  const [actif, setActif] = useState(false);
  const [pages, setPages] = useState<Page[]>([]);
  const [onglets, setOnglets] = useState<Onglet[]>([]);
  const [ariane, setAriane] = useState<{ groupe: string; titre: string } | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const champ = useRef<HTMLInputElement>(null);
  const voulu = useRef("");
  // Next.js réécrit le titre après la navigation : on remet celui du profil / de la gestion
  useEffect(() => {
    const o = new MutationObserver(() => { if (voulu.current && document.title !== voulu.current) document.title = voulu.current; });
    o.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => o.disconnect();
  }, []);

  // Repère les pages du menu et la page courante à chaque navigation
  useEffect(() => {
    const t = setTimeout(() => {
      // Titre de l'onglet : la page, puis le profil ou la gestion ouverte
      const contexte = espace?.contexte ?? document.querySelector("[data-contexte]")?.getAttribute("data-contexte");
      if (contexte) {
        const page = surAccueil ? "Accueil" : document.querySelector("nav.menu a.lien.actif")?.textContent?.trim() || document.querySelector("main h1, main h2")?.textContent?.trim();
        voulu.current = page ? `${page} · ${contexte}` : contexte;
        document.title = voulu.current;
      } else voulu.current = "";
      const nav = document.querySelector("nav.menu");
      setActif(!!espace || !!nav);
      document.body.classList.toggle("avec-barre", !!espace || !!nav);
      if (!espace && !nav) return;
      setOnglets(lireOnglets(espace, chemin));
      // Infobulle sur chaque lien, utile quand le menu est replié en icônes
      nav?.querySelectorAll<HTMLAnchorElement>("a.lien").forEach((l) => { if (!l.title) l.title = (l.textContent ?? "").trim(); });
      const ici = espace ? trouverPage(espace.apps, chemin) : null;
      const a = nav?.querySelector<HTMLAnchorElement>("a.lien.actif");
      setAriane(ici ? { groupe: ici.app.titre, titre: ici.page.titre } : a ? { groupe: "", titre: (a.textContent ?? "").trim() } : null);
    }, 30);
    return () => clearTimeout(t);
  }, [chemin, espace, surAccueil]);
  useEffect(() => { setMenuOuvert(false); }, [chemin]);
  useEffect(() => { document.body.classList.toggle("menu-ouvert", menuOuvert); }, [menuOuvert]);
  // Lien de la page déjà affichée : l'adresse ne change pas, le menu se ferme quand même
  useEffect(() => {
    if (!menuOuvert) return;
    const clic = (e: MouseEvent) => { if ((e.target as Element).closest("nav.menu a")) setMenuOuvert(false); };
    document.addEventListener("click", clic);
    return () => document.removeEventListener("click", clic);
  }, [menuOuvert]);
  // Téléphone : les sous-menus défilent de côté, l'élément choisi doit être visible à l'ouverture
  useEffect(() => {
    document.querySelectorAll<HTMLElement>(":is(main .puces, main .onglets-menus, main .onglets, .onglets-travail) .actif").forEach((a) => {
      const barre = a.parentElement!;
      if (barre.scrollWidth > barre.clientWidth) barre.scrollLeft = a.offsetLeft - barre.offsetLeft - 24;
    });
  }, [chemin, actif]);

  useEffect(() => {
    if (localStorage.getItem("menu-replie") === "1") document.body.classList.add("menu-replie");
    const clavier = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOuvert((o) => !o); }
      else if (e.key === "Escape") { setOuvert(false); setMenuOuvert(false); }
    };
    window.addEventListener("keydown", clavier);
    return () => window.removeEventListener("keydown", clavier);
  }, []);

  useEffect(() => { if (ouvert) setPages(lirePages(espace)); }, [ouvert, espace]);
  useEffect(() => { if (ouvert) { setQ(""); setSel(0); setTimeout(() => champ.current?.focus(), 10); } }, [ouvert]);

  const resultats = useMemo(() => {
    const mots = norm(q).split(/\s+/).filter(Boolean);
    return pages.filter((p) => { const t = norm(`${p.titre} ${p.groupe}`); return mots.every((m) => t.includes(m)); }).slice(0, 12);
  }, [q, pages]);

  const aller = useCallback((p?: Page) => { if (!p) return; setOuvert(false); router.push(p.href); }, [router]);

  if (!actif) return null;
  return (
    <>
      <header className="barre-haut no-print">
        {!surAccueil && <><button type="button" className="barre-bouton bouton-tiroir" aria-label="Ouvrir le menu" aria-expanded={menuOuvert} onClick={() => setMenuOuvert((o) => !o)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <button type="button" className="barre-bouton bouton-replier" aria-label="Replier ou déplier le menu" title="Replier / déplier le menu"
          onClick={() => { const r = document.body.classList.toggle("menu-replie"); localStorage.setItem("menu-replie", r ? "1" : "0"); }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4h16v16H4zM9 4v16M15 10l-2 2 2 2" /></svg>
        </button></>}
        {surAccueil ? (
          <div className="identite">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {espace.logo ? <img src={espace.logo} alt="" className="logo logo-image" /> : espace.sigle ? <div className="logo">{espace.sigle}</div> : <LogoLogiciel />}
            <div><strong>{espace.nom}</strong><span>{espace.sousTitre}</span></div>
          </div>
        ) : <nav className="ariane" aria-label="Fil d'Ariane">
          {ariane ? <>{ariane.groupe && <><span>{ariane.groupe}</span><span className="sep">›</span></>}<strong>{ariane.titre}</strong></> : null}
        </nav>}
        {/* Sur l'accueil du compte, « Mon profil » ramènerait sur place : on propose « Mon compte » */}
        {surAccueil && espace.estProfil
          ? espace.compte && <a href={espace.compte} className="barre-bouton bouton-profil" title="Mon compte et mon mot de passe" onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); router.push(espace.compte!); }}><Icone nom="personne" /><span>Mon compte</span></a>
          : <a href="/profil" className="barre-bouton bouton-profil" title="Revenir à mon profil (choisir un autre établissement)"><Icone nom="personne" /><span>Mon profil</span></a>}
        {surAccueil && (
          <form action={deconnexion} className="barre-sortie">
            <button className="barre-bouton" title="Se déconnecter"><Icone nom="sortie" /><span>Se déconnecter</span></button>
          </form>
        )}
        <button type="button" className="recherche-rapide" onClick={() => setOuvert(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <span>Aller à une page…</span><kbd>Ctrl K</kbd>
        </button>
      </header>
      <OngletsTravail chemin={chemin} espace={espace} />
      <div className="voile-tiroir no-print" onClick={() => setMenuOuvert(false)} />
      {onglets.length > 1 && (
        <nav className="onglets-bas no-print" aria-label="Navigation rapide">
          {onglets.map((o) => (
            <a key={o.href} href={o.href} className={o.actif ? "actif" : ""} aria-current={o.actif ? "page" : undefined}
              onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); router.push(o.href); }}>
              <Icone nom={o.icone} />
              <span>{o.titre}</span>
            </a>
          ))}
          {!surAccueil && <button type="button" className={menuOuvert ? "actif" : ""} aria-expanded={menuOuvert} onClick={() => setMenuOuvert((o) => !o)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d={menuOuvert ? "M6 6l12 12M18 6L6 18" : "M4 6h16M4 12h16M4 18h16"} /></svg>
            <span>{menuOuvert ? "Fermer" : "Menu"}</span>
          </button>}
        </nav>
      )}
      {ouvert && (
        <div className="palette-fond" onMouseDown={() => setOuvert(false)}>
          <div className="palette" role="dialog" aria-label="Aller à une page" onMouseDown={(e) => e.stopPropagation()}>
            <input ref={champ} autoFocus value={q} placeholder="Rechercher une page : commandes, températures, factures…" aria-label="Rechercher une page"
              onChange={(e) => { setQ(e.target.value); setSel(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, resultats.length - 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
                else if (e.key === "Enter") { e.preventDefault(); aller(resultats[sel]); }
              }} />
            <ul>
              {resultats.map((p, i) => (
                <li key={p.href}>
                  <button type="button" className={i === sel ? "choisi" : ""} onMouseEnter={() => setSel(i)} onClick={() => aller(p)}>
                    <strong>{p.titre}</strong>{p.groupe && <span>{p.groupe}</span>}
                  </button>
                </li>
              ))}
              {resultats.length === 0 && <li className="vide">Aucune page ne correspond.</li>}
            </ul>
            <div className="palette-aide"><kbd>↑</kbd><kbd>↓</kbd> pour choisir · <kbd>Entrée</kbd> pour ouvrir · <kbd>Échap</kbd> pour fermer</div>
          </div>
        </div>
      )}
    </>
  );
}
