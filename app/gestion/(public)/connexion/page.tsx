import { redirect } from "next/navigation";
import { utilisateurConnecte } from "@/lib/auth";
import { connexionGestion } from "@/lib/actions-gestion";
import { lireParametres } from "@/lib/parametres";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const u = await utilisateurConnecte();
  if (u?.role === "GESTION" || u?.role === "ADMIN") redirect("/gestion");
  const { erreur } = await searchParams;
  const prm = await lireParametres();
  return (
    <div className="gs-connexion">
      <div className="gs-connexion-carte">
        <div className="gs-marque"><span className="gs-logo">€</span><div><strong>Espace gestion</strong><span>{prm.nomCuisine}</span></div></div>
        <h1>Gestion de votre restaurant</h1>
        <p className="muted">Fréquentation, achats, personnel, frais généraux et analyse du coût de revient. Connectez-vous avec le code de gestion fourni par votre administrateur.</p>
        {erreur && <div className="erreur">{erreur}</div>}
        <form action={connexionGestion}>
          <label className="champ">Code de gestion<input name="code" required autoComplete="username" placeholder="GES-0000" style={{ textTransform: "uppercase" }} /></label>
          <label className="champ">Mot de passe<input name="motDePasse" type="password" required autoComplete="current-password" /></label>
          <button className="gs-bouton">Se connecter</button>
        </form>
        <p className="muted petit">Code ou mot de passe perdu : seul l'administrateur peut vous en délivrer un nouveau.</p>
      </div>
    </div>
  );
}
