// Signe du logiciel (assiette et fourchette), en blanc. Le fond bleu et l'arrondi viennent de la pastille qui l'entoure.
export function SigneLogiciel({ taille = "100%" }: { taille?: number | string }) {
  return (
    <svg viewBox="0 0 512 512" width={taille} height={taille} fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path strokeWidth="48" d="M353.99 156.97A148 148 0 1 0 353.99 355.03" />
      <path strokeWidth="30" d="M186 206h54a50 50 0 0 1 0 100h-54M186 256h240" />
    </svg>
  );
}

/** Logo du logiciel dans sa pastille, là où la société n'a pas envoyé le sien. */
export default function LogoLogiciel({ className = "logo" }: { className?: string }) {
  return <div className={className}><SigneLogiciel /></div>;
}
