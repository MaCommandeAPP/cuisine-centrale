"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { EspaceApps } from "@/lib/apps";

// Recherche rapide (Ctrl/⌘ + K) : n'importe quelle page de toutes les apps, et les raccourcis de l'espace.
type Page = { href: string; titre: string; groupe: string };

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const toutesLesPages = (espace: EspaceApps): Page[] => [
  ...(espace.sansAccueil ? [] : [{ href: espace.accueil, titre: "Accueil", groupe: "Toutes les apps" }]),
  ...espace.apps.flatMap((a) => a.pages.filter((p) => !p.nouvelOnglet).map((p) => ({ href: p.href, titre: p.titre, groupe: p.onglet ? `${a.titre} › ${p.onglet}` : a.titre }))),
  ...(espace.raccourcis ?? []),
];

export default function RechercheRapide({ espace }: { espace: EspaceApps }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const champ = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOuvert((o) => !o); }
      else if (e.key === "Escape") setOuvert(false);
    };
    window.addEventListener("keydown", clavier);
    return () => window.removeEventListener("keydown", clavier);
  }, []);
  useEffect(() => { if (ouvert) { setQ(""); setSel(0); setTimeout(() => champ.current?.focus(), 10); } }, [ouvert]);

  const resultats = useMemo(() => {
    if (!ouvert) return [];
    const mots = norm(q).split(/\s+/).filter(Boolean);
    return toutesLesPages(espace).filter((p) => { const t = norm(`${p.titre} ${p.groupe}`); return mots.every((m) => t.includes(m)); }).slice(0, 12);
  }, [q, ouvert, espace]);
  const aller = (p?: Page) => { if (!p) return; setOuvert(false); router.push(p.href); };

  return (
    <>
      <button type="button" className="recherche-rapide" onClick={() => setOuvert(true)} aria-label="Aller à une page" title="Aller à une page (Ctrl ou ⌘ + K)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <span>Aller à une page…</span><kbd>Ctrl K</kbd>
      </button>
      {ouvert && createPortal(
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
        </div>, document.body)}
    </>
  );
}
