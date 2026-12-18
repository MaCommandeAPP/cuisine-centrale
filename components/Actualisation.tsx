"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

// Mise à jour automatique de la page (données serveur) sans rechargement, en pause quand l'onglet est masqué
export default function Actualisation({ secondes = 30 }: { secondes?: number }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [pause, setPause] = useState(false);
  const [derniere, setDerniere] = useState<Date | null>(null);
  const [, tic] = useState(0);

  useEffect(() => { setDerniere(new Date()); }, []);
  useEffect(() => {
    if (pause) return;
    const actualiser = () => { if (document.visibilityState === "visible") demarrer(() => { router.refresh(); setDerniere(new Date()); }); };
    const minuteur = setInterval(actualiser, secondes * 1000);
    const horloge = setInterval(() => tic((n) => n + 1), 5000);
    document.addEventListener("visibilitychange", actualiser);
    return () => { clearInterval(minuteur); clearInterval(horloge); document.removeEventListener("visibilitychange", actualiser); };
  }, [pause, secondes, router]);

  const ecart = derniere ? Math.round((Date.now() - derniere.getTime()) / 1000) : 0;
  return (
    <div className={`direct no-print${pause ? " en-pause" : ""}`} aria-live="polite">
      <span className={`point${enCours ? " charge" : ""}`} />
      <span>{pause ? "Mises à jour en pause" : enCours ? "Mise à jour…" : `En direct · ${ecart < 10 ? "à l'instant" : `il y a ${ecart} s`}`}</span>
      <button type="button" className="lien-bouton" onClick={() => demarrer(() => { router.refresh(); setDerniere(new Date()); })}>Actualiser</button>
      <button type="button" className="lien-bouton" onClick={() => setPause((p) => !p)}>{pause ? "Reprendre" : "Pause"}</button>
    </div>
  );
}
