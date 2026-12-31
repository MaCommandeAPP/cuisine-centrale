"use client";

import { useEffect, useState } from "react";
import { FUSEAU } from "@/lib/dates";

const heure = (d: Date) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU }).format(d);
const jour = (d: Date) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: FUSEAU }).format(d).replace(/^./, (c) => c.toUpperCase());

// Heure et date de Paris, mises à jour à chaque minute. Vides jusqu'à l'affichage : le serveur n'a pas la même seconde.
export default function Horloge({ carte = false }: { carte?: boolean }) {
  const [d, setD] = useState<Date | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const suivre = () => { const n = new Date(); setD(n); t = setTimeout(suivre, 60000 - (n.getTime() % 60000)); };
    suivre();
    return () => clearTimeout(t);
  }, []);
  return <div className={carte ? "bureau-carte horloge" : "horloge"}><time>{d ? heure(d) : "\u00a0"}</time><span>{d ? jour(d) : "\u00a0"}</span></div>;
}
