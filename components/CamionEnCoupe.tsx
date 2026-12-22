// Dessin de l'accueil du site : le camion en coupe, chargé de caisses au numéro de chaque client, entre la cuisine et l'école.
const BLEU = "#7fb0ff", ORANGE = "#ff9a3d", CLAIR = "#dfeaff";
type Caisse = [client: number, largeur: number, couleur: string];
// Du haut vers le bas : petits clients en haut, gros clients en bas
const NIVEAUX: Caisse[][] = [
  [[9, 1, CLAIR], [10, 1, BLEU], [11, 1, CLAIR], [12, 1, ORANGE], [13, 1, CLAIR], [14, 1, BLEU], [15, 1, CLAIR]],
  [[5, 2, BLEU], [6, 1, CLAIR], [7, 2, ORANGE], [8, 2, CLAIR]],
  [[1, 3, ORANGE], [2, 2, CLAIR], [3, 2, BLEU]],
];
const PAS = 54;

function Roue({ x }: { x: number }) {
  return <g><circle cx={x} cy="372" r="36" fill="#14171c" /><circle cx={x} cy="372" r="18" fill="#c8d0dd" /><circle cx={x} cy="372" r="6" fill="#545b68" /></g>;
}
function Arbre({ x, r }: { x: number; r: number }) {
  return <g><rect x={x - 4} y={400 - r * 1.6} width="8" height={r * 1.6} fill="#173b7f" /><circle cx={x} cy={400 - r * 2.1} r={r} fill="#3f9a6b" /><path d={`M${x} ${400 - r * 3.1}a${r} ${r} 0 010 ${r * 2}z`} fill="#2f7d55" /></g>;
}

export default function CamionEnCoupe({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 1440 460" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Camion de livraison vu en coupe, chargé de caisses numérotées par client, entre la cuisine centrale et une école">
      <path d="M0 300C180 210 330 230 520 280S900 190 1090 230s250 10 350-20v250H0z" fill="#4a80e6" />
      <path d="M0 350c240-70 420-20 700-40s480-80 740-30v180H0z" fill="#1d4fb0" />
      {/* Cuisine centrale et son quai */}
      <path d="M0 170h300v230H0z" fill="#f4f7fd" /><path d="M250 170h50v230h-50z" fill="#d3def2" />
      <path d="M-10 152h324v22H-10z" fill="#1e2228" />
      <path d="M60 96h30v56H60zM112 112h22v40h-22z" fill="#c8d4ea" />
      <path d="M36 212h70v46H36zM126 212h70v46h-70z" fill="#ffd9a8" /><path d="M71 212v46M161 212v46" stroke="#f4f7fd" strokeWidth="5" />
      <path d="M44 292h144v108H44z" fill="#2d333d" /><path d="M44 312h144M44 332h144M44 352h144M44 372h144" stroke="#1e2228" strokeWidth="3" />
      {/* Chariot de caisses sur le quai */}
      <path d="M330 300h8v88h-8z" fill="#c8d0dd" /><path d="M330 380h100v8H330z" fill="#c8d0dd" />
      <path d="M344 340h80v38h-80z" fill={ORANGE} /><path d="M352 300h64v38h-64z" fill={CLAIR} />
      <circle cx="350" cy="396" r="8" fill="#14171c" /><circle cx="416" cy="396" r="8" fill="#14171c" />
      {/* École */}
      <path d="M1130 236h310v164h-310z" fill="#f4f7fd" /><path d="M1130 236l155-78 155 78z" fill="#e2703a" /><path d="M1285 158l155 78h-155z" fill="#c65a28" />
      <circle cx="1285" cy="208" r="17" fill="#fff" /><path d="M1285 198v10l7 5" stroke="#1e2228" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M1262 312h48v88h-48z" fill="#1d4fb0" /><path d="M1158 270h72v48h-72zM1342 270h72v48h-72z" fill="#a9c4f5" /><path d="M1194 270v48M1378 270v48" stroke="#f4f7fd" strokeWidth="5" />
      <Arbre x={1092} r={30} /><Arbre x={1048} r={20} />
      {/* Sol */}
      <path d="M0 400h1440v60H0z" fill="#1e2228" /><path d="M0 434h1440" stroke="#545b68" strokeWidth="4" strokeDasharray="46 34" />
      <ellipse cx="730" cy="408" rx="310" ry="9" fill="#101318" />
      {/* Camion */}
      <path d="M452 96h428v270H452z" fill="#fff" /><path d="M452 336h428v30H452z" fill="#d3def2" />
      <path d="M892 190h74c14 0 24 6 31 18l32 62c4 7 5 12 5 20v76H892z" fill="#fff" /><path d="M892 336h142v30H892z" fill="#d3def2" />
      <path d="M916 210h46c8 0 14 4 18 11l25 49h-89z" fill="#1d4fb0" /><path d="M916 210h30l-22 60h-8z" fill="#4a80e6" />
      <path d="M1016 300h18v18h-18z" fill={ORANGE} /><path d="M916 290h20" stroke="#8a92a0" strokeWidth="5" strokeLinecap="round" />
      <path d="M892 130h34c8 0 14 6 14 14v36h-48z" fill="#d3def2" /><path d="M902 144h26M902 156h26M902 168h26" stroke="#8a92a0" strokeWidth="3" />
      <path d="M880 340h12v26h-12z" fill="#545b68" />
      <path d="M470 114h392v212H470z" fill="#243049" />
      {NIVEAUX.map((niveau, n) => {
        let x = 476;
        const y = 126 + n * 68;
        return (
          <g key={n}>
            <path d={`M470 ${y + 56}h392v6H470z`} fill="#8a92a0" />
            {niveau.map(([client, l, couleur]) => {
              const gauche = x;
              x += l * PAS;
              return (
                <g key={client}>
                  {Array.from({ length: l }, (_, i) => (
                    <g key={i}><rect x={gauche + i * PAS + 2} y={y + 8} width={PAS - 4} height="48" rx="4" fill={couleur} /><rect x={gauche + i * PAS + 2} y={y + 8} width={PAS - 4} height="9" rx="4" fill="#fff" opacity=".45" /><text x={gauche + (i + 0.5) * PAS} y={y + 45} textAnchor="middle" fontSize="24" fontWeight="700" fill="#14171c">{client}</text></g>
                  ))}
                </g>
              );
            })}
          </g>
        );
      })}
      <Roue x={560} /><Roue x={640} /><Roue x={955} />
    </svg>
  );
}
