"use client";

export default function BoutonImprimer({ libelle = "Imprimer", principal = false }: { libelle?: string; principal?: boolean }) {
  return <button type="button" className={`${principal ? "" : "second "}no-print`} onClick={() => window.print()}>{libelle}</button>;
}
