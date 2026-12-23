"use client";
import { useEffect, useRef } from "react";

/** Carte que l'on replie en cliquant sur son titre ; le choix est retenu dans ce navigateur. */
export default function CarteRepliable({ cle, titre, className = "", children }: { cle: string; titre: React.ReactNode; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null), memoire = `replie:${cle}`;
  useEffect(() => { try { if (ref.current && localStorage.getItem(memoire)) ref.current.open = false; } catch { /* stockage refusé : la carte reste ouverte */ } }, [memoire]);
  const retenir = () => { try { if (ref.current?.open) localStorage.removeItem(memoire); else localStorage.setItem(memoire, "1"); } catch { /* idem */ } };
  // Le suivi porte sur cette carte seule, pas sur les « Voir le détail » qu'elle contient
  return <details ref={ref} open className={`carte carte-repliable ${className}`} onToggle={(e) => { if (e.target === ref.current) retenir(); }}><summary>{titre}</summary>{children}</details>;
}
