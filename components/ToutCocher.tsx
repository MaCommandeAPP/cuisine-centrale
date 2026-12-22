"use client";

// Coche ou décoche toutes les lignes visibles du tableau (celles que le filtre masque ne changent pas)
export default function ToutCocher({ libelle }: { libelle: string }) {
  return (
    <input type="checkbox" aria-label={libelle} title={libelle} onChange={(e) => {
      e.currentTarget.closest("table")?.querySelectorAll<HTMLInputElement>('tbody tr:not([hidden]) input[name="sel"]').forEach((c) => { c.checked = e.currentTarget.checked; });
    }} />
  );
}
