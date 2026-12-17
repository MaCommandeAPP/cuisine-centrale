import { db } from "@/lib/db";
import { exigerRole } from "@/lib/auth";
import { enregistrerUtilisateur } from "@/lib/actions-auth";
import { formatDateHeure } from "@/lib/dates";

export const dynamic = "force-dynamic";

const ROLES = [["ADMIN", "Administrateur (tout)"], ["CUISINE", "Équipe cuisine (commandes, production)"], ["ETABLISSEMENT", "Établissement client"]];

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string }> }) {
  const moi = await exigerRole("ADMIN");
  const { erreur, ok } = await searchParams;
  const [utilisateurs, etabs] = await Promise.all([
    db.utilisateur.findMany({ orderBy: [{ role: "asc" }, { nom: "asc" }], include: { etablissement: true } }),
    db.etablissement.findMany({ where: { actif: true }, orderBy: { nom: "asc" } }),
  ]);
  const champs = (u?: (typeof utilisateurs)[number]) => (
    <>
      <input type="hidden" name="id" value={u?.id ?? 0} />
      <label className="champ">Nom<input name="nom" defaultValue={u?.nom} required /></label>
      <label className="champ">E-mail<input name="email" type="email" defaultValue={u?.email} required /></label>
      <label className="champ">Rôle<select name="role" defaultValue={u?.role ?? "ETABLISSEMENT"}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="champ">Établissement (comptes clients)<select name="etablissementId" defaultValue={u?.etablissementId ?? ""}><option value="">—</option>{etabs.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}</select></label>
      <label className="champ">{u ? "Nouveau mot de passe (facultatif)" : "Mot de passe provisoire"}<input name="motDePasse" type="password" minLength={10} required={!u} autoComplete="new-password" /></label>
    </>
  );
  return (
    <>
      <h2>Utilisateurs</h2>
      <p className="sous">Créez les comptes de l'équipe cuisine et un ou plusieurs comptes par établissement client. Communiquez le mot de passe provisoire à la personne : elle pourra le changer dans « Mon compte ».</p>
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
          <span className="muted">{u.etablissement ? `Commande pour ${u.etablissement.nom} · ` : ""}Dernière connexion : {u.derniereConnexion ? formatDateHeure(u.derniereConnexion) : "jamais"}</span>
        </form>
      ))}
    </>
  );
}
