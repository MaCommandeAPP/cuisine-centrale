import { redirect } from "next/navigation";
import { compteEditeur, editeurConnecte } from "@/lib/editeur";
import { connexionEditeur } from "@/lib/actions-editeur";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  if (await editeurConnecte()) redirect("/editeur");
  const { erreur } = await searchParams;
  const compte = await compteEditeur();
  return (
    <div className="page-connexion">
      <div className="visuel">
        <div className="marque" style={{ padding: 0 }}><div className="logo" style={{ background: "rgba(255,255,255,.18)" }}>É</div><strong style={{ color: "#fff" }}>Espace éditeur</strong></div>
        <div>
          <h1>Vos sociétés clientes, leurs accès et leurs abonnements.</h1>
          <p>Chaque société a sa propre base de données : aucune ne voit les données d&apos;une autre.</p>
        </div>
        <span />
      </div>
      <div className="formulaire">
        {compte ? (
          <form action={connexionEditeur}>
            <div><h2>Connexion éditeur</h2></div>
            {erreur && <div className="erreur">{erreur}</div>}
            <label className="champ">Adresse e-mail<input name="email" type="email" required autoComplete="username" autoFocus /></label>
            <label className="champ">Mot de passe<input name="motDePasse" type="password" required autoComplete="current-password" /></label>
            {compte.secretCode && <label className="champ">Code à 6 chiffres de votre téléphone<input name="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={7} /></label>}
            <button>Se connecter</button>
          </form>
        ) : (
          <div style={{ maxWidth: 420 }}>
            <h2>Créer votre accès éditeur</h2>
            <p className="sous">Pour des raisons de sécurité, l&apos;accès éditeur se crée sur le serveur, dans le Terminal, dans le dossier de l&apos;application :</p>
            <pre className="journal-maj">npm run editeur -- acces</pre>
            <p className="sous">Saisissez votre adresse e-mail et un mot de passe (10 caractères minimum), puis rechargez cette page.</p>
          </div>
        )}
      </div>
    </div>
  );
}
