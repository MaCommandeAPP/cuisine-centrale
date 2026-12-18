import Link from "next/link";
import { db } from "@/lib/db";
import { demanderLienConnexion } from "@/lib/actions-auth";
import { utilisateurConnecte } from "@/lib/auth";
import PageAcces from "@/components/PageAcces";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ lien: string }>; searchParams: Promise<{ envoye?: string; erreur?: string; dev?: string }> }) {
  const { lien } = await params;
  const { envoye, erreur, dev } = await searchParams;
  const etab = await db.etablissement.findUnique({ where: { lienAcces: lien } });
  if (!etab || !etab.actif) {
    return <PageAcces titre="Lien d'accès non valide" sousTitre="Ce lien n'existe pas ou a été remplacé. Demandez le lien à jour à la cuisine centrale."><span /></PageAcces>;
  }
  const u = await utilisateurConnecte();
  const dejaConnecte = u && (u.role !== "ETABLISSEMENT" || (await db.accesEtablissement.findUnique({ where: { email_etablissementId: { email: u.email, etablissementId: etab.id } } })));
  return (
    <PageAcces titre={etab.nom} sousTitre="Espace de commande des repas">
      {dejaConnecte ? (
        <div className="acces-etape">
          <p>Vous êtes connecté(e) avec <strong>{u!.email}</strong>.</p>
          <Link className="bouton large" href={`/client/${etab.id}`}>Accéder aux commandes</Link>
        </div>
      ) : envoye ? (
        <div className="acces-etape">
          <div className="acces-icone">✉</div>
          <h2>Consultez votre messagerie</h2>
          <p>Si l'adresse <strong>{envoye}</strong> est autorisée pour cet établissement, un lien de connexion vient de lui être envoyé. Il est valable 15 minutes.</p>
          {dev && (
            <div className="alerte" style={{ textAlign: "left" }}>
              <div><strong>Mode test (aucun serveur d'e-mail configuré)</strong><br />Le lien qui aurait été envoyé : <a href={dev}>ouvrir le lien de connexion</a></div>
            </div>
          )}
          <Link href={`/acces/${lien}`} className="muted">Utiliser une autre adresse</Link>
        </div>
      ) : (
        <form action={demanderLienConnexion} className="acces-etape">
          <input type="hidden" name="lien" value={lien} />
          {erreur && <div className="erreur">{erreur}</div>}
          <label className="champ">Votre adresse e-mail professionnelle<input name="email" type="email" required autoComplete="email" autoFocus placeholder="prenom.nom@etablissement.fr" /></label>
          <button className="large">Recevoir mon lien de connexion</button>
          <p className="muted">Pas de mot de passe : vous recevez un lien sécurisé par e-mail. Seules les adresses enregistrées par la cuisine centrale y ont accès.</p>
        </form>
      )}
    </PageAcces>
  );
}
