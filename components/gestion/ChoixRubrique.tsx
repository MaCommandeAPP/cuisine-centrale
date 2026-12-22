import { GROUPES_RUBRIQUES, type GroupeFrais } from "@/lib/compte-calcul";

export type Rubrique = { libelle: string; groupe: GroupeFrais };

/** Liste des rubriques de frais, classées par ligne du compte. */
export default function ChoixRubrique({ rubriques, defaut, valeur, onChange, label }: { rubriques: Rubrique[]; defaut?: string; valeur?: string; onChange?: (v: string) => void; label?: string }) {
  const autre = valeur ?? defaut;
  return (
    <select name="categorie" required aria-label={label} {...(onChange ? { value: valeur, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value) } : { defaultValue: defaut })}>
      {valeur === "" && <option value="" disabled>Choisir la rubrique…</option>}
      {autre && !rubriques.some((r) => r.libelle === autre) && <option>{autre}</option>}
      {GROUPES_RUBRIQUES.map((g) => {
        const l = rubriques.filter((r) => r.groupe === g.code);
        return l.length > 0 && <optgroup key={g.code} label={g.libelle}>{l.map((r) => <option key={r.libelle}>{r.libelle}</option>)}</optgroup>;
      })}
    </select>
  );
}
