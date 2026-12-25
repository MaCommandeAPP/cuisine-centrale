"use client";

import { useEffect, useState } from "react";

export type PointEvolution = { mois: string; court: string; provisoire: boolean; valeurs: Record<string, number | null> };
const MESURES = [
  { cle: "resultat", libelle: "Résultat", unite: "€" }, { cle: "ca", libelle: "Chiffre d'affaires", unite: "€" }, { cle: "repas", libelle: "Repas", unite: "" },
  { cle: "coutRepas", libelle: "Coût par repas", unite: "€2" }, { cle: "denreesRepas", libelle: "Denrées par repas", unite: "€2" }, { cle: "egalim", libelle: "EGalim", unite: "%" },
];
const ecrire = (v: number | null, unite: string) => (v === null ? "—" : unite === "%" ? `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`
  : unite ? v.toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: unite === "€2" ? 2 : 0, maximumFractionDigits: unite === "€2" ? 2 : 0 }) : v.toLocaleString("fr-FR"));

/** Graduations rondes qui couvrent toutes les valeurs, zéro compris. */
function graduations(valeurs: number[]) {
  const min = Math.min(0, ...valeurs), max = Math.max(0, ...valeurs), brut = (max - min || 1) / 4, p = 10 ** Math.floor(Math.log10(brut));
  const pas = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= brut)!;
  const bas = Math.floor(min / pas), haut = Math.ceil(max / pas);
  return Array.from({ length: Math.max(1, haut - bas) + 1 }, (_, i) => (bas + i) * pas);
}

/** Douze mois à calculer pour chaque site : les chiffres sont demandés une fois la page affichée, pour ne pas la retarder. */
export default function GraphiqueEvolution({ adresse }: { adresse: string }) {
  const [recu, setRecu] = useState<{ adresse: string; points: PointEvolution[] | null } | null>(null);
  useEffect(() => {
    const arret = new AbortController();
    fetch(adresse, { signal: arret.signal }).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); setRecu({ adresse, points: await r.json() }); })
      .catch(() => { if (!arret.signal.aborted) setRecu({ adresse, points: null }); });
    return () => arret.abort();
  }, [adresse]);
  if (recu?.adresse !== adresse) return <p className="muted evolution-attente" role="status">Calcul en cours…</p>;
  return recu.points ? <Graphique points={recu.points} /> : <p className="muted">Les chiffres n&apos;ont pas pu être chargés. Rechargez la page pour réessayer.</p>;
}

/** Un indicateur au choix sur 12 mois, tous sites affichés confondus. */
function Graphique({ points }: { points: PointEvolution[] }) {
  const [cle, setCle] = useState("resultat"), [survol, setSurvol] = useState<number | null>(null);
  const m = MESURES.find((x) => x.cle === cle)!, L = 640, H = 230, G = 62, B = 26, T = 18;
  const connues = points.flatMap((p) => p.valeurs[cle] ?? []), g = graduations(connues);
  const y = (v: number) => T + (H - T - B) * (1 - (v - g[0]) / (g[g.length - 1] - g[0])), larg = (L - G) / points.length, barre = Math.min(24, larg * 0.6);
  const lu = survol ?? points.length - 1, axe = (v: number) => (m.unite === "€2" ? ecrire(v, "€2") : m.unite === "%" ? `${v} %` : `${v.toLocaleString("fr-FR", { notation: "compact", maximumFractionDigits: 1 })}${m.unite ? " €" : ""}`);
  return (
    <figure className="graphique evolution">
      <div className="ba-segments" role="group" aria-label="Indicateur">{MESURES.map((x) => <button key={x.cle} type="button" className={x.cle === cle ? "actif" : ""} aria-pressed={x.cle === cle} onClick={() => setCle(x.cle)}>{x.libelle}</button>)}</div>
      <p className="evolution-lue" aria-live="polite"><strong>{ecrire(points[lu].valeurs[cle], m.unite)}</strong> {points[lu].mois}{points[lu].provisoire ? " (mois en cours, provisoire)" : ""}</p>
      {connues.length ? (
        <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`${m.libelle} sur 12 mois`} onMouseLeave={() => setSurvol(null)}>
          {g.map((v) => <g key={v}><line x1={G} x2={L} y1={y(v)} y2={y(v)} className={v === 0 ? "ligne-base" : "grille-axe"} /><text x={G - 8} y={y(v) + 4} textAnchor="end" className="axe">{axe(v)}</text></g>)}
          {points.map((p, i) => {
            const v = p.valeurs[cle], x = G + i * larg + (larg - barre) / 2;
            const h = v === null ? 0 : Math.abs(y(v) - y(0)), r = Math.min(4, h), s = v !== null && v < 0 ? 1 : -1, b = y(v ?? 0);
            return (
              <g key={p.mois} onMouseEnter={() => setSurvol(i)} onClick={() => setSurvol(i)}>
                <rect x={G + i * larg} y={T} width={larg} height={H - T - B} fill={i === survol ? "#f3f6fa" : "transparent"} />
                {h > 0 && <path d={`M${x},${y(0)} V${b - s * r} Q${x},${b} ${x + r},${b} H${x + barre - r} Q${x + barre},${b} ${x + barre},${b - s * r} V${y(0)} Z`} fill="var(--serie-1, #257de0)" opacity={p.provisoire ? 0.45 : 1} />}
                <text x={x + barre / 2} y={H - 8} textAnchor="middle" className="axe" fontWeight={i === lu ? 700 : 400}>{p.court}</text>
              </g>
            );
          })}
        </svg>
      ) : <p className="muted">Aucune donnée sur ces 12 mois.</p>}
      <details className="evolution-valeurs"><summary>Voir les valeurs</summary>
        <table><thead><tr><th>Mois</th><th className="n">{m.libelle}</th></tr></thead><tbody>{points.map((p) => <tr key={p.mois}><td>{p.mois}</td><td className="n">{ecrire(p.valeurs[cle], m.unite)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}
