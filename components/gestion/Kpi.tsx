// Indicateur chiffré avec comparaison facultative (budget, objectif)
export default function Kpi({ titre, valeur, detail, ton }: { titre: string; valeur: string; detail?: string; ton?: "bon" | "alerte" }) {
  return (
    <div className={`gs-kpi${ton ? ` ${ton}` : ""}`}>
      <span className="gs-kpi-titre">{titre}</span>
      <strong>{valeur}</strong>
      {detail && <span className="gs-kpi-detail">{detail}</span>}
    </div>
  );
}
