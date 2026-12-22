import Link from "next/link";
import { moisVerrouille } from "@/lib/cloture";

/** Saisies d'un mois : une fois le mois terminé ou clôturé, tout reste lisible mais plus rien ne se modifie. */
export default async function Verrou({ siteId, mois, compte, children }: { siteId: number; mois: string; compte?: boolean; children: React.ReactNode }) {
  const verrou = await moisVerrouille(siteId, mois);
  if (!verrou) return <>{children}</>;
  return (
    <>
      <div className="alerte cm-verrou"><span>{verrou}</span>{compte && <Link href={`/gestion/${siteId}/compte?mois=${mois}`}>Voir le compte</Link>}</div>
      <fieldset disabled className="cm-fige">{children}</fieldset>
    </>
  );
}
