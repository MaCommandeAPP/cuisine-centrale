import { exigerEspaceHaccp, CATEGORIES_NC } from "@/lib/haccp";
import { enregistrerNonConformite, cloturerNonConformite } from "@/lib/actions-haccp";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
const dh = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<{ ok?: string; erreur?: string; categorie?: string }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const sp = await searchParams;
  const filtre = sp.categorie && CATEGORIES_NC[sp.categorie] ? sp.categorie : undefined;
  const [ouvertes, traitees] = await Promise.all([
    db.haccpNonConformite.findMany({ where: { espace: ctx.espace, statut: "OUVERTE", categorie: filtre }, orderBy: { le: "desc" } }),
    db.haccpNonConformite.findMany({ where: { espace: ctx.espace, statut: "TRAITEE", categorie: filtre }, orderBy: { clotureeLe: "desc" }, take: 100 }),
  ]);
  const b = `/haccp/${ctx.espace}`;
  return (
    <>
      <h2>Non-conformités et actions correctives</h2>
      <p className="sous">Les écarts relevés dans les autres registres (température hors limites, réception refusée, cuisson ou refroidissement non conforme, nettoyage non fait, contrôle défavorable, livraison trop chaude) ouvrent automatiquement une fiche ici. Une fiche se clôture en décrivant l&apos;action corrective.</p>
      {sp.ok && <div className="ok">Non-conformité enregistrée.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form className="ligne no-print">
        <label className="champ">Catégorie<select name="categorie" defaultValue={filtre ?? ""}><option value="">Toutes</option>{Object.entries(CATEGORIES_NC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button className="second">Filtrer</button>
      </form>

      <h3>Ouvertes ({ouvertes.length})</h3>
      <div className="liste-haccp">
        {ouvertes.map((nc) => (
          <div key={nc.id} className="carte">
            <div className="entete-menu"><strong>{CATEGORIES_NC[nc.categorie] ?? nc.categorie}</strong><span className="muted">{dh(nc.le)}{nc.responsable ? ` · ${nc.responsable}` : ""}</span></div>
            <p>{nc.description}</p>
            <form action={cloturerNonConformite} className="form-compact">
              <input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="id" value={nc.id} />
              <label className="champ" style={{ flex: 1 }}>Action corrective<input name="action" defaultValue={nc.action ?? ""} placeholder="ex. produit jeté, thermostat réglé, fournisseur prévenu…" /></label>
              <button>Clôturer</button>
            </form>
          </div>
        ))}
        {ouvertes.length === 0 && <p className="muted">Aucune non-conformité ouverte.</p>}
      </div>

      <h3>Déclarer une non-conformité</h3>
      <form action={enregistrerNonConformite} className="carte form-compact">
        <input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="retour" value={`${b}/non-conformites`} />
        <label className="champ">Catégorie<select name="categorie">{Object.entries(CATEGORIES_NC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="champ" style={{ flex: 2 }}>Description<input name="description" required /></label>
        <label className="champ" style={{ flex: 2 }}>Action immédiate<input name="action" /></label>
        <label className="champ">Responsable<input name="responsable" defaultValue={ctx.auteur} /></label>
        <button>Enregistrer</button>
      </form>

      <h3>Historique</h3>
      <div className="tableau"><table className="table-haccp">
        <thead><tr><th>Ouverte le</th><th>Catégorie</th><th>Description</th><th>Action corrective</th><th>Clôturée le</th></tr></thead>
        <tbody>{traitees.map((nc) => (
          <tr key={nc.id}><td>{dh(nc.le)}</td><td>{CATEGORIES_NC[nc.categorie] ?? nc.categorie}</td><td>{nc.description}</td><td>{nc.action}</td><td>{nc.clotureeLe ? dh(nc.clotureeLe) : ""}</td></tr>
        ))}
        {traitees.length === 0 && <tr><td colSpan={5} className="muted">Aucune fiche clôturée.</td></tr>}</tbody>
      </table></div>
    </>
  );
}
