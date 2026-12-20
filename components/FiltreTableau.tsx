"use client";

import { useEffect, useState } from "react";

// Recherche et filtres instantanés sur les lignes marquées data-texte / data-filtre dans un conteneur
export default function FiltreTableau({ cible, filtres, placeholder = "Rechercher…", initial = "" }: { cible: string; filtres: { valeur: string; libelle: string }[]; placeholder?: string; initial?: string }) {
  const [texte, setTexte] = useState("");
  const [filtre, setFiltre] = useState(initial);
  const [visibles, setVisibles] = useState<number | null>(null);
  useEffect(() => {
    const zone = document.getElementById(cible);
    if (!zone) return;
    const t = texte.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
    let n = 0;
    zone.querySelectorAll<HTMLElement>("[data-texte]").forEach((el) => {
      const ok = (!t || (el.dataset.texte ?? "").includes(t)) && (!filtre || (el.dataset.filtre ?? "").split(" ").includes(filtre));
      el.hidden = !ok;
      if (ok) n++;
    });
    setVisibles(n);
  }, [texte, filtre, cible]);
  return (
    <div className="filtres no-print">
      <input type="search" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder={placeholder} aria-label="Rechercher" />
      <div className="puces">
        <button type="button" className={!filtre ? "actif" : ""} onClick={() => setFiltre("")}>Tout</button>
        {filtres.map((f) => <button key={f.valeur} type="button" className={filtre === f.valeur ? "actif" : ""} onClick={() => setFiltre(filtre === f.valeur ? "" : f.valeur)}>{f.libelle}</button>)}
      </div>
      {visibles !== null && (texte || filtre) && <span className="muted">{visibles} résultat(s)</span>}
    </div>
  );
}
