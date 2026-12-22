"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icone from "./Icone";

/** Lien du menu de gauche. « actif » : décidé par le menu quand il connaît toutes ses pages, sinon d'après l'adresse. */
export default function LienMenu({ href, icone, children, nouvelOnglet, exact, actif }: { href: string; icone: string; children: React.ReactNode; nouvelOnglet?: boolean; exact?: boolean; actif?: boolean }) {
  const chemin = usePathname();
  const estActif = actif ?? (chemin === href || (!exact && chemin.startsWith(`${href}/`)));
  return (
    <Link href={href} className={`lien${estActif ? " actif" : ""}`} target={nouvelOnglet ? "_blank" : undefined} data-icone={icone}>
      <Icone nom={icone} />{children}
    </Link>
  );
}
