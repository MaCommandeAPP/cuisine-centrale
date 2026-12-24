"use client";

import { useState } from "react";
import { enregistrerUtilisateur } from "@/lib/actions-auth";
import { aDroitCuisine, changerNiveau, DROITS_GENERAUX, DROITS_GESTION, DROITS_MODULES, DROITS_SIEGE, FONCTIONS, GESTION_LIMITEE, lireDroits, niveau, roleDesDroits, type Acces, type Niveau } from "@/lib/droits";

const NIVEAUX: { cle: Niveau; libelle: string }[] = [{ cle: "aucun", libelle: "Aucun" }, { cle: "lire", libelle: "Voir" }, { cle: "modifier", libelle: "Modifier" }];

type Compte = { id: number; nom: string; email: string; fonction: string | null; droits: string[]; secteur: string | null; modulesAutorises: string[]; actif: boolean; sites: number[] };
type Site = { id: number; code: string; nom: string; actif: boolean; modules: string[] };

// Formulaire d'un compte de l'équipe : la fonction pré-coche des droits, que l'administrateur ajuste librement
export default function FormUtilisateur({ u, estMoi, modules, smtp, sites, vendus }: { u?: Compte; estMoi?: boolean; modules: { cle: string; libelle: string }[]; smtp: boolean; sites: Site[]; vendus: string[] | null }) {
  const [filtreSite, setFiltreSite] = useState("");
  const [fonction, setFonction] = useState(u?.fonction ?? "");
  const [droits, setDroits] = useState<string[]>(u?.droits ?? []);
  const [attribues, setAttribues] = useState<number[]>(u?.sites ?? []);
  const basculer = (d: string) => setDroits((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]));
  const role = roleDesDroits(droits), admin = role === "ADMIN", direction = role === "DIRECTEUR", limite = droits.includes(GESTION_LIMITEE);
  // Fonctions et non composants : redéfinies à chaque rendu, elles feraient perdre le focus au clavier
  const coche = (d: Acces, verrou = false) => (
    <label key={d.cle} className={`coche droit${droits.includes(d.cle) ? " coche-active" : ""}`}>
      <input type="checkbox" checked={droits.includes(d.cle)} onChange={() => basculer(d.cle)} disabled={verrou} />
      <span><strong>{d.libelle}</strong><small>{d.detail}</small></span>
    </label>
  );
  // Un droit ne suffit pas : le module doit aussi être vendu à la société et ouvert sur un code attribué
  const manque = (d: { cle: string; module: string }) => {
    if (niveau(droits, `g:${d.cle}`) === "aucun") return null;
    if (vendus && !vendus.includes(d.module)) return "Pas compris dans les modules vendus à votre société : à cocher dans l'espace éditeur.";
    const siens = droits.includes("siege_sites") ? sites : sites.filter((s) => attribues.includes(s.id));
    if (!siens.length) return "Attribuez un code de gestion plus bas, sinon rien ne s'affichera.";
    return siens.some((s) => s.modules.includes(d.module)) ? null : "Module fermé sur les codes attribués : à cocher dans Codes de gestion › Codes et modules.";
  };
  const choix = (d: Acces, cle: string, alerte?: string | null) => (
    <div key={cle} className="droits-acces-ligne">
      <span><strong>{d.libelle}</strong><small>{d.detail}</small>{alerte && <small className="droits-acces-alerte">{alerte}</small>}</span>
      <div className="droits-acces-niveaux" role="group" aria-label={d.libelle}>
        {NIVEAUX.map((n) => <button key={n.cle} type="button" aria-pressed={niveau(droits, cle) === n.cle} onClick={() => setDroits((x) => changerNiveau(x, cle, n.cle))}>{n.libelle}</button>)}
      </div>
    </div>
  );
  return (
    <form action={enregistrerUtilisateur} className="form-utilisateur">
      <input type="hidden" name="id" value={u?.id ?? 0} />
      <div className="ligne">
        <label className="champ">Nom<input name="nom" defaultValue={u?.nom} required /></label>
        <label className="champ">E-mail<input name="email" type="email" defaultValue={u?.email} required /></label>
        <label className="champ">Fonction
          <select name="fonction" value={fonction} onChange={(e) => { setFonction(e.target.value); const t = FONCTIONS.find((f) => f.cle === e.target.value); if (t && !estMoi) setDroits(t.droits); }}>
            <option value="">— Choisir —</option>
            {FONCTIONS.map((f) => <option key={f.cle} value={f.cle}>{f.libelle}</option>)}
          </select>
        </label>
      </div>
      {droits.map((d) => <input key={d} type="hidden" name="droits" value={d} />)}
      <fieldset className="coches droits">
        <legend>Rôle général <span className="muted">(la fonction choisie remplit tout ; chaque accès reste modifiable)</span></legend>
        {DROITS_GENERAUX.map((d) => coche(d, estMoi && d.cle === "admin"))}
      </fieldset>
      {!admin && <>
        <fieldset className="droits-acces">
          <legend>Cuisine centrale, fiches et HACCP</legend>
          {DROITS_MODULES.map((d) => choix(d, d.cle))}
        </fieldset>
        {!direction && <>
          <fieldset className="coches droits">
            <legend>Contrôle de gestion <span className="muted">(ce que fait le siège, pour les gestions attribuées ou pour toutes)</span></legend>
            {DROITS_SIEGE.map((d) => coche(d))}
          </fieldset>
          <fieldset className="droits-acces">
            <legend>Dans les gestions ouvertes</legend>
            <div className="ligne">
              <label className="coche"><input type="radio" name="portee" checked={!limite} onChange={() => setDroits((x) => x.filter((d) => d !== GESTION_LIMITEE))} /> Tous les modules du code</label>
              <label className="coche"><input type="radio" name="portee" checked={limite} onChange={() => setDroits((x) => [...x, GESTION_LIMITEE])} /> Choisir module par module</label>
            </div>
            {limite && DROITS_GESTION.map((d) => choix(d, `g:${d.cle}`, manque(d)))}
          </fieldset>
        </>}
      </>}
      <p className="muted" style={{ margin: "4px 0 8px" }}>
        {!droits.some((d) => !d.startsWith("g:")) ? "Donnez au moins un accès, ou attribuez un code de gestion." : role === "ADMIN" ? "Accès complet à l'administration et à tous les modules." : role === "DIRECTEUR" ? "Arrive dans l'espace Direction (codes de gestion de son secteur)" + (droits.some((d) => d !== "direction") ? ", avec aussi l'accès cuisine centrale coché." : ".") : aDroitCuisine(lireDroits(droits).droits) ? "Arrive dans son espace et ne voit que les parties ouvertes." : "Arrive dans son espace, avec ses gestions et les parties ouvertes."}
      </p>
      {!droits.includes("admin") && (
        <fieldset className="coches sites-attribues">
          <legend>Codes de gestion attribués <span className="muted">({droits.includes("direction") ? "il en devient le directeur" : droits.includes("siege_sites") ? "inutile ici : toutes les gestions lui sont ouvertes" : "il ouvre la gestion de ces sites"})</span></legend>
          {sites.length > 8 && <input type="search" placeholder="Filtrer les codes…" value={filtreSite} onChange={(e) => setFiltreSite(e.target.value)} aria-label="Filtrer les codes de gestion" />}
          {sites.map((x) => (
            <label key={x.id} className="coche-site" hidden={Boolean(filtreSite) && !`${x.code} ${x.nom}`.toLowerCase().includes(filtreSite.toLowerCase())}>
              <input type="checkbox" name="sites" value={x.id} checked={attribues.includes(x.id)} onChange={(e) => { const oui = e.target.checked; setAttribues((l) => (oui ? [...l, x.id] : l.filter((y) => y !== x.id))); }} />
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
