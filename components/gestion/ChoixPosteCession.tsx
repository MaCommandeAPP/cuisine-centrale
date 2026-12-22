import type { PosteCession } from "@/lib/cessions";

/** Ce que l'on cède, classé par ligne du compte. */
export default function ChoixPosteCession({ postes, defaut }: { postes: PosteCession[]; defaut?: string }) {
  return (
    <select name="poste" required defaultValue={defaut}>
      {[...new Set(postes.map((p) => p.groupe))].map((g) => <optgroup key={g} label={g}>{postes.filter((p) => p.groupe === g).map((p) => <option key={p.valeur} value={p.valeur}>{p.categorie}</option>)}</optgroup>)}
    </select>
  );
}
