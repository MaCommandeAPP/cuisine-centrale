"use client";

import { useEffect, useRef } from "react";

/** Carte repliée (formulaire de création…), ouverte par un lien « #id » ou quand la page le demande. Elle reste ensuite comme la personne l'a laissée. */
export default function Depliable({ id, titre, ouvert = false, children }: { id: string; titre: string; ouvert?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (ouvert && ref.current) ref.current.open = true; }, [ouvert]);
  useEffect(() => {
    const lire = () => { if (location.hash === `#${id}` && ref.current) { ref.current.open = true; ref.current.scrollIntoView({ block: "start" }); } };
    lire();
    window.addEventListener("hashchange", lire);
    return () => window.removeEventListener("hashchange", lire);
  }, [id]);
  return <details ref={ref} id={id} className="carte depliable"><summary>{titre}</summary><div className="depliable-corps">{children}</div></details>;
}
