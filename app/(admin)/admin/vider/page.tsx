import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { viderLaBase } from "@/lib/actions-vider";

export const dynamic = "force-dynamic";

// Vider la base : repartir d'une application vierge pour un vrai test ou la mise en service
export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; fait?: string }> }) {
  const u = await exigerRole("ADMIN");
  const sp = await searchParams;
  const [admins, nbClients, nbRecettes, nbSites, nbComptes] = await Promise.all([
    db.utilisateur.findMany({ where: { role: "ADMIN" }, select: { email: true, nom: true }, orderBy: { email: "asc" } }),
    db.etablissement.count(), db.recette.count(), db.siteGestion.count(), db.utilisateur.count({ where: { role: { not: "ADMIN" } } }),
  ]);
  return (
    <>
      <h2>Vider la base de données</h2>
      <p className="sous">Supprime toutes les données (démonstration comprise) pour repartir d&apos;une application vierge. Seuls les comptes administrateur sont gardés.</p>
      {sp.fait && <div className="ok">Base vidée. Vous restez connecté avec {u.email}.</div>}
      {sp.erreur && <div className="erreur">Tapez exactement VIDER pour confirmer.</div>}
      <div className="carte" style={{ maxWidth: 760 }}>
        <h3 style={{ marginTop: 0 }}>Ce qui est supprimé</h3>
        <p>Établissements clients ({nbClients}), fiches recettes ({nbRecettes}), produits, fournisseurs, menus, commandes, plans de production, tournées, chauffeurs, véhicules, codes de gestion ({nbSites}) et toutes leurs saisies, HACCP, commandes fournisseurs, et les comptes non administrateur ({nbComptes}).</p>
        <h3>Ce qui est gardé</h3>
        <ul>
          {admins.map((a) => <li key={a.email}><strong>{a.email}</strong> · {a.nom} (même mot de passe)</li>)}
          <li>Taux de TVA, profils de taux de charges et catégories de gestion par défaut</li>
        </ul>
        <form action={viderLaBase} style={{ display: "grid", gap: 12, marginTop: 16 }}>
          <label className="champ">Tapez VIDER pour confirmer<input name="confirmation" autoComplete="off" required placeholder="VIDER" /></label>
          <button className="danger">Vider définitivement la base</button>
        </form>
        <p className="muted petit-texte">Cette opération est définitive. Pour garder une copie avant : <code>pg_dump cuisine &gt; sauvegarde.sql</code> dans le Terminal.</p>
      </div>
    </>
  );
}
