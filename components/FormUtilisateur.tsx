"use client";

import { useState } from "react";
import { enregistrerUtilisateur } from "@/lib/actions-auth";
import { DROITS, FONCTIONS, roleDesDroits } from "@/lib/droits";

type Compte = { id: number; nom: string; email: string; fonction: string | null; droits: string[]; secteur: string | null; modulesAutorises: string[]; actif: boolean; sites: number[] };
type Site = { id: number; code: string; nom: string; actif: boolean };

// Formulaire d'un compte de l'équipe : la fonction pré-coche des droits, que l'administrateur ajuste librement
export default function FormUtilisateur({ u, estMoi, modules, smtp, sites }: { u?: Compte; estMoi?: boolean; modules: { cle: string; libelle: string }[]; smtp: boolean; sites: Site[] }) {
  const [filtreSite, setFiltreSite] = useState("");
  const [fonction, setFonction] = useState(u?.fonction ?? "");
  const [droits, setDroits] = useState<string[]>(u?.droits ?? []);
  const basculer = (d: string) => setDroits((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]));
  const role = roleDesDroits(droits);
  return (
    <form action={enregistrerUtilisateur} className="form-utilisateur">
      <input type="hidden" name="id" value={u?.id ?? 0} />
      <div className="ligne">
        <label className="champ">Nom<input name="nom" defaultValue={u?.nom} required /></label>
        <label className="champ">E-mail<input name="email" type="email" defaultValue={u?.email} required /></label>
        <label className="champ">Fonction
          <select name="fonction" value={fonction} onChange={(e) => { setFonction(e.target.value); const t = FONCTIONS.find((f) => f.cle === e.target.value); if (t) setDroits(t.droits); }}>
            <option value="">— Choisir —</option>
            {FONCTIONS.map((f) => <option key={f.cle} value={f.cle}>{f.libelle}</option>)}
          </select>
        </label>
      </div>
      <fieldset className="coches droits">
        <legend>Droits de ce compte <span className="muted">(pré-cochés selon la fonction, modifiables)</span></legend>
        {DROITS.map((d) => (
          <label key={d.cle} className={`coche droit${droits.includes(d.cle) ? " coche-active" : ""}`}>
            <input type="checkbox" name="droits" value={d.cle} checked={droits.includes(d.cle)} onChange={() => basculer(d.cle)} disabled={estMoi && d.cle === "admin"} />
            <span><strong>{d.libelle}</strong><small>{d.detail}</small></span>
          </label>
        ))}
        {estMoi && <input type="hidden" name="droits" value="admin" />}
      </fieldset>
      <p className="muted" style={{ margin: "4px 0 8px" }}>
        {!droits.length ? "Cochez au moins un droit." : role === "ADMIN" ? "Accès complet à l'administration et à tous les modules." : role === "DIRECTEUR" ? "Arrive dans l'espace Direction (codes de gestion de son secteur)" + (droits.some((d) => d !== "direction") ? ", avec aussi l'accès cuisine centrale coché." : ".") : "Arrive dans la cuisine centrale et ne voit que les parties cochées."}
      </p>
      {!droits.includes("admin") && (
        <fieldset className="coches sites-attribues">
          <legend>Codes de gestion attribués <span className="muted">({droits.includes("direction") ? "il en devient le directeur" : "il ouvre la gestion de ces sites ; sans droit cuisine coché, tous les modules du code lui sont ouverts"})</span></legend>
          {sites.length > 8 && <input type="search" placeholder="Filtrer les codes…" value={filtreSite} onChange={(e) => setFiltreSite(e.target.value)} aria-label="Filtrer les codes de gestion" />}
          {sites.map((x) => (
            <label key={x.id} className="coche-site" hidden={Boolean(filtreSite) && !`${x.code} ${x.nom}`.toLowerCase().includes(filtreSite.toLowerCase())}>
              <input type="checkbox" name="sites" value={x.id} defaultChecked={u?.sites.includes(x.id)} />
              <span className="code-gestion">{x.code}</span> {x.nom}{x.actif ? "" : " (suspendu)"}
            </label>
          ))}
          {!sites.length && <span className="muted">Aucun code de gestion pour l&apos;instant.</span>}
        </fieldset>
      )}
      {droits.includes("direction") && (
        <div className="droits-directeur">
          <label className="champ">Secteur<input name="secteur" defaultValue={u?.secteur ?? ""} placeholder="ex. Rhône Nord" /></label>
          <fieldset className="coches"><legend>Modules qu&apos;il peut ouvrir sur ses codes de gestion</legend>
            {modules.map((m) => <label key={m.cle} className="coche"><input type="checkbox" name="modulesAutorises" value={m.cle} defaultChecked={u?.modulesAutorises.length ? u.modulesAutorises.includes(m.cle) : !["cuisine", "haccp"].includes(m.cle)} /> {m.libelle}</label>)}
          </fieldset>
        </div>
      )}
      <div className="ligne">
        <label className="champ">{u ? "Nouveau mot de passe (facultatif)" : "Mot de passe provisoire (facultatif)"}
          <input name="motDePasse" type="password" minLength={10} autoComplete="new-password" placeholder={u ? "" : "Vide = lien de connexion"} />
        </label>
        {!u && smtp && <label className="coche"><input type="checkbox" name="envoyer" defaultChecked /> Envoyer aussi le lien par e-mail</label>}
        {u && !estMoi && <label className="coche"><input type="checkbox" name="actif" defaultChecked={u.actif} /> Compte actif</label>}
        <button className={u ? "second" : ""}>{u ? "Enregistrer" : "Créer le compte"}</button>
      </div>
      {!u && <p className="muted" style={{ margin: 0 }}>Sans mot de passe, un lien de connexion est créé : vous le remettez à la personne, qui choisit elle-même son mot de passe.</p>}
    </form>
  );
}
