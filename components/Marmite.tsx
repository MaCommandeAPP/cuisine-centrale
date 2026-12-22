import s from "./Aide.module.css";

/** Marmite sans couvercle : les aliments sautent au-dessus des flammes. Immobile si la personne a réduit les animations. */
export default function Marmite({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <g fill="none" stroke="#b9c6d8" strokeWidth="2.2" strokeLinecap="round">
        <path className={`${s.vapeur} ${s.v1}`} d="M23 15c-3-3 3-5 0-9" />
        <path className={`${s.vapeur} ${s.v2}`} d="M32 13c-3-3 3-5 0-9" />
        <path className={`${s.vapeur} ${s.v3}`} d="M41 15c-3-3 3-5 0-9" />
      </g>
      <g>
        <path className={`${s.flamme} ${s.f1}`} fill="#f08a24" d="M22 60c-4 0-6-2.500-6-5 0-3 3-4 4-8 4 3 7 5 7 8.500 0 2.500-2 4.500-5 4.500z" />
        <path className={`${s.flamme} ${s.f2}`} fill="#e8622a" d="M32 61c-4.500 0-7-2.500-7-5.500 0-3.500 4-5 5-9.500 5 3 9 6 9 9.500 0 3-2.500 5.500-7 5.500z" />
        <path className={`${s.flamme} ${s.f3}`} fill="#f08a24" d="M43 60c-4 0-6-2-6-4.500 0-3.500 4-4.500 5-8.500 4 3 6 5 6 8 0 3-2 5-5 5z" />
        <path className={`${s.flamme} ${s.f1}`} fill="#ffc94d" d="M32 60c-2.500 0-4-1.500-4-3.500s2-3 3-5.500c3 2 5 3.500 5 5.500s-1.500 3.500-4 3.500z" />
      </g>
      <g className={s.secoue}>
        <ellipse cx="32" cy="26.500" rx="19.500" ry="4.500" fill="#173e8c" />
        <ellipse cx="32" cy="27" rx="17.500" ry="3.400" fill="#f4b04a" />
        {/* Brocoli, tomate, carotte, champignon, petit pois : ils retombent derrière le bord de la marmite */}
        <g className={`${s.aliment} ${s.a1}`}>
          <path fill="#9ccc65" d="M18.300 22.500h3.400l.8 5.500h-5z" />
          <path fill="#3f9142" d="M16 23.500a3 3 0 0 1-.6-5.700 3.300 3.300 0 0 1 4.600-2.600 3.300 3.300 0 0 1 4.600 2.600 3 3 0 0 1-.6 5.700z" />
        </g>
        <g className={`${s.aliment} ${s.a2}`}>
          <path fill="#d93a2b" d="M22.500 19.500a6 6 0 0 0 11 4.500z" />
          <path fill="#ff8a75" d="M25 20.900a3.600 3.600 0 0 0 5.900 2.400z" />
        </g>
        <g className={`${s.aliment} ${s.a3}`}>
          <circle cx="35" cy="21" r="4.600" fill="#f07f13" />
          <circle cx="35" cy="21" r="2.300" fill="#ffb562" />
        </g>
        <g className={`${s.aliment} ${s.a4}`}>
          <path fill="#efe0c8" stroke="#b08a5e" strokeWidth=".9" strokeLinejoin="round" d="M38.500 21.500a5.300 5.300 0 0 1 10.600 0c0 1-1 1.300-3.300 1.300v3.700h-4v-3.700c-2.300 0-3.300-.3-3.300-1.300z" />
        </g>
        <circle className={`${s.aliment} ${s.a5}`} cx="29.500" cy="24" r="2.300" fill="#6cbf3f" />
        <path fill="none" stroke="#1d4fb0" strokeWidth="3.600" strokeLinecap="round" d="M12.500 32H9a2.500 2.500 0 0 0 0 5h3.500M51.500 32H55a2.500 2.500 0 0 1 0 5h-3.500" />
        <path fill="#2563d9" d="M12 27h40v13c0 6-4 9.500-10 9.500H22c-6 0-10-3.500-10-9.500z" />
        <path fill="#1d4fb0" d="M11 25.500h42a1.500 1.500 0 0 1 0 4H11a1.500 1.500 0 0 1 0-4z" />
        <path fill="none" stroke="#7fa8f0" strokeWidth="2.200" strokeLinecap="round" d="M17.500 34v6c0 2 .8 3.300 2.200 4.200" />
      </g>
    </svg>
  );
}
