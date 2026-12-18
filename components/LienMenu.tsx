"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icone from "./Icone";

export default function LienMenu({ href, icone, children, nouvelOnglet, exact }: { href: string; icone: string; children: React.ReactNode; nouvelOnglet?: boolean; exact?: boolean }) {
  const chemin = usePathname();
  // Le lien le plus précis gagne (« Plans enregistrés » plutôt que « Plan de production »)
  const actif = href === "/" || exact ? chemin === href : chemin === href || (chemin.startsWith(href + "/") && !(href === "/production" && chemin.startsWith("/production/historique")) && !(href === "/admin/gestion" && chemin.startsWith("/admin/gestion/parametres")));
  return (
    <Link href={href} className={`lien${actif ? " actif" : ""}`} target={nouvelOnglet ? "_blank" : undefined}>
      <Icone nom={icone} />{children}
    </Link>
  );
}
