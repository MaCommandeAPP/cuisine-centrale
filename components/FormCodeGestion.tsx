"use client";

import { useActionState } from "react";
import { creerSiteGestion, reinitialiserCodeGestion, type ResultatCode } from "@/lib/actions-gestion";
import BoutonCopier from "./BoutonCopier";

// Identifiants affichés une seule fois : le mot de passe est ensuite chiffré et ne peut plus être relu
function Identifiants({ r }: { r: ResultatCode }) {
  if (r.erreur) return <div className="erreur">{r.erreur}</div>;
  if (!r.ok) return null;
  const texte = `Espace gestion – ${r.nom}\nCode de gestion : ${r.code}\nMot de passe : ${r.motDePasse}`;
  return (
    <div className="identifiants">
      <strong>Identifiants à transmettre au site « {r.nom} »</strong>
      <div className="identifiants-grille"><span>Code de gestion</span><code>{r.code}</code><span>Mot de passe</span><code>{r.motDePasse}</code></div>
      <div className="ligne"><BoutonCopier texte={texte} /><span className="muted">Notez-le maintenant : il ne sera plus affiché.</span></div>
    </div>
  );
}

export function FormNouveauCode({ types }: { types: string[] }) {
  const [r, action, enCours] = useActionState(creerSiteGestion, {} as ResultatCode);
  return (
    <form action={action} className="carte">
      <h3 style={{ marginTop: 0 }}>Nouveau site en gestion</h3>
      <div className="ligne">
        <label className="champ large">Nom du site<input name="nom" required placeholder="Restaurant scolaire de …" /></label>
        <label className="champ">Type<select name="type">{types.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="champ">Responsable<input name="responsable" placeholder="facultatif" /></label>
      </div>
      <div className="ligne">
        <label className="champ">Code de gestion<input name="code" placeholder="généré si vide" className="moyen" /></label>
        <label className="champ">Mot de passe<input name="motDePasse" placeholder="généré si vide" className="moyen" autoComplete="off" /></label>
        <button disabled={enCours}>{enCours ? "Création…" : "Créer le code de gestion"}</button>
      </div>
      <Identifiants r={r} />
    </form>
  );
}

export function FormReinitialiser({ id }: { id: number }) {
  const [r, action, enCours] = useActionState(reinitialiserCodeGestion, {} as ResultatCode);
  return (
    <form action={action} className="reinit">
      <input type="hidden" name="id" value={id} />
      {!r.ok && <button className="second petit-bouton" disabled={enCours}>Nouveau mot de passe</button>}
      <Identifiants r={r} />
    </form>
  );
}
