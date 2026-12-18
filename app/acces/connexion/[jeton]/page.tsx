import { db } from "@/lib/db";
import { empreinteJeton } from "@/lib/auth";
import { validerLienConnexion } from "@/lib/actions-auth";
import PageAcces from "@/components/PageAcces";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  const j = await db.jetonConnexion.findUnique({ where: { id: empreinteJeton(jeton) } });
  if (!j || j.utiliseLe || j.expireLe < new Date()) {
    return <PageAcces titre="Lien expiré" sousTitre="Ce lien de connexion a déjà servi ou a expiré. Rouvrez le lien d'accès de votre établissement pour en recevoir un nouveau."><span /></PageAcces>;
  }
  const etab = await db.etablissement.findUnique({ where: { id: j.etablissementId } });
  return (
    <PageAcces titre="Connexion" sousTitre={etab?.nom}>
      <form action={validerLienConnexion} className="acces-etape">
        <input type="hidden" name="jeton" value={jeton} />
        <p>Connexion en tant que <strong>{j.email}</strong>.</p>
        <button className="large">Se connecter</button>
      </form>
    </PageAcces>
  );
}
