import Link from "next/link";
import { moisSuivant, libelleMois } from "@/lib/gestion";

// Navigation mois par mois (conserve les autres paramètres de l'adresse)
export default function SelecteurMois({ mois, base, extra = "" }: { mois: string; base: string; extra?: string }) {
  const lien = (m: string) => `${base}?mois=${m}${extra}`;
  return (
    <div className="selecteur-mois">
      <Link className="bouton second" href={lien(moisSuivant(mois, -1))} aria-label="Mois précédent">←</Link>
      <form action={base} className="ligne" style={{ margin: 0 }}>
        <input type="month" name="mois" defaultValue={mois} aria-label="Mois" />
        {extra.split("&").filter(Boolean).map((p) => { const [k, v] = p.split("="); return <input key={k} type="hidden" name={k} value={decodeURIComponent(v ?? "")} />; })}
        <button className="second">Afficher</button>
      </form>
      <Link className="bouton second" href={lien(moisSuivant(mois, 1))} aria-label="Mois suivant">→</Link>
      <strong>{libelleMois(mois)}</strong>
    </div>
  );
}
