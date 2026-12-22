import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { utilisateurConnecte, accueilUtilisateur } from "@/lib/auth";
import { connexion, creerPremierAdmin } from "@/lib/actions-auth";
import { multiSocietes } from "@/lib/hote";
import { adresseLogo } from "@/lib/logo";
import { NOM_LOGICIEL } from "@/lib/logiciel";
import LogoLogiciel from "@/components/LogoLogiciel";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { erreur } = await searchParams;
  const u = await utilisateurConnecte();
  if (u) redirect(await accueilUtilisateur(u));
  // Plusieurs sociétés : le premier administrateur est créé par l'éditeur (lien d'accès), jamais depuis cette page
  const premier = !multiSocietes() && (await db.utilisateur.count()) === 0;
  const [logo, prm] = await Promise.all([adresseLogo(), db.parametres.findUnique({ where: { id: 1 }, select: { nomSociete: true } }).catch(() => null)]);
  const nom = prm?.nomSociete || NOM_LOGICIEL;
  return (
    <div className="page-connexion">
      <div className="visuel">
        {logo
          // eslint-disable-next-line @next/next/no-img-element
          ? <div className="marque" style={{ padding: 0 }}><img src={logo} alt={nom} className="connexion-logo" /><strong style={{ color: "#fff" }}>{nom}</strong></div>
          : <div className="marque" style={{ padding: 0 }}><LogoLogiciel /><strong style={{ color: "#fff" }}>{nom}</strong></div>}
        <div>
          <h1>Les commandes de vos établissements, de la saisie à la livraison.</h1>
          <p>Un seul outil pour recevoir les commandes, calculer la production et préparer les livraisons.</p>
          <ul>
            <li>Commandes en ligne jusqu'à l'heure limite</li>
            <li>Grammages adaptés à chaque type de convive</li>
            <li>Plan de production et achats calculés automatiquement</li>
          </ul>
        </div>
        <span style={{ fontSize: 13, color: "#a9b0bc" }}>{nom !== NOM_LOGICIEL && `${NOM_LOGICIEL} · `}Liaison froide · 7 jours sur 7 · midi et soir</span>
      </div>
      <div className="formulaire">
        {premier ? (
          <form action={creerPremierAdmin}>
            <div><h2>Bienvenue</h2><p className="sous" style={{ margin: 0 }}>Créez le compte administrateur pour démarrer.</p></div>
            {erreur && <div className="erreur">{erreur}</div>}
            <label className="champ">Votre nom<input name="nom" required autoComplete="name" /></label>
            <label className="champ">Adresse e-mail<input name="email" type="email" required autoComplete="email" /></label>
            <label className="champ">Mot de passe (10 caractères minimum)<input name="motDePasse" type="password" required minLength={10} autoComplete="new-password" /></label>
            <label className="champ">Confirmer le mot de passe<input name="confirmation" type="password" required minLength={10} autoComplete="new-password" /></label>
            <button>Créer le compte et entrer</button>
          </form>
        ) : (
          <form action={connexion}>
            <div><h2>Connexion</h2><p className="sous" style={{ margin: 0 }}>Cuisine, administration et établissements clients.</p></div>
            {erreur && <div className="erreur">{erreur}</div>}
            <label className="champ">Adresse e-mail<input name="email" type="email" required autoComplete="username" autoFocus /></label>
            <label className="champ">Mot de passe<input name="motDePasse" type="password" required autoComplete="current-password" /></label>
            <button>Se connecter</button>
            <p className="muted" style={{ margin: 0 }}>Mot de passe oublié ? Contactez la cuisine centrale, qui peut le réinitialiser.</p>
          </form>
        )}
      </div>
    </div>
  );
}
