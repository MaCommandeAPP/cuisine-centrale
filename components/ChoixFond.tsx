"use client";

import { useState } from "react";
import { COOKIE_FOND, FONDS, type Fond } from "@/lib/fond-accueil";

// Pastilles qui changent le fond d'écran de l'accueil ; le choix est gardé un an sur l'appareil
export default function ChoixFond({ initial }: { initial: Fond }) {
  const [fond, setFond] = useState(initial);
  const choisir = (f: Fond, bouton: HTMLElement) => {
    setFond(f);
    bouton.closest<HTMLElement>(".bureau")!.dataset.fond = f;
    document.cookie = `${COOKIE_FOND}=${f}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <div className="choix-fond" role="group" aria-label="Fond d'écran">
      {FONDS.map((f) => (
        <button key={f.cle} type="button" data-fond={f.cle} aria-pressed={f.cle === fond} aria-label={`Fond ${f.nom.toLowerCase()}`} title={`Fond ${f.nom.toLowerCase()}`} onClick={(e) => choisir(f.cle, e.currentTarget)}><span /></button>
      ))}
    </div>
  );
}
