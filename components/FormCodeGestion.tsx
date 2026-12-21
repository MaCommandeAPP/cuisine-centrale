"use client";

import { useActionState, useState } from "react";
import { creerSiteGestion, reinitialiserCodeGestion, type ResultatCode } from "@/lib/actions-gestion";
import BoutonCopier from "./BoutonCopier";
import { MODULE_CUISINE, MODULES_GESTION } from "@/lib/modules";

/** Modules ouverts par un code de gestion (création et réglages du site) */
export function ChoixModules({ cuisine, setCuisine, estCuisine, modules, desactive, autorises }: {
  cuisine: boolean; setCuisine?: (v: boolean) => void; estCuisine: boolean; modules: string[]; desactive?: boolean; autorises?: string[];
}) {
  const ok = (cle: string) => !autorises || autorises.includes(cle);
  return (
    <fieldset className="coches modules-code">
      <legend>Modules ouverts par ce code</legend>
      {ok("cuisine") && <label className="coche module">
        <input type="checkbox" name="accesCuisineCentrale" {...(setCuisine ? { checked: estCuisine || cuisine, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setCuisine(e.target.checked) } : { defaultChecked: estCuisine || cuisine })} disabled={desactive || estCuisine} />
        <span><strong>{MODULE_CUISINE.libelle}</strong><small>{MODULE_CUISINE.detail}{estCuisine && " (inclus pour une cuisine centrale)"}</small></span>
      </label>}
      {MODULES_GESTION.filter((m) => ok(m.cle)).map((m) => (
        <label key={m.cle} className="coche module">
          <input type="checkbox" name="modules" value={m.cle} defaultChecked={modules.includes(m.cle)} disabled={desactive} />
          <span><strong>{m.libelle}</strong><small>{m.detail}</small></span>
        </label>
      ))}
    </fieldset>
  );
}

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

export function FormNouveauCode({ types, convives, services, autorises, directeurs }: { types: string[]; convives: string[]; services: string[]; autorises?: string[]; directeurs?: { id: number; nom: string; secteur: string | null }[] }) {
  const [r, action, enCours] = useActionState(creerSiteGestion, {} as ResultatCode);
  const typesOk = autorises && !autorises.includes("cuisine") ? types.filter((t) => t !== "Cuisine centrale") : types;
  const [type, setType] = useState(typesOk.includes("Restaurant scolaire") ? "Restaurant scolaire" : typesOk[0]);
  const [cuisine, setCuisine] = useState(false);
  const estCuisine = type === "Cuisine centrale";
  return (
    <form action={action} className="carte">
      <h3 style={{ marginTop: 0 }}>Nouveau site en gestion</h3>
      <div className="ligne">
        <label className="champ large">Nom du site<input name="nom" required placeholder="Restaurant scolaire de …" /></label>
        <label className="champ">Type<select name="type" value={type} onChange={(e) => setType(e.target.value)}>{typesOk.map((t) => <option key={t}>{t}</option>)}</select></label>
        {directeurs && directeurs.length > 0 && <label className="champ">Directeur<select name="directeurId" defaultValue=""><option value="">Aucun (suivi par le siège)</option>{directeurs.map((d) => <option key={d.id} value={d.id}>{d.nom}{d.secteur ? ` · ${d.secteur}` : ""}</option>)}</select></label>}
        <label className="champ">Responsable<input name="responsable" placeholder="facultatif" /></label>
      </div>
      <fieldset className="coches">
        <legend>Convives servis <span className="muted">(colonnes de la saisie des effectifs)</span></legend>
        {convives.map((c) => <label key={c} className="coche"><input type="checkbox" name="convives" value={c} /> {c}</label>)}
      </fieldset>
      <fieldset className="coches">
        <legend>Services assurés</legend>
        {services.map((s) => <label key={s} className="coche"><input type="checkbox" name="services" value={s} defaultChecked={s === "Déjeuner"} /> {s}</label>)}
      </fieldset>
      <ChoixModules cuisine={cuisine} setCuisine={setCuisine} estCuisine={estCuisine} modules={MODULES_GESTION.map((m) => m.cle)} autorises={autorises} />
      {(estCuisine || cuisine) && (!autorises || autorises.includes("cuisine")) && (
        <fieldset className="coches" style={{ display: "grid", gap: 10 }}>
          <legend>Cuisine centrale <span className="muted">(imprimé sur les étiquettes ; modifiable ensuite dans les Réglages du site)</span></legend>
          <div className="ligne">
            <label className="champ large">Nom de la cuisine<input name="nomCuisine" placeholder="le nom du site si vide" /></label>
            <label className="champ">Numéro d&apos;agrément sanitaire<input name="numeroAgrement" required placeholder="FR 75.056.001 CE" /></label>
          </div>
          <div className="ligne">
            <label className="champ large">Adresse de la cuisine<input name="adresseCuisine" placeholder="départ et retour des tournées" /></label>
            <label className="champ">Téléphone<input name="telephoneCuisine" /></label>
          </div>
        </fieldset>
      )}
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
