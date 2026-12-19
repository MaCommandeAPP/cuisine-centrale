"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Section repliable du menu latéral : ouverte d'office si elle contient la page affichée, état mémorisé
export default function GroupeMenu({ id, titre, chemins, children, ouvertParDefaut = false }: { id: string; titre: string; chemins: string[]; children: React.ReactNode; ouvertParDefaut?: boolean }) {
  const chemin = usePathname();
  const contientActif = chemins.some((c) => (c === "/" ? chemin === "/" : chemin === c || chemin.startsWith(c + "/")));
  const [ouvert, setOuvert] = useState(ouvertParDefaut || contientActif);
  useEffect(() => {
    const m = localStorage.getItem(`menu-${id}`);
    if (contientActif) setOuvert(true);
    else if (m !== null) setOuvert(m === "1");
  }, [id, contientActif]);
  const basculer = () => { const v = !ouvert; setOuvert(v); localStorage.setItem(`menu-${id}`, v ? "1" : "0"); };
  return (
    <div className={`groupe-menu${ouvert ? " ouvert" : ""}${contientActif ? " contient-actif" : ""}`}>
      <button type="button" className="groupe-titre" onClick={basculer} aria-expanded={ouvert}>
        <span className="groupe-nom">{titre}</span><span className="chevron" aria-hidden="true">›</span>
      </button>
      <div className="groupe-liens" hidden={!ouvert}>{children}</div>
    </div>
  );
}
