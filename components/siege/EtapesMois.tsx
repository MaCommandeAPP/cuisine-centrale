import Link from "next/link";
import type { UtilisateurConnecte } from "@/lib/auth";
import type { DroitSiege } from "@/lib/droits";

const ETAPES: { cle: string; titre: string; droit: DroitSiege }[] = [
  { cle: "suivi", titre: "Suivi des saisies", droit: "siege_cloture" }, { cle: "envois", titre: "Factures", droit: "siege_factures" }, { cle: "cessions", titre: "Cessions", droit: "siege_cessions" },
  { cle: "controle", titre: "Contrôle des comptes", droit: "siege_controle" }, { cle: "cloture", titre: "Clôture", droit: "siege_cloture" },
];

/** Les étapes du contrôle d'un mois, dans l'ordre où le siège les fait : on passe de l'une à l'autre en gardant le mois. */
export default function EtapesMois({ u, ici, mois }: { u: UtilisateurConnecte; ici: string; mois: string }) {
  const ouvertes = ETAPES.filter((e) => u.role === "ADMIN" || u.droits.includes(e.droit));
  if (ouvertes.length < 2) return null;
  return <nav className="etapes-mois no-print" aria-label="Étapes du contrôle du mois"><ol>{ouvertes.map((e) => <li key={e.cle}><Link href={`/admin/gestion/${e.cle}?mois=${mois}`} className={e.cle === ici ? "actif" : undefined} aria-current={e.cle === ici ? "step" : undefined}>{e.titre}</Link></li>)}</ol></nav>;
}
