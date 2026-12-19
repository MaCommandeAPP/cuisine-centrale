import { exigerEspaceHaccp, parametresHaccp } from "@/lib/haccp";
import { enregistrerControle } from "@/lib/actions-haccp";
import { db } from "@/lib/db";
import { aujourdhuiISO, versDate, formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<{ ok?: string; nc?: string }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const sp = await searchParams;
  const p = await parametresHaccp(ctx.espace);
  const controles = await db.haccpControle.findMany({ where: { espace: ctx.espace }, orderBy: [{ date: "desc" }, { id: "desc" }], take: 200 });
  const aujourd = versDate(aujourdhuiISO());
  // Dernier contrôle de chaque type → prochaine échéance
  const derniers = new Map<string, (typeof controles)[number]>();
  for (const c of controles) if (!derniers.has(c.type)) derniers.set(c.type, c);
  const b = `/haccp/${ctx.espace}`;
  return (
    <>
      <h2>Contrôles périodiques</h2>
      <p className="sous">Huile de friture (seuil {p.tauxHuileMax} % de composés polaires), lutte contre les nuisibles, analyses microbiologiques, maintenance, formation du personnel… La liste des types est modifiable dans le paramétrage.</p>
      {sp.ok && <div className="ok">Contrôle enregistré.</div>}
      {sp.nc && <div className="erreur">Contrôle non conforme : une non-conformité a été ouverte.</div>}

      <h3>Échéances</h3>
      <div className="tableau"><table className="table-haccp">
        <thead><tr><th>Type</th><th>Dernier contrôle</th><th>Résultat</th><th>Prochain</th></tr></thead>
        <tbody>{p.typesControles.map((t) => {
          const c = derniers.get(t);
          const retard = c?.prochain && c.prochain < aujourd;
          return (
            <tr key={t} className={retard ? "nc" : ""}>
              <td>{t}</td><td>{c ? formatDate(c.date).toLowerCase() : <span className="muted">jamais</span>}</td>
              <td>{c ? (c.conforme ? <span className="badge vert">conforme</span> : <span className="badge rouge">non conforme</span>) : "—"}</td>
              <td>{c?.prochain ? (retard ? <span className="badge rouge">en retard ({formatDate(c.prochain).toLowerCase()})</span> : formatDate(c.prochain).toLowerCase()) : "—"}</td>
            </tr>
          );
        })}</tbody>
      </table></div>

      <h3>Enregistrer un contrôle</h3>
      <form action={enregistrerControle} className="carte form-compact">
        <input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="retour" value={`${b}/controles`} />
        <label className="champ">Type<select name="type">{p.typesControles.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="champ">Date<input type="date" name="date" defaultValue={aujourdhuiISO()} /></label>
        <label className="champ" style={{ flex: 1 }}>Objet / équipement<input name="libelle" placeholder="ex. friteuse 1, cuisine, eau du robinet" /></label>
        <label className="champ">Valeur mesurée<input name="valeur" inputMode="decimal" style={{ width: 90 }} /></label>
        <label className="champ" style={{ flex: 1 }}>Résultat / observations<input name="resultat" /></label>
        <label className="champ">Conforme<select name="conforme"><option value="oui">Oui</option><option value="non">Non</option></select></label>
        <label className="champ">Prestataire<input name="prestataire" /></label>
        <label className="champ">Prochain contrôle<input type="date" name="prochain" /></label>
        <button>Enregistrer</button>
      </form>

      <h3>Historique</h3>
      <div className="tableau"><table className="table-haccp">
        <thead><tr><th>Date</th><th>Type</th><th>Objet</th><th>Valeur</th><th>Résultat</th><th>Prestataire</th><th>Par</th></tr></thead>
        <tbody>{controles.map((c) => (
          <tr key={c.id} className={c.conforme ? "" : "nc"}><td>{formatDate(c.date).toLowerCase()}</td><td>{c.type}</td><td>{c.libelle}</td><td>{c.valeur ?? ""}</td><td>{c.resultat}{!c.conforme && <> <span className="badge rouge">NC</span></>}</td><td>{c.prestataire}</td><td>{c.auteur}</td></tr>
        ))}
        {controles.length === 0 && <tr><td colSpan={7} className="muted">Aucun contrôle enregistré.</td></tr>}</tbody>
      </table></div>
    </>
  );
}
