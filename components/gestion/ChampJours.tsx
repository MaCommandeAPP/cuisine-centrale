"use client";

import { enregistrerJoursServis } from "@/lib/actions-gestion";

/** Case verte « Jours servis » du compte : enregistrée en quittant la case ou avec Entrée ; vide, elle reprend les jours des effectifs. */
export default function ChampJours({ siteId, mois, poste, saisie, compte, max }: { siteId: number; mois: string; poste: string | null; saisie: number | null; compte: number; max: number }) {
  return (
    <form action={enregistrerJoursServis} className="cm-jours">
      <input type="hidden" name="siteId" value={siteId} /><input type="hidden" name="mois" value={mois} /><input type="hidden" name="poste" value={poste ?? ""} />
      <input key={`${mois}|${saisie}`} name="jours" type="number" min="1" max={max} defaultValue={saisie ?? ""} placeholder={String(compte)} aria-label="Jours servis"
        title="Nombre de jours servis dans le mois. Laissez vide pour reprendre les jours où des repas sont saisis dans les effectifs."
        onBlur={(e) => { if (e.currentTarget.value !== e.currentTarget.defaultValue) e.currentTarget.form?.requestSubmit(); }} />
    </form>
  );
}
