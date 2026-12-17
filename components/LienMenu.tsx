"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icone from "./Icone";

export default function LienMenu({ href, icone, children, nouvelOnglet }: { href: string; icone: string; children: React.ReactNode; nouvelOnglet?: boolean }) {
  const chemin = usePathname();
  const actif = href === "/" ? chemin === "/" : chemin.startsWith(href);
  return (
    <Link href={href} className={`lien${actif ? " actif" : ""}`} target={nouvelOnglet ? "_blank" : undefined}>
      <Icone nom={icone} />{children}
    </Link>
  );
}
