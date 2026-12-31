"use client";

import { useEffect, useRef } from "react";

/** Bouton qui ouvre une petite liste (Créer, Afficher, Ouvrir…) ; se ferme au clic ailleurs, au choix d'un lien ou avec Échap. classe : autre apparence du bouton. */
export default function Menu({ titre, etiquette, principal = false, classe, children }: { titre: React.ReactNode; etiquette?: string; principal?: boolean; classe?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const fermer = (e: Event) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent) { if (e.key === "Escape") { d.open = false; d.querySelector("summary")?.focus(); } }
      else if (!d.contains(e.target as Node) || (e.target as Element).closest("a")) d.open = false;
    };
    const defiler = () => { if (ref.current?.open) ref.current.open = false; };
    document.addEventListener("click", fermer);
    document.addEventListener("keydown", fermer);
    window.addEventListener("scroll", defiler);
    return () => { document.removeEventListener("click", fermer); document.removeEventListener("keydown", fermer); window.removeEventListener("scroll", defiler); };
  }, []);
  // Posée par rapport à l'écran : dans un tableau qui défile, la liste serait coupée
  const placer = () => {
    const d = ref.current, liste = d?.querySelector<HTMLElement>(".menu-liste");
    if (!d?.open || !liste) return;
    const b = d.getBoundingClientRect(), dessous = b.bottom + 4, haut = dessous + liste.offsetHeight > innerHeight - 70 ? Math.max(8, b.top - 4 - liste.offsetHeight) : dessous;
    liste.style.top = `${haut}px`;
    liste.style.left = `${Math.max(8, Math.min(b.right - liste.offsetWidth, document.documentElement.clientWidth - liste.offsetWidth - 8))}px`;
  };
  return <details ref={ref} className="menu-bouton" onToggle={placer}><summary className={classe ?? `bouton${principal ? "" : " second"}`} aria-label={etiquette} title={classe ? etiquette : undefined}>{titre}</summary><div className="menu-liste">{children}</div></details>;
}
