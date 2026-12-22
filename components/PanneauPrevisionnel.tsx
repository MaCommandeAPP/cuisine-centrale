"use client";

import { useEffect, useRef, useState } from "react";
import { genererPrevisionnel, supprimerPrevisionnel } from "@/lib/actions";

// Génération du prévisionnel : à placer dans le formulaire qui contient les cases « sel » de la liste des commandes
export default function PanneauPrevisionnel({ refJour, maxJour, maxJourSemaine, semaines, libelleJour, libelleSemaine }: {
  refJour: string; maxJour: string; maxJourSemaine: string; semaines: { valeur: string; libelle: string }[]; libelleJour: string; libelleSemaine: string;
}) {
  const zone = useRef<HTMLDivElement>(null);
  const [ouvert, setOuvert] = useState(false);
  const [coches, setCoches] = useState(0);
  const [qui, setQui] = useState<"tous" | "selection">("tous");
  const [base, setBase] = useState<"jour" | "semaine">("jour");
  const [cible, setCible] = useState<"jour" | "semaine">("jour");
  useEffect(() => {
    const form = zone.current?.closest("form");
    if (!form) return;
    let avant = 0;
    const compter = () => {
      const n = form.querySelectorAll('input[name="sel"]:checked').length;
      // Cocher un premier client propose la sélection ; tout décocher revient à tous les clients
      if ((n > 0) !== (avant > 0)) setQui(n ? "selection" : "tous");
      avant = n;
      setCoches(n);
    };
    compter();
    form.addEventListener("change", compter);
    return () => form.removeEventListener("change", compter);
  }, []);
  const vide = qui === "selection" && !coches;
  return (
    <div ref={zone} className="no-print">
      <p className="ligne">
        <button type="button" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>Générer le prévisionnel</button>
      </p>
      {ouvert && (
        <div className="carte previsionnel">
          <fieldset>
            <legend>Pour quels clients ?</legend>
            <div className="coches">
              <label><input type="radio" name="qui" value="tous" checked={qui === "tous"} onChange={() => setQui("tous")} />Tous les clients</label>
              <label><input type="radio" name="qui" value="selection" checked={qui === "selection"} onChange={() => setQui("selection")} />Clients cochés ({coches})</label>
            </div>
            {vide && <p className="muted">Cochez les clients voulus dans la liste ci-dessous.</p>}
          </fieldset>
          <fieldset>
            <legend>D&apos;après quelles commandes ?</legend>
            <div className="coches">
              <label><input type="radio" name="base" value="jour" checked={base === "jour"} onChange={() => setBase("jour")} />Un jour précis</label>
              <label><input type="radio" name="base" value="semaine" checked={base === "semaine"} onChange={() => setBase("semaine")} />Une semaine</label>
              {base === "jour"
                ? <input key="jour" type="date" name="refJour" aria-label="Jour de référence" defaultValue={refJour} max={cible === "semaine" ? maxJourSemaine : maxJour} required />
                : <select key="semaine" name="refSemaine" aria-label="Semaine de référence">{semaines.map((s) => <option key={s.valeur} value={s.valeur}>{s.libelle}</option>)}</select>}
            </div>
            <p className="muted">{base === "jour" ? "Reprend le nombre de repas commandés ce jour-là." : "Reprend chaque jour le même jour de la semaine choisie : lundi d'après lundi, mardi d'après mardi…"}</p>
          </fieldset>
          <fieldset>
            <legend>Quelle période prévoir ?</legend>
            <div className="coches">
              <label><input type="radio" name="cible" value="jour" checked={cible === "jour"} onChange={() => setCible("jour")} />{libelleJour}</label>
              <label><input type="radio" name="cible" value="semaine" checked={cible === "semaine"} onChange={() => setCible("semaine")} />{libelleSemaine}</label>
            </div>
          </fieldset>
          <div className="ligne">
            <button formAction={genererPrevisionnel} disabled={vide}>Générer</button>
            <button className="second" formAction={supprimerPrevisionnel} formNoValidate disabled={vide}>Supprimer le prévisionnel</button>
            <span className="muted">Un prévisionnel déjà généré est remplacé. Les commandes réelles ne changent pas.</span>
          </div>
        </div>
      )}
    </div>
  );
}
