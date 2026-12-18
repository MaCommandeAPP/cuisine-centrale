import { euros, libelleMois } from "@/lib/gestion";

type Point = { mois: string; repas: number; denreeRepas: number | null; personnelRepas: number | null; fraisRepas: number | null; coutRepas: number | null };

const SERIES = [
  { cle: "denreeRepas", nom: "Denrées", couleur: "var(--serie-1)" },
  { cle: "personnelRepas", nom: "Personnel", couleur: "var(--serie-2)" },
  { cle: "fraisRepas", nom: "Frais généraux", couleur: "var(--serie-3)" },
] as const;

// Coût de revient par repas, empilé par poste, sur 12 mois (barres fines, survol avec détail)
export default function GraphiqueCout({ points }: { points: Point[] }) {
  const L = 720, H = 220, G = 44, B = 26, T = 10;
  const max = Math.max(1, ...points.map((p) => p.coutRepas ?? 0));
  const pas = max > 20 ? 5 : max > 8 ? 2 : 1;
  const plafond = Math.ceil(max / pas) * pas;
  const y = (v: number) => T + (H - T - B) * (1 - v / plafond);
  const larg = (L - G) / points.length;
  const barre = Math.min(34, larg * 0.55);
  const graduations = Array.from({ length: plafond / pas + 1 }, (_, i) => i * pas);
  return (
    <figure className="graphique">
      <div className="legende">{SERIES.map((s) => <span key={s.cle}><i style={{ background: s.couleur }} />{s.nom}</span>)}</div>
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label="Coût de revient par repas sur 12 mois, par poste">
        {graduations.map((g) => (
          <g key={g}><line x1={G} x2={L} y1={y(g)} y2={y(g)} className="grille-axe" /><text x={G - 8} y={y(g) + 4} textAnchor="end" className="axe">{g} €</text></g>
        ))}
        {points.map((p, i) => {
          const x = G + i * larg + (larg - barre) / 2;
          let base = 0;
          const segs = SERIES.map((s) => { const v = p[s.cle] ?? 0; const seg = { ...s, v, y0: base, y1: base + v }; base += v; return seg; }).filter((s) => s.v > 0);
          return (
            <g key={p.mois} className="colonne">
              <rect x={G + i * larg} y={T} width={larg} height={H - T - B} className="zone-survol" />
              {segs.map((s, k) => {
                const haut = y(s.y1), bas = y(s.y0);
                const h = Math.max(0, bas - haut - (k < segs.length - 1 ? 2 : 0));
                const dernier = k === segs.length - 1;
                return dernier
                  ? <path key={s.cle} d={`M${x},${haut + h} V${haut + 4} Q${x},${haut} ${x + 4},${haut} H${x + barre - 4} Q${x + barre},${haut} ${x + barre},${haut + 4} V${haut + h} Z`} fill={s.couleur} />
                  : <rect key={s.cle} x={x} y={haut + (k < segs.length - 1 ? 2 : 0)} width={barre} height={h} fill={s.couleur} />;
              })}
              <text x={x + barre / 2} y={H - 8} textAnchor="middle" className="axe">{libelleMois(p.mois, true).replace(/ \d{4}$/, "").replace(".", "")}</text>
              <title>{`${libelleMois(p.mois)}\nCoût par repas : ${p.coutRepas !== null ? euros(p.coutRepas, 2) : "—"}\nDenrées : ${p.denreeRepas !== null ? euros(p.denreeRepas, 2) : "—"}\nPersonnel : ${p.personnelRepas !== null ? euros(p.personnelRepas, 2) : "—"}\nFrais généraux : ${p.fraisRepas !== null ? euros(p.fraisRepas, 2) : "—"}\n${p.repas.toLocaleString("fr-FR")} repas`}</title>
            </g>
          );
        })}
        <line x1={G} x2={L} y1={y(0)} y2={y(0)} className="ligne-base" />
      </svg>
    </figure>
  );
}
