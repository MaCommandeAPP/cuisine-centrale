import { exigerRole, sitesAttribues } from "@/lib/auth";
import { db } from "@/lib/db";
import { ouvrirGestion } from "@/lib/actions-gestion";

export const dynamic = "force-dynamic";

// Ouverture d'une gestion : le code est pré-rempli, la personne le valide pour entrer dans cette gestion
export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string; suite?: string; erreur?: string }> }) {
  const u = await exigerRole("ADMIN", "DIRECTEUR", "CUISINE");
  const sp = await searchParams;
  const site = sp.code ? await db.siteGestion.findUnique({ where: { code: sp.code.toUpperCase() } }) : null;
  const mesSites = u.role === "ADMIN" ? await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } }) : await sitesAttribues(u);
  return (
    <div className="page-connexion">
      <div className="visuel">
        <div className="marque" style={{ padding: 0 }}><div className="logo" style={{ background: "rgba(255,255,255,.18)" }}>€</div><strong style={{ color: "#fff" }}>Ouverture d&apos;une gestion</strong></div>
        <div>
          <h1>{site ? site.nom : "Choisissez la gestion à ouvrir"}</h1>
          <p>Une fois la gestion ouverte, tous les modules (effectifs, achats, HACCP, commandes fournisseurs, cuisine centrale…) concernent uniquement ce code de gestion. Revenez à votre profil à tout moment avec « Mon profil », en haut de l&apos;écran.</p>
        </div>
        <span style={{ fontSize: 13, color: "#9fd8cd" }}>{u.nom}</span>
      </div>
      <div className="formulaire">
        <form action={ouvrirGestion}>
          <div><h2>Code de gestion</h2><p className="sous" style={{ margin: 0 }}>Vérifiez le code puis ouvrez la gestion.</p></div>
          {sp.erreur && <div className="erreur">{sp.erreur}</div>}
          <input type="hidden" name="suite" value={sp.suite ?? ""} />
          <label className="champ">Code de gestion<input name="code" className="champ-code" defaultValue={site?.code ?? sp.code ?? ""} list="codes-gestion" required autoFocus autoComplete="off" /></label>
          <datalist id="codes-gestion">{mesSites.map((s) => <option key={s.id} value={s.code}>{s.nom}</option>)}</datalist>
          <button>Ouvrir la gestion</button>
          <a href="/profil" className="muted">← Revenir à mon profil</a>
        </form>
      </div>
    </div>
  );
}
