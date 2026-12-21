"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import OngletsTravail from "./OngletsTravail";

// Barre du haut commune à tous les espaces qui ont un menu latéral :
// fil d'Ariane, recherche rapide de n'importe quelle page (Ctrl/⌘ + K),
// menu repliable sur ordinateur et menu tiroir sur tablette ou téléphone.
type Page = { href: string; titre: string; groupe: string; espace: string };
type Onglet = { href: string; titre: string; icone: string; actif: boolean };

// Téléphone : barre d'onglets en bas, tirée du menu latéral (accueil + première page de chaque section)
function lireOnglets(): Onglet[] {
  const nav = document.querySelector("nav.menu");
  if (!nav) return [];
  const utile = (a: HTMLAnchorElement | null) => !!a && !!a.getAttribute("href") && a.target !== "_blank";
  const onglets: Onglet[] = [];
  const directs = Array.from(nav.querySelectorAll<HTMLAnchorElement>(":scope > a.lien")).filter(utile);
  const accueil = directs.find((a) => /tableau de bord/i.test(a.textContent ?? "")) ?? directs[0];
  if (accueil) onglets.push({ href: accueil.getAttribute("href")!, titre: "Accueil", icone: accueil.querySelector("svg")?.outerHTML ?? "", actif: accueil.classList.contains("actif") });
  // Sections ouvertes d'abord ; on laisse de côté les listes (« Mes codes de gestion (3) »)
  const groupes = Array.from(nav.querySelectorAll<HTMLElement>(".groupe-menu"))
    .filter((g) => !/\(\d+\)/.test(g.querySelector(".groupe-nom")?.textContent ?? ""))
    .sort((a, b) => Number(b.classList.contains("ouvert") || b.classList.contains("contient-actif")) - Number(a.classList.contains("ouvert") || a.classList.contains("contient-actif")));
  groupes.forEach((g) => {
    if (onglets.length >= 4) return;
    const a = Array.from(g.querySelectorAll<HTMLAnchorElement>("a.lien")).find(utile);
    if (!a || onglets.some((o) => o.href === a.getAttribute("href"))) return;
    const titre = (g.querySelector(".groupe-nom")?.textContent ?? a.textContent ?? "").replace(/\s*\(.*\)$/, "").trim();
    onglets.push({ href: a.getAttribute("href")!, titre, icone: a.querySelector("svg")?.outerHTML ?? "", actif: g.classList.contains("contient-actif") });
  });
  return onglets;
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function lirePages(): Page[] {
  const nav = document.querySelector("nav.menu");
  if (!nav) return [];
  const espace = nav.querySelector(".marque strong")?.textContent?.trim() ?? "";
  const vus = new Set<string>();
  const pages: Page[] = [];
  nav.querySelectorAll<HTMLAnchorElement>("a.lien").forEach((a) => {
    const href = a.getAttribute("href") ?? "";
    if (!href || vus.has(href) || a.target === "_blank") return;
    vus.add(href);
    const groupe = a.closest(".groupe-menu")?.querySelector(".groupe-nom")?.textContent?.trim()
      ?? (() => { let e = a.previousElementSibling; while (e && !e.classList.contains("groupe")) e = e.previousElementSibling; return e?.textContent?.trim() ?? ""; })();
    pages.push({ href, titre: (a.textContent ?? "").trim(), groupe: groupe.replace(/\s*\(.*\)$/, ""), espace });
  });
  // Le module HACCP a ses propres pages : on les propose aussi dans la recherche
  for (const p of [...pages]) {
    const m = p.href.match(/^\/haccp\/[^/]+$/);
    if (!m) continue;
    for (const [suffixe, titre] of SOUS_HACCP) {
      const href = `${p.href}/${suffixe}`;
      if (!vus.has(href)) { vus.add(href); pages.push({ href, titre, groupe: "HACCP", espace }); }
    }
  }
  return pages;
}

const SOUS_HACCP: [string, string][] = [
  ["receptions", "Réception et lots"], ["temperatures", "Températures des enceintes"], ["cuissons", "Cuissons et refroidissement"],
  ["plats-temoins", "Plats témoins"], ["nettoyage", "Nettoyage et désinfection"], ["tracabilite", "Traçabilité des lots"],
  ["non-conformites", "Non-conformités"], ["controles", "Contrôles périodiques"], ["livraisons", "Températures de livraison"],
  ["registre", "Registre HACCP imprimable"], ["parametres", "Paramétrage HACCP"],
];

export default function Ergonomie() {
  const chemin = usePathname();
  const router = useRouter();
  const [actif, setActif] = useState(false);
  const [pages, setPages] = useState<Page[]>([]);
  const [onglets, setOnglets] = useState<Onglet[]>([]);
  const [ariane, setAriane] = useState<{ groupe: string; titre: string } | null>(null);
  const [ouvert, setOuvert] = useState(false);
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
      const contexte = document.querySelector("[data-contexte]")?.getAttribute("data-contexte");
      if (contexte) {
        const page = document.querySelector("nav.menu a.lien.actif")?.textContent?.trim() || document.querySelector("main h1, main h2")?.textContent?.trim();
        voulu.current = page ? `${page} · ${contexte}` : contexte;
        document.title = voulu.current;
      } else voulu.current = "";
      const nav = document.querySelector("nav.menu");
      setActif(!!nav);
      document.body.classList.toggle("avec-barre", !!nav);
      if (!nav) return;
      setPages(lirePages());
      setOnglets(lireOnglets());
      // Infobulle sur chaque lien, utile quand le menu est replié en icônes
      nav.querySelectorAll<HTMLAnchorElement>("a.lien").forEach((l) => { if (!l.title) l.title = (l.textContent ?? "").trim(); });
      const a = nav.querySelector<HTMLAnchorElement>("a.lien.actif");
      const g = a?.closest(".groupe-menu")?.querySelector(".groupe-nom")?.textContent?.trim();
      setAriane(a ? { groupe: (g ?? "").replace(/\s*\(.*\)$/, ""), titre: (a.textContent ?? "").trim() } : null);
    }, 30);
    document.body.classList.remove("menu-ouvert");
    return () => clearTimeout(t);
  }, [chemin]);

  useEffect(() => {
    if (localStorage.getItem("menu-replie") === "1") document.body.classList.add("menu-replie");
    const clavier = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPages(lirePages()); setOuvert((o) => !o); }
      else if (e.key === "Escape") { setOuvert(false); document.body.classList.remove("menu-ouvert"); }
    };
    window.addEventListener("keydown", clavier);
    return () => window.removeEventListener("keydown", clavier);
  }, []);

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
        <button type="button" className="barre-bouton bouton-tiroir" aria-label="Ouvrir le menu" onClick={() => document.body.classList.toggle("menu-ouvert")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <button type="button" className="barre-bouton bouton-replier" aria-label="Replier ou déplier le menu" title="Replier / déplier le menu"
          onClick={() => { const r = document.body.classList.toggle("menu-replie"); localStorage.setItem("menu-replie", r ? "1" : "0"); }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4h16v16H4zM9 4v16M15 10l-2 2 2 2" /></svg>
        </button>
        <nav className="ariane" aria-label="Fil d'Ariane">
          {ariane ? <>{ariane.groupe && <><span>{ariane.groupe}</span><span className="sep">›</span></>}<strong>{ariane.titre}</strong></> : null}
        </nav>
        <a href="/profil" className="barre-bouton bouton-profil" title="Revenir à mon profil (choisir un autre établissement)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>
          <span>Mon profil</span>
        </a>
        <button type="button" className="recherche-rapide" onClick={() => { setPages(lirePages()); setOuvert(true); }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <span>Aller à une page…</span><kbd>Ctrl K</kbd>
        </button>
      </header>
      <OngletsTravail chemin={chemin} />
      <div className="voile-tiroir no-print" onClick={() => document.body.classList.remove("menu-ouvert")} />
      {onglets.length > 1 && (
        <nav className="onglets-bas no-print" aria-label="Navigation rapide">
          {onglets.map((o) => (
            <a key={o.href} href={o.href} className={o.actif ? "actif" : ""} aria-current={o.actif ? "page" : undefined}
              onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); router.push(o.href); }}>
              <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: o.icone }} style={{ display: "contents" }} />
              <span>{o.titre}</span>
            </a>
          ))}
          <button type="button" onClick={() => document.body.classList.toggle("menu-ouvert")} aria-label="Ouvrir le menu complet">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            <span>Menu</span>
          </button>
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
