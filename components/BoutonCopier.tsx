"use client";

import { useState } from "react";

export default function BoutonCopier({ texte, libelle = "Copier le lien" }: { texte: string; libelle?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="second" onClick={async () => { await navigator.clipboard.writeText(texte); setOk(true); setTimeout(() => setOk(false), 2000); }}>
      {ok ? "Copié ✓" : libelle}
    </button>
  );
}
