"use client";

import { useState, useTransition } from "react";
import { ordonnerTournee } from "@/lib/actions-livraisons";

type Etab = { id: number; nom: string; type: string; adresse: string | null };

// Ordre de passage d'une tournée type : glisser-déposer, flèches, ajout et retrait
export default function ListeOrdonnable({ tourneeId, initiale, disponibles }: { tourneeId: number; initiale: Etab[]; disponibles: (Etab & { tournee: string | null })[] }) {
  const [liste, setListe] = useState(initiale);
  const [glisse, setGlisse] = useState<number | null>(null);
  const [survol, setSurvol] = useState<number | null>(null);
  const [enCours, demarrer] = useTransition();
  const [message, setMessage] = useState("");

  const enregistrer = (l: Etab[]) => {
    setListe(l);
    demarrer(async () => { await ordonnerTournee(tourneeId, l.map((e) => e.id)); setMessage("Ordre enregistré"); setTimeout(() => setMessage(""), 2000); });
  };
  const deplacer = (de: number, vers: number) => {
    if (vers < 0 || vers >= liste.length || de === vers) return;
    const l = [...liste]; const [x] = l.splice(de, 1); l.splice(vers, 0, x); enregistrer(l);
  };
  const libres = disponibles.filter((d) => !liste.some((e) => e.id === d.id));

  return (
    <div>
      <ol className="ordre-liste">
        {liste.map((e, i) => (
          <li key={e.id} draggable
            className={`${glisse === i ? "glisse" : ""}${survol === i && glisse !== i ? " survol" : ""}`}
            onDragStart={() => setGlisse(i)} onDragEnd={() => { setGlisse(null); setSurvol(null); }}
            onDragOver={(ev) => { ev.preventDefault(); setSurvol(i); }}
            onDrop={(ev) => { ev.preventDefault(); if (glisse !== null) deplacer(glisse, i); setGlisse(null); setSurvol(null); }}>
            <span className="poignee" aria-hidden="true">⋮⋮</span>
            <span className="rang">{i + 1}</span>
            <div className="ordre-nom"><strong>{e.nom}</strong><span className="muted">{e.type}{e.adresse ? ` · ${e.adresse}` : ""}</span></div>
            <div className="ordre-actions">
              <button type="button" className="mini" onClick={() => deplacer(i, i - 1)} disabled={i === 0} aria-label="Monter">↑</button>
              <button type="button" className="mini" onClick={() => deplacer(i, i + 1)} disabled={i === liste.length - 1} aria-label="Descendre">↓</button>
              <button type="button" className="mini danger" onClick={() => enregistrer(liste.filter((x) => x.id !== e.id))} aria-label="Retirer de la tournée">✕</button>
            </div>
          </li>
        ))}
        {!liste.length && <li className="vide">Aucun établissement dans cette tournée.</li>}
      </ol>
      <div className="ligne" style={{ marginTop: 12 }}>
        <select id="ajout-etab" defaultValue="" disabled={!libres.length} onChange={(ev) => {
          const d = libres.find((x) => x.id === Number(ev.target.value)); if (!d) return;
          enregistrer([...liste, d]); ev.target.value = "";
        }}>
          <option value="" disabled>{libres.length ? "Ajouter un établissement…" : "Tous les établissements sont placés"}</option>
          {libres.map((d) => <option key={d.id} value={d.id}>{d.nom}{d.tournee ? ` (actuellement : ${d.tournee})` : ""}</option>)}
        </select>
        <span className="muted" aria-live="polite">{enCours ? "Enregistrement…" : message}</span>
      </div>
    </div>
  );
}
