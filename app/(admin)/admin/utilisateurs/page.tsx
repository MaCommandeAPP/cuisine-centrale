import { db } from "@/lib/db";
import { exigerRole } from "@/lib/auth";
import { enregistrerUtilisateur } from "@/lib/actions-auth";
import { formatDateHeure } from "@/lib/dates";
import { MODULE_CUISINE, MODULES_GESTION } from "@/lib/modules";

export const dynamic = "force-dynamic";

const ROLES = [["ADMIN", "Administrateur (tout)"], ["DIRECTEUR", "Directeur de secteur (crée et pilote ses codes de gestion)"], ["CUISINE", "Équipe cuisine (module cuisine centrale)"]];
const MODULES = [MODULE_CUISINE, ...MODULES_GESTION];

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string }> }) {
  const moi = await exigerRole("ADMIN");
  const { erreur, ok } = await searchParams;
  const [utilisateurs, nbClients] = await Promise.all([
    db.utilisateur.findMany({ where: { role: { not: "ETABLISSEMENT" } }, orderBy: [{ role: "asc" }, { nom: "asc" }] }),
    db.utilisateur.count({ where: { role: "ETABLISSEMENT" } }),
  ]);
  const champs = (u?: (typeof utilisateurs)[number]) => (
    <>
      <input type="hidden" name="id" value={u?.id ?? 0} />
      <label className="champ">Nom<input name="nom" defaultValue={u?.nom} required /></label>
      <label className="champ">E-mail<input name="email" type="email" defaultValue={u?.email} required /></label>
      <label className="champ">Rôle<select name="role" defaultValue={u?.role ?? "CUISINE"}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="champ">{u ? "Nouveau mot de passe (facultatif)" : "Mot de passe provisoire"}<input name="motDePasse" type="password" minLength={10} required={!u} autoComplete="new-password" /></label>
      <details className="droits-directeur" open={u?.role === "DIRECTEUR"}>
        <summary>Directeur : secteur et modules qu&apos;il peut ouvrir</summary>
        <label className="champ">Secteur<input name="secteur" defaultValue={u?.secteur ?? ""} placeholder="ex. Rhône Nord" /></label>
        <fieldset className="coches"><legend>Modules que le directeur peut ouvrir sur ses codes de gestion</legend>
          {MODULES.map((m) => <label key={m.cle} className="coche"><input type="checkbox" name="modulesAutorises" value={m.cle} defaultChecked={u ? u.modulesAutorises.includes(m.cle) : !["cuisine", "haccp"].includes(m.cle)} /> {m.libelle}</label>)}
        </fieldset>
      </details>
    </>
  );
  return (
    <>
      <h2>Utilisateurs</h2>
      <p className="sous">Comptes de l'équipe (administrateurs, directeurs de secteur et cuisine), avec mot de passe. Un directeur se connecte sur la page principale et arrive dans son espace Direction, où il crée les codes de gestion de son secteur. Les clients se connectent par le lien de leur établissement : leurs adresses se gèrent sur la fiche de chaque établissement ({nbClients} personne(s) côté clients se sont déjà connectées).</p>
      {erreur && <div className="erreur">{erreur}</div>}
      {ok && <div className="ok">Compte enregistré.</div>}
      <form action={enregistrerUtilisateur} className="carte"><h3 style={{ marginTop: 0 }}>Nouveau compte</h3><div className="ligne">{champs()}<button>Créer</button></div></form>
      <h3>Comptes existants ({utilisateurs.length})</h3>
      {utilisateurs.map((u) => (
        <form key={u.id} action={enregistrerUtilisateur} className="carte" style={{ opacity: u.actif ? 1 : 0.6 }}>
          <div className="ligne">
            {champs(u)}
            {u.id !== moi.id && <label className="champ">Actif<input type="checkbox" name="actif" defaultChecked={u.actif} /></label>}
            <button className="second">Enregistrer</button>
          </div>
          <span className="muted">Dernière connexion : {u.derniereConnexion ? formatDateHeure(u.derniereConnexion) : "jamais"}</span>
        </form>
      ))}
    </>
  );
}
