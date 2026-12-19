"use client";

// Signalement d'un problème sur la route par le chauffeur : type, retard estimé (facultatif), message.
// La position GPS du téléphone est jointe automatiquement pour calculer le temps restant jusqu'au prochain arrêt.
import { useEffect, useState } from "react";

export default function FormIncident({ tourneeJourId, types, action }: { tourneeJourId: number; types: { v: string; libelle: string }[]; action: (f: FormData) => void }) {
  const [pos, setPos] = useState<{ lat: number; lon: number } | null>(null);
  const [type, setType] = useState("");
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => {
    if (!navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition((p) => setPos({ lat: p.coords.latitude, lon: p.coords.longitude }), () => {}, { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(id);
  }, []);
  return (
    <form action={action} onSubmit={() => setEnvoi(true)} className="ch-incident">
      <input type="hidden" name="id" value={tourneeJourId} />
      <input type="hidden" name="latitude" value={pos?.lat ?? ""} />
      <input type="hidden" name="longitude" value={pos?.lon ?? ""} />
      <div className="ch-types-incident" role="radiogroup" aria-label="Type de problème">
        {types.map((t) => (
          <label key={t.v} className={type === t.v ? "choisi" : ""}>
            <input type="radio" name="type" value={t.v} required checked={type === t.v} onChange={() => setType(t.v)} /> {t.libelle}
          </label>
        ))}
      </div>
      <label>Retard que vous estimez (minutes, facultatif)<input name="retardDeclare" type="number" inputMode="numeric" min="0" max="600" placeholder="ex. 20" /></label>
      <label>Précisions (facultatif)<input name="message" placeholder="ex. accident A6 sortie Anse, circulation sur une voie" /></label>
      <p className="ch-muted">{pos ? "Votre position GPS sera jointe pour calculer le temps restant." : "Position GPS en attente : le calcul se fera sur le planning si elle n'est pas disponible."}</p>
      <button className="ch-bouton alerte" disabled={envoi}>{envoi ? "Envoi…" : "Prévenir la cuisine"}</button>
    </form>
  );
}
