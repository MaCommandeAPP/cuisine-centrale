import Link from "next/link";
import LogoSociete from "@/components/LogoSociete";
import { activerInvitation } from "@/lib/actions-auth";
import { invitationValide } from "@/lib/invitations";
import { libelleFonction } from "@/lib/droits";
import { formatDateHeure } from "@/lib/dates";
import { db } from "@/lib/db";
import { NOM_LOGICIEL } from "@/lib/logiciel";

export const dynamic = "force-dynamic";

// Lien de connexion remis par l'administrateur : la personne choisit son mot de passe puis entre dans son espace
export default async function Page({ params, searchParams }: { params: Promise<{ jeton: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { jeton } = await params;
  const { erreur } = await searchParams;
  const [inv, prm] = await Promise.all([invitationValide(jeton), db.parametres.findUnique({ where: { id: 1 }, select: { nomSociete: true } })]);
  const nom = prm?.nomSociete || NOM_LOGICIEL;
  return (
    <div className="page-connexion">
      <div className="visuel">
        <div className="marque" style={{ padding: 0 }}><LogoSociete repli="logiciel" /><strong style={{ color: "#fff" }}>{nom}</strong></div>
        <div>
          <h1>Bienvenue dans l&apos;équipe.</h1>
          <p>Votre compte a été préparé par l&apos;administrateur. Choisissez votre mot de passe : vous entrerez directement dans votre espace.</p>
        </div>
        <span style={{ fontSize: 13, color: "#a9b0bc" }}>Ensuite, connectez-vous avec votre adresse e-mail sur la page de connexion.</span>
      </div>
      <div className="formulaire">
        {inv ? (
          <form action={activerInvitation}>
            <div><h2>Activer mon compte</h2><p className="sous" style={{ margin: 0 }}>{inv.utilisateur.nom}{libelleFonction(inv.utilisateur.fonction) ? ` · ${libelleFonction(inv.utilisateur.fonction)}` : ""}</p></div>
            {erreur && <div className="erreur">{erreur}</div>}
            <input type="hidden" name="jeton" value={jeton} />
            <label className="champ">Adresse e-mail (identifiant)<input value={inv.utilisateur.email} readOnly autoComplete="username" /></label>
            <label className="champ">Mot de passe (10 caractères minimum)<input name="motDePasse" type="password" required minLength={10} autoComplete="new-password" autoFocus /></label>
            <label className="champ">Confirmer le mot de passe<input name="confirmation" type="password" required minLength={10} autoComplete="new-password" /></label>
            <button>Activer et entrer</button>
            <p className="muted" style={{ margin: 0 }}>Lien valable jusqu&apos;au {formatDateHeure(inv.expireLe)}, utilisable une seule fois.</p>
          </form>
        ) : (
          <div>
            <h2>Lien invalide ou expiré</h2>
            <p className="sous">Ce lien a déjà été utilisé ou n&apos;est plus valable. Demandez un nouveau lien à l&apos;administrateur.</p>
            <Link href="/connexion" className="bouton">Aller à la connexion</Link>
          </div>
        )}
      </div>
    </div>
  );
}
