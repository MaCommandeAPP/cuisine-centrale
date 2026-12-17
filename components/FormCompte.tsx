import { changerMotDePasse } from "@/lib/actions-auth";
import type { UtilisateurConnecte } from "@/lib/auth";

export default function FormCompte({ u, erreur, ok }: { u: UtilisateurConnecte; erreur?: string; ok?: string }) {
  return (
    <>
      <h2>Mon compte</h2>
      <p className="sous">{u.nom} · {u.email}</p>
      {erreur && <div className="erreur">{erreur}</div>}
      {ok && <div className="ok">Mot de passe modifié.</div>}
      <form action={changerMotDePasse} className="carte" style={{ maxWidth: 460, display: "grid", gap: 12 }}>
        <h3 style={{ margin: 0 }}>Changer le mot de passe</h3>
        <label className="champ">Mot de passe actuel<input name="actuel" type="password" required autoComplete="current-password" /></label>
        <label className="champ">Nouveau mot de passe (10 caractères minimum)<input name="nouveau" type="password" required minLength={10} autoComplete="new-password" /></label>
        <label className="champ">Confirmer<input name="confirmation" type="password" required minLength={10} autoComplete="new-password" /></label>
        <div><button>Enregistrer</button></div>
      </form>
    </>
  );
}
