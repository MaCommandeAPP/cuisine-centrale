"use client";

import { useEffect, useState } from "react";

// Onglets : un seul panneau affiché à l'écran, tous à l'impression (selon le choix)
export default function Onglets({ onglets }: { onglets: { id: string; titre: string; badge?: string | number; contenu: React.ReactNode }[] }) {
  const [actif, setActif] = useState(onglets[0]?.id);
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (onglets.some((o) => o.id === h)) setActif(h);
  }, [onglets]);
  const choisir = (id: string) => { setActif(id); history.replaceState(null, "", `#${id}`); };
  return (
    <>
      <div className="onglets no-print" role="tablist">
        {onglets.map((o) => (
          <button key={o.id} type="button" role="tab" aria-selected={actif === o.id} className={actif === o.id ? "actif" : ""} onClick={() => choisir(o.id)}>
            {o.titre}{o.badge !== undefined && <span className="compte">{o.badge}</span>}
          </button>
        ))}
      </div>
      {onglets.map((o) => (
        <section key={o.id} role="tabpanel" className={`panneau${actif === o.id ? " visible" : ""}`} data-onglet={o.id}>
          <h3 className="titre-impression">{o.titre}</h3>
          {o.contenu}
        </section>
      ))}
    </>
  );
}
