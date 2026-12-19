// Carte schématique des tournées (sans fond de carte : fonctionne sans Internet)
type Pt = { lat: number; lon: number };
export default function CarteTournees({ cuisine, tournees, hauteur = 420 }: { cuisine: Pt; tournees: { nom: string; couleur: string; etapes: (Pt & { nom: string })[] }[]; hauteur?: number }) {
  const tous = [cuisine, ...tournees.flatMap((t) => t.etapes)];
  const kx = Math.cos((cuisine.lat * Math.PI) / 180);
  const xs = tous.map((p) => p.lon * kx), ys = tous.map((p) => -p.lat);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const L = 900, H = hauteur, marge = 28;
  const e = Math.min((L - 2 * marge) / Math.max(x1 - x0, 1e-4), (H - 2 * marge) / Math.max(y1 - y0, 1e-4));
  const ox = (L - (x1 - x0) * e) / 2, oy = (H - (y1 - y0) * e) / 2;
  const P = (p: Pt) => [ox + (p.lon * kx - x0) * e, oy + (-p.lat - y0) * e] as const;
  const [cx, cy] = P(cuisine);
  return (
    <figure className="carte-tournees">
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label="Carte des tournées proposées">
        <rect x="0" y="0" width={L} height={H} rx="12" className="fond" />
        {tournees.map((t) => {
          const pts = [cuisine, ...t.etapes, cuisine].map(P);
          return <polyline key={t.nom} points={pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")} fill="none" stroke={t.couleur} strokeWidth="2" strokeLinejoin="round" opacity="0.85" />;
        })}
        {tournees.flatMap((t) => t.etapes.map((p, i) => {
          const [x, y] = P(p);
          return (
            <g key={`${t.nom}-${i}`}>
              <title>{`${t.nom} · arrêt ${i + 1} : ${p.nom}`}</title>
              <circle cx={x} cy={y} r="10" fill={t.couleur} stroke="#fff" strokeWidth="2" />
              <text x={x} y={y + 3.5} textAnchor="middle" className="rang">{i + 1}</text>
            </g>
          );
        }))}
        <g><title>Cuisine centrale (départ et retour)</title><rect x={cx - 11} y={cy - 11} width="22" height="22" rx="5" className="cuisine" /><text x={cx} y={cy + 4} textAnchor="middle" className="rang">C</text></g>
      </svg>
      <figcaption className="legende-tournees">
        <span><i className="carre-cuisine" /> Cuisine</span>
        {tournees.map((t) => <span key={t.nom}><i style={{ background: t.couleur }} /> {t.nom}</span>)}
      </figcaption>
    </figure>
  );
}
