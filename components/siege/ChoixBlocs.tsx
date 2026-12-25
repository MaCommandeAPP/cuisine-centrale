"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BLOCS_SIEGE, COOKIE_BLOCS, type BlocSiege } from "@/lib/siege-calcul";
import Menu from "./Menu";

/** Blocs affichés sur l'accueil du siège, retenus dans ce navigateur. */
export default function ChoixBlocs({ masques }: { masques: BlocSiege[] }) {
  const [caches, setCaches] = useState(masques), [, rafraichir] = useTransition(), router = useRouter();
  const basculer = (cle: BlocSiege) => {
    const l = caches.includes(cle) ? caches.filter((x) => x !== cle) : [...caches, cle];
    setCaches(l);
    document.cookie = `${COOKIE_BLOCS}=${l.join(".")}; path=/; samesite=lax; max-age=31536000`;
    rafraichir(() => router.refresh());
  };
  return (
    <Menu titre="Personnaliser">
      <span className="menu-titre">Afficher sur l&apos;accueil</span>
      {BLOCS_SIEGE.map((b) => <label key={b.cle}><input type="checkbox" checked={!caches.includes(b.cle)} onChange={() => basculer(b.cle)} /> {b.libelle}</label>)}
    </Menu>
  );
}
