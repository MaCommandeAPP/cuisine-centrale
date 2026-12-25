"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { COMPARAISONS, PERIODES, type Comparaison, type Periode } from "@/lib/siege-calcul";

type Groupe = { titre: string; options: { valeur: string; libelle: string }[] };

/** Réglages de l'analyse sur une seule ligne : mois, durée, comparaison et sites. Chaque choix s'applique aussitôt. */
export default function BarreAnalyse({ mois, precedent, suivant, choixMois, periode, comparer, filtre, groupes }: {
  mois: string; precedent: string; suivant: string; choixMois: { valeur: string; libelle: string }[]; periode: Periode; comparer: Comparaison; filtre: string; groupes: Groupe[];
}) {
  const router = useRouter(), [enCours, charger] = useTransition();
  const aller = (x: Record<string, string>) => charger(() => router.push(`/admin?${new URLSearchParams(Object.entries({ mois, periode, comparer, sites: filtre, ...x }).filter(([, v]) => v))}`, { scroll: false }));
  return (
    <div className="barre-analyse no-print" role="group" aria-label="Réglages de l'analyse" aria-busy={enCours}>
      <div className="ba-mois">
        <button type="button" className="second" aria-label="Mois précédent" onClick={() => aller({ mois: precedent })}>←</button>
        <select aria-label="Mois" value={mois} onChange={(e) => aller({ mois: e.target.value })}>{choixMois.map((m) => <option key={m.valeur} value={m.valeur}>{m.libelle}</option>)}</select>
        <button type="button" className="second" aria-label="Mois suivant" onClick={() => aller({ mois: suivant })}>→</button>
      </div>
      <div className="ba-segments" role="group" aria-label="Durée">
        {PERIODES.map((p) => <button key={p.cle} type="button" className={p.cle === periode ? "actif" : ""} aria-pressed={p.cle === periode} onClick={() => aller({ periode: p.cle })}>{p.libelle}</button>)}
      </div>
      <label>Sites<select value={filtre} onChange={(e) => aller({ sites: e.target.value })}>
        <option value="">Tous les sites</option>
        {groupes.map((g) => <optgroup key={g.titre} label={g.titre}>{g.options.map((o) => <option key={o.valeur} value={o.valeur}>{o.libelle}</option>)}</optgroup>)}
      </select></label>
      <label>Comparer à<select value={comparer} onChange={(e) => aller({ comparer: e.target.value })}>{COMPARAISONS.map((c) => <option key={c.cle} value={c.cle}>{c.libelle}</option>)}</select></label>
    </div>
  );
}
