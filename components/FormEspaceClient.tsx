"use client";

import { useActionState } from "react";
import { ouvrirEspaceClient } from "@/lib/actions-site";
import s from "./SiteVitrine.module.css";

export default function FormEspaceClient({ domaine }: { domaine: string }) {
  const [etat, action, enCours] = useActionState(ouvrirEspaceClient, {});
  return (
    <form action={action} className={s.acces}>
      <label htmlFor="societe">Identifiant de votre société</label>
      <div className={s.adresse}>
        <input id="societe" name="societe" defaultValue={etat.saisie} placeholder="votre-societe" autoComplete="organization" autoCapitalize="none" spellCheck={false} required
          aria-invalid={!!etat.erreur} aria-describedby={etat.erreur ? "societe-erreur" : undefined} />
        <span>.{domaine}</span>
      </div>
      {etat.erreur && <p id="societe-erreur" role="alert" className={s.erreur}>{etat.erreur}</p>}
      <button disabled={enCours}>{enCours ? "Ouverture…" : "Ouvrir mon espace"}</button>
      <button className={s.secondaire} name="acces" value="gestion" disabled={enCours}>J&apos;ai un code de gestion</button>
    </form>
  );
}
