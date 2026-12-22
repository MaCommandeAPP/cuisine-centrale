// Dessins du site : la ligne de plateaux de l'accueil (un même service, trois publics) et les scènes des modules.
import type { ReactNode } from "react";

const OMBRE = "rgba(10, 24, 60, .28)";

function Assiette({ children }: { children: ReactNode }) {
  return <g><circle cx="8" cy="10" r="94" fill={OMBRE} /><circle r="94" fill="#fff" /><circle r="70" fill="#eef1f6" /><path d="M-70 0a70 70 0 01140 0 74 74 0 00-140 0z" fill="#d9dfea" />{children}</g>;
}
function Bol({ x, y, r = 42, bord = "#fff", contenu, children }: { x: number; y: number; r?: number; bord?: string; contenu: string; children?: ReactNode }) {
  return <g transform={`translate(${x} ${y})`}><circle cx="6" cy="8" r={r} fill={OMBRE} /><circle r={r} fill={bord} /><circle r={r - 7} fill={contenu} />{children}</g>;
}
function Verre({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}><circle cx="6" cy="8" r="27" fill={OMBRE} /><circle r="27" fill="#e4eefc" /><circle r="21" fill="#9cc3f7" /><path d="M-14-6a15 15 0 0112-10" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" /></g>;
}
function Couverts({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 160)`} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g stroke="#f4f7fd"><path strokeWidth="7" d="M0 0v78" /><path strokeWidth="4.5" d="M-10-46v26q0 14 10 14t10-14v-26M0-46v40" /></g>
      <path stroke="#f4f7fd" strokeWidth="7" d="M232 30v48" /><path fill="#f4f7fd" d="M228-46q16 6 14 72h-14z" />
    </g>
  );
}
function Pain({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y}) rotate(-14)`}><ellipse cx="5" cy="8" rx="38" ry="23" fill={OMBRE} /><ellipse rx="38" ry="23" fill="#d98b3a" /><ellipse cx="-3" cy="-4" rx="31" ry="15" fill="#eeb066" /><path d="M-18-10l8 14M-2-13l8 14M14-12l7 12" stroke="#fbe3bf" strokeWidth="4" strokeLinecap="round" /></g>;
}
function Plateau({ x, nom, l, etiquette = 24, fond, bord, children }: { x: number; nom: string; l: number; etiquette?: number; fond: string; bord: string; children: ReactNode }) {
  return (
    <g transform={`translate(${x} 70)`}>
      <rect x="10" y="14" width="430" height="306" rx="34" fill={OMBRE} />
      <rect width="430" height="306" rx="34" fill={bord} /><rect x="11" y="11" width="408" height="284" rx="25" fill={fond} />
      {children}
      <g transform={`translate(${etiquette} 252)`}><rect width={l} height="34" rx="6" fill="#fff" /><text x="14" y="24" fontSize="20" fontWeight="700" fill="#14171c">{nom}</text></g>
    </g>
  );
}
const HARICOTS = [[-46, 22, -20], [-40, 34, 8], [-30, 44, -8], [-50, 8, 14], [-26, 26, 24], [-16, 50, -16], [-34, 14, -30]];
const CAROTTES = [[30, -34], [48, -16], [26, -10], [50, 8], [34, 14], [12, -44]];

export function LignePlateaux({ className, cadre = "0 0 1440 460", titre = "Trois plateaux-repas vus de dessus sur une ligne de self : un pour un EHPAD, un pour une école, un pour une entreprise" }: { className?: string; cadre?: string; titre?: string }) {
  return (
    <svg className={className} viewBox={cadre} preserveAspectRatio="xMidYMid slice" role="img" aria-label={titre}>
      {/* Rails du self */}
      <path d="M0 40h1440v380H0z" fill="#dbe3f0" /><path d="M0 40h1440v14H0z" fill="#fff" /><path d="M0 406h1440v10H0z" fill="#fff" /><path d="M0 416h1440v44H0z" fill="#aebbd2" />
      {[110, 190, 270, 350].map((y) => <g key={y}><path d={`M0 ${y}h1440v16H0z`} fill="#f6f9fe" /><path d={`M0 ${y + 16}h1440v7H0z`} fill="#aebbd2" /></g>)}
      <Plateau x={20} nom="EHPAD" l={96} etiquette={240} fond="#2f8f83" bord="#25766c">
        <Couverts x={98} />
        <g transform="translate(214 160)"><Assiette><path d="M-56-8c-4-34 26-52 52-44 10 20 2 44-14 56-14 8-32 4-38-12z" fill="#c4683a" /><path d="M-46-14c0-20 20-32 38-28" stroke="#dd8a5c" strokeWidth="6" strokeLinecap="round" fill="none" /><path d="M10-46c32 0 50 24 44 48-14 14-40 10-50-4-8-14-6-34 6-44z" fill="#f2a23c" /><path d="M18-34c16 0 26 10 28 24" stroke="#ffc878" strokeWidth="6" strokeLinecap="round" fill="none" /><path d="M-44 24c18-16 62-18 84 0 0 22-22 38-42 38s-42-14-42-38z" fill="#f5e3ae" /><path d="M-26 28c14-8 36-8 50 0" stroke="#fff6d8" strokeWidth="6" strokeLinecap="round" fill="none" /></Assiette></g>
        <Bol x={70} y={66} contenu="#e0772f"><path d="M-18-4q9-10 18 0t18 0" stroke="#ffd9a8" strokeWidth="5" fill="none" strokeLinecap="round" /></Bol>
        <Bol x={366} y={70} r={36} contenu="#f3d778"><circle cx="-6" cy="-6" r="8" fill="#fbeab0" /></Bol>
        <Verre x={372} y={256} />
      </Plateau>
      <Plateau x={505} nom="École" l={84} fond="#ff9a3d" bord="#e57f22">
        <Couverts x={98} />
        <g transform="translate(214 160)"><Assiette><path d="M-58-6c-2-32 22-50 52-48 8 20 6 60-8 72-22 6-42-4-44-24z" fill="#f7e2a4" /><path d="M-44-10q10-24 32-28M-40 4q14-20 30-22" stroke="#fff4cf" strokeWidth="5" strokeLinecap="round" fill="none" />
          {CAROTTES.map(([a, b]) => <g key={`${a}${b}`}><circle cx={a} cy={b} r="13" fill="#e8701e" /><circle cx={a} cy={b} r="6" fill="#ffa95c" /></g>)}
          <path d="M-40 34c14-14 58-18 82-4 4 18-18 34-42 34-22 0-40-12-40-30z" fill="#7d3f22" /><path d="M-26 34l16-8 12 10-14 10zM10 30l16-4 8 12-16 8z" fill="#a65a33" /></Assiette></g>
        <Bol x={70} y={66} contenu="#5fae57"><path d="M-22 4q8-22 24-14 18 2 20 16-20 18-44-2z" fill="#86cc74" /><circle cx="10" cy="-12" r="8" fill="#e2483a" /><circle cx="-10" cy="14" r="8" fill="#e2483a" /></Bol>
        <g transform="translate(364 66)"><circle cx="6" cy="8" r="33" fill={OMBRE} /><circle r="33" fill="#e2483a" /><path d="M-20-10a24 24 0 0120-14" stroke="#ff8b7d" strokeWidth="7" strokeLinecap="round" fill="none" /><path d="M0-6q2-14 10-18" stroke="#5b3420" strokeWidth="5" strokeLinecap="round" fill="none" /><path d="M6-16q16-10 24 2-14 10-24-2z" fill="#5fae57" /></g>
        <Verre x={372} y={256} /><Pain x={214} y={278} />
      </Plateau>
      <Plateau x={990} nom="Entreprise" l={132} fond="#2d333d" bord="#1e2228">
        <Couverts x={98} />
        <g transform="translate(214 160)"><Assiette>{HARICOTS.map(([a, b, r]) => <rect key={`${a}${b}`} x={a - 6} y={b - 4} width="44" height="8" rx="4" fill={r > 0 ? "#3f8f45" : "#5fae57"} transform={`rotate(${r} ${a} ${b})`} />)}
          <path d="M-46-20c14-30 66-40 98-14 6 10 4 24-6 30-30 14-70 10-92-16z" fill="#f28c74" /><path d="M-26-22q16 4 22 22M0-32q14 8 20 28M26-34q10 8 12 24" stroke="#ffc3b3" strokeWidth="5" strokeLinecap="round" fill="none" />
          <circle cx="40" cy="28" r="18" fill="#f7d23e" /><circle cx="40" cy="28" r="13" fill="#fdeb93" /><path d="M40 15v26M27 28h26" stroke="#f7d23e" strokeWidth="3" /></Assiette></g>
        <Bol x={70} y={66} contenu="#d8434e"><path d="M-22-6h44M-24 8h46" stroke="#f3a1a7" strokeWidth="6" strokeLinecap="round" /><circle cy="0" r="7" fill="#5fae57" /></Bol>
        <Bol x={366} y={68} r={34} contenu="#5b3420"><circle r="17" fill="#c98d5b" /><path d="M32 0h16" stroke="#fff" strokeWidth="10" strokeLinecap="round" /></Bol>
        <Verre x={372} y={256} /><Pain x={250} y={278} />
      </Plateau>
    </svg>
  );
}

const scene = { viewBox: "0 0 400 260", preserveAspectRatio: "xMidYMid slice", "aria-hidden": true } as const;

/** Menus : l'ardoise de la semaine. */
export function SceneMenus({ className }: { className?: string }) {
  const jours = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven."], plats = ["#ff9a3d", "#5fae57", "#f28c74", "#f7d23e", "#7fb0ff"];
  return (
    <svg {...scene} className={className}>
      <path d="M0 0h400v260H0z" fill="#ff9a3d" /><path d="M0 214h400v46H0z" fill="#e57f22" />
      <path d="M52 42h308v190H52z" fill={OMBRE} /><path d="M42 32h308v190H42z" fill="#a8602c" /><path d="M54 44h284v166H54z" fill="#1e2228" />
      {jours.map((j, i) => (
        <g key={j} transform={`translate(${68 + i * 53} 62)`}>
          <text x="22" y="14" textAnchor="middle" fontSize="16" fontWeight="600" fill="#fff">{j}</text>
          <circle cx="22" cy="52" r="21" fill="#fff" /><circle cx="22" cy="52" r="13" fill={plats[i]} />
          <path d="M2 92h40M2 106h30M2 120h36" stroke="#8a92a0" strokeWidth="5" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

/** Commandes fournisseurs : les cagettes livrées. */
export function SceneFournisseurs({ className }: { className?: string }) {
  const cagette = (x: number, y: number) => <g transform={`translate(${x} ${y})`}><path d="M0 0h160v64H0z" fill="#d9a05c" /><path d="M0 20h160v6H0zM0 42h160v6H0z" fill="#a8703a" /><path d="M0 0h14v64H0zM146 0h14v64h-14z" fill="#eebc7e" /></g>;
  return (
    <svg {...scene} className={className}>
      <path d="M0 0h400v260H0z" fill="#2f8f83" /><path d="M0 214h400v46H0z" fill="#25766c" />
      <ellipse cx="204" cy="224" rx="180" ry="9" fill={OMBRE} />
      {[52, 86, 120, 154].map((x) => <g key={x}><path d={`M${x} 156l-10-22M${x} 156v-26M${x} 156l10-22`} stroke="#86cc74" strokeWidth="6" strokeLinecap="round" /><path d={`M${x - 13} 152h26l-10 40h-6z`} fill="#e8701e" /></g>)}
      {[240, 276, 312, 344].map((x, i) => <g key={x}><circle cx={x} cy={150 - (i % 2) * 5} r="21" fill="#e2483a" /><path d={`M${x - 12} ${142 - (i % 2) * 5}a14 14 0 0110-9`} stroke="#ff8b7d" strokeWidth="5" strokeLinecap="round" fill="none" /></g>)}
      {cagette(28, 158)}{cagette(212, 158)}
      {[142, 176, 210, 244].map((x, i) => <g key={x}><circle cx={x} cy={80 + (i % 2) * 5} r="25" fill="#3f9a4b" /><path d={`M${x - 16} ${84 + (i % 2) * 5}q4-24 16-24t16 24M${x} ${62 + (i % 2) * 5}v26`} stroke="#a4dc8d" strokeWidth="4" fill="none" strokeLinecap="round" /></g>)}
      {cagette(114, 92)}
    </svg>
  );
}

/** HACCP : la chambre froide et son relevé de température. */
export function SceneHaccp({ className }: { className?: string }) {
  return (
    <svg {...scene} className={className}>
      <path d="M0 0h400v260H0z" fill="#1e2228" /><path d="M0 220h400v40H0z" fill="#14171c" />
      <path d="M40 24h210v196H40z" fill="#c8d0dd" /><path d="M52 36h186v184H52z" fill="#f4f7fd" /><path d="M196 36h42v184h-42z" fill="#dbe3f0" />
      <path d="M68 58h100v92H68z" fill="#7fb0ff" /><path d="M68 58h40l-34 92h-6z" fill="#a9c9ff" /><path d="M118 72v64M90 88l56 32M146 88l-56 32" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M212 108h12v54h-12z" fill="#545b68" />
      <path d="M284 70h84v112h-84z" fill={OMBRE} /><path d="M276 62h84v112h-84z" fill="#fff" /><path d="M286 74h64v40h-64z" fill="#17663f" />
      <text x="318" y="103" textAnchor="middle" fontSize="26" fontWeight="700" fill="#fff">3 °C</text>
      <path d="M292 142l16 16 32-32" stroke="#17a35f" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

/** Production : la marmite et les bacs gastro à remplir. */
export function SceneProduction({ className }: { className?: string }) {
  const bacs: [number, string, string][] = [[212, "#e8701e", "#ffa95c"], [296, "#5fae57", "#86cc74"]];
  return (
    <svg {...scene} className={className}>
      <path d="M0 0h400v260H0z" fill="#f7d23e" /><path d="M0 196h400v64H0z" fill="#dbe3f0" /><path d="M0 196h400v10H0z" fill="#fff" />
      <path d="M92 44c-12-14 12-20 0-34M126 44c-12-14 12-20 0-34" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M34 78h152v106q0 14-14 14H48q-14 0-14-14z" fill="#9dabc4" /><path d="M34 78h60v120H48q-14 0-14-14z" fill="#c8d0dd" /><path d="M26 64h168v16H26z" fill="#545b68" />
      <path d="M14 104h20v12H14zM186 104h20v12h-20z" fill="#545b68" />
      {bacs.map(([x, c, d]) => <g key={x}><path d={`M${x} 146h76l-6 52h-64z`} fill="#aebbd2" /><path d={`M${x + 4} 134q34-26 68 0v12h-68z`} fill={c} /><circle cx={x + 26} cy="134" r="8" fill={d} /><circle cx={x + 50} cy="136" r="8" fill={d} /><path d={`M${x - 4} 144h84v9h-84z`} fill="#fff" /><rect x={x + 18} y="166" width="40" height="18" rx="2" fill="#fff" /><path d={`M${x + 24} 172h28M${x + 24} 178h18`} stroke="#545b68" strokeWidth="2.5" /></g>)}
    </svg>
  );
}

/** Livraisons : le camion et son hayon chargé de caisses. */
export function SceneLivraisons({ className }: { className?: string }) {
  const caisses: [number, number, string, number][] = [[62, 66, "#7fb0ff", 9], [110, 66, "#dfeaff", 10], [158, 66, "#ff9a3d", 12], [62, 122, "#ff9a3d", 1], [110, 122, "#ff9a3d", 1], [158, 122, "#7fb0ff", 3]];
  return (
    <svg {...scene} className={className}>
      <path d="M0 0h400v260H0z" fill="#7fb0ff" /><path d="M0 150q110-50 220-14t180-20v110H0z" fill="#4a80e6" /><path d="M0 214h400v46H0z" fill="#1e2228" />
      <path d="M40 40h196v160H40z" fill="#fff" /><path d="M54 54h168v122H54z" fill="#243049" />
      {caisses.map(([x, y, c, n]) => <g key={`${x}${y}`}><rect x={x} y={y} width="44" height="44" rx="4" fill={c} /><text x={x + 22} y={y + 30} textAnchor="middle" fontSize="20" fontWeight="700" fill="#14171c">{n}</text></g>)}
      <path d="M244 96h54q12 0 18 11l30 48q4 6 4 14v31H244z" fill="#fff" /><path d="M258 110h38q6 0 9 5l22 36h-69z" fill="#1d4fb0" /><path d="M40 186h310v14H40z" fill="#d3def2" /><path d="M336 168h14v14h-14z" fill="#ff9a3d" />
      {[92, 292].map((x) => <g key={x}><circle cx={x} cy="204" r="25" fill="#14171c" /><circle cx={x} cy="204" r="12" fill="#c8d0dd" /></g>)}
    </svg>
  );
}

/** Gestion : la facture du mois et la courbe des coûts. */
export function SceneGestion({ className }: { className?: string }) {
  return (
    <svg {...scene} className={className}>
      <path d="M0 0h400v260H0z" fill="#1d4fb0" /><path d="M0 206h400v54H0z" fill="#173f8d" />
      <path d="M60 36h150v190H60z" fill={OMBRE} /><path d="M50 26h150v190H50z" fill="#fff" /><path d="M66 44h54v14H66z" fill="#2563d9" />
      <path d="M66 80h118M66 98h118M66 116h118M66 134h76" stroke="#c8d0dd" strokeWidth="6" strokeLinecap="round" /><path d="M112 164h72v30h-72z" fill="#ff9a3d" /><text x="148" y="186" textAnchor="middle" fontSize="20" fontWeight="700" fill="#14171c">€ HT</text>
      {[[234, 60, "#7fb0ff"], [268, 92, "#7fb0ff"], [302, 76, "#7fb0ff"], [336, 122, "#ff9a3d"]].map(([x, h, c]) => <path key={x} d={`M${x} ${206 - Number(h)}h24v${h}h-24z`} fill={String(c)} />)}
    </svg>
  );
}
