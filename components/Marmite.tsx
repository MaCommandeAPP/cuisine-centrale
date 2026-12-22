import s from "./Aide.module.css";

/** Marmite qui mijote : flammes, bulles, couvercle qui tressaute et vapeur. Immobile si la personne a réduit les animations. */
export default function Marmite({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <g fill="none" stroke="#8fa3bf" strokeWidth="2.4" strokeLinecap="round">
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
      {/* Bouillon, visible quand le couvercle se soulève */}
      <ellipse cx="32" cy="27" rx="18" ry="3.500" fill="#f4b04a" />
      <g fill="#ffd98a">
        <circle className={`${s.bulle} ${s.b1}`} cx="23" cy="26" r="2.400" />
        <circle className={`${s.bulle} ${s.b2}`} cx="33" cy="26" r="3" />
        <circle className={`${s.bulle} ${s.b3}`} cx="42" cy="26" r="2.100" />
      </g>
      <g className={s.couvercle}>
        <path fill="#1d4fb0" d="M13 25.500c1-6 9-9 19-9s18 3 19 9z" />
        <path fill="none" stroke="#7fa8f0" strokeWidth="1.800" strokeLinecap="round" d="M20 21.500c2-1.300 4.500-2 7-2.300" />
        <rect x="28.500" y="12.500" width="7" height="4.500" rx="2" fill="#1e2228" />
      </g>
      <path fill="none" stroke="#1d4fb0" strokeWidth="3.600" strokeLinecap="round" d="M12.500 32H9a2.500 2.500 0 0 0 0 5h3.500M51.500 32H55a2.500 2.500 0 0 1 0 5h-3.500" />
      <path fill="#2563d9" d="M12 27h40v13c0 6-4 9.500-10 9.500H22c-6 0-10-3.500-10-9.500z" />
      <path fill="#1d4fb0" d="M11 25.500h42a1.500 1.500 0 0 1 0 4H11a1.500 1.500 0 0 1 0-4z" />
      <path fill="none" stroke="#7fa8f0" strokeWidth="2.200" strokeLinecap="round" d="M17.500 34v6c0 2 .8 3.300 2.200 4.200" />
    </svg>
  );
}
