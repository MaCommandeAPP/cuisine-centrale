"use client";

import { useState, useTransition } from "react";
import { changerStatutCommande } from "@/lib/actions";

const COULEUR: Record<string, string> = { BROUILLON: "orange", ENVOYEE: "bleu", VERROUILLEE: "bleu", EN_PRODUCTION: "violet", PREPAREE: "violet", EN_LIVRAISON: "cyan", LIVREE: "vert", FACTUREE: "gris" };

// Changement de statut d'une commande en un clic, sans recharger la page
export default function StatutRapide({ id, statut, libelles }: { id: number; statut: string; libelles: Record<string, string> }) {
  const [valeur, setValeur] = useState(statut);
  const [enCours, demarrer] = useTransition();
  const [ok, setOk] = useState(false);
  return (
    <span className={`statut-rapide ${COULEUR[valeur] ?? ""}${enCours ? " occupe" : ""}`}>
      {/* form : détaché du formulaire de la liste, dont l'envoi remettrait le sélecteur sur le premier statut */}
      <select form="statut-rapide" value={valeur} aria-label="Statut de la commande" onChange={(e) => {
        const v = e.target.value; const avant = valeur; setValeur(v);
        demarrer(async () => {
          const r = await changerStatutCommande(id, v);
          if (!r?.ok) setValeur(avant); else { setOk(true); setTimeout(() => setOk(false), 1500); }
        });
      }}>
        {Object.entries(libelles).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      {ok && <span className="coche-ok" aria-hidden="true">✓</span>}
    </span>
  );
}
