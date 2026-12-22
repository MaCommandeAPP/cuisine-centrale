"use client";

import { useRef, type ReactNode } from "react";
import s from "./SiteVitrine.module.css";

/** Bande de cartes qui défile, avec une flèche ronde de chaque côté. */
export default function Carrousel({ nom, children }: { nom: string; children: ReactNode }) {
  const piste = useRef<HTMLDivElement>(null);
  const aller = (sens: number) => {
    const p = piste.current;
    if (p) p.scrollBy({ left: sens * (p.firstElementChild?.getBoundingClientRect().width ?? p.clientWidth) });
  };
  return (
    <div className={s.carrousel}>
      <button type="button" className={s.fleche} onClick={() => aller(-1)} aria-label={`${nom} : précédent`}>‹</button>
      <div ref={piste} className={s.piste} tabIndex={0} role="group" aria-label={nom}>{children}</div>
      <button type="button" className={s.fleche} onClick={() => aller(1)} aria-label={`${nom} : suivant`}>›</button>
    </div>
  );
}
