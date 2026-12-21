"use client";
import { useEffect, useRef, useState } from "react";

type Etat = { etat?: string; etape?: string | null; erreur?: string | null; redemarrage?: string | null; versionApres?: string | null } | null;

/** Suit la mise à jour en cours et recharge la page quand l'application a redémarré. */
export default function SuiviMiseAJour({ initial, base = "/admin/mise-a-jour" }: { initial: Etat; base?: string }) {
  const [etat, setEtat] = useState<Etat>(initial);
  const [horsLigne, setHorsLigne] = useState(false);
  const fini = useRef(false);

  useEffect(() => {
    const t = setInterval(async () => {
      if (fini.current) return;
      try {
        const r = await fetch(`${base}/etat`, { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const d = await r.json();
        setHorsLigne(false);
        setEtat(d.etat);
        const e = d.etat as Etat;
        if ((e?.etat === "ok" || e?.etat === "erreur") && (e.redemarrage === "fait" || e.redemarrage === "manuel")) {
          fini.current = true;
          setTimeout(() => window.location.replace(`${base}?fin=1`), 1500);
        }
      } catch {
        setHorsLigne(true); // le serveur redémarre
      }
    }, 2000);
    return () => clearInterval(t);
  }, [base]);

  return (
    <div className="carte maj-suivi" role="status">
      <span className="rond-attente" />
      <div>
        <strong>{horsLigne ? "L'application redémarre…" : etat?.etat === "ok" ? "Mise à jour installée, redémarrage…" : etat?.etat === "erreur" ? "La mise à jour a échoué" : "Mise à jour en cours…"}</strong>
        <div className="muted">{horsLigne ? "La page se rechargera toute seule dans quelques secondes." : etat?.etape ?? "Patientez, cela prend en général 1 à 3 minutes."}</div>
      </div>
    </div>
  );
}
