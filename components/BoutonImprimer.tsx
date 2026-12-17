"use client";

export default function BoutonImprimer() {
  return <button type="button" className="second no-print" onClick={() => window.print()}>Imprimer</button>;
}
