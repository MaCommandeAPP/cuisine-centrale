import { db } from "@/lib/db";
import { exigerSiteGestion, referentielsGestion, moisValide, paieDuMois, tauxPatronal, euros, pct, libelleMois, CONTRATS } from "@/lib/gestion";
import { enregistrerSalarie, supprimerSalarie, ajouterVariablePaie, supprimerVariablePaie } from "@/lib/actions-gestion";
import { versISO } from "@/lib/dates";
import SelecteurMois from "@/components/gestion/SelecteurMois";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; ok?: string; erreur?: string; modifier?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "personnel");
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const [{ profils }, salaries, variables] = await Promise.all([
    referentielsGestion(),
    db.salarie.findMany({ where: { siteId: site.id }, include: { profil: { include: { lignes: true } } }, orderBy: [{ sortieLe: "desc" }, { nom: "asc" }] }),
    db.variablePaie.findMany({ where: { siteId: site.id, mois }, include: { salarie: true }, orderBy: { id: "asc" } }),
  ]);
  const paie = paieDuMois(salaries, variables, mois);
  const enModif = salaries.find((s) => s.id === Number(sp.modifier));
  const b = `/gestion/${site.id}/personnel`;
  const form = (s?: (typeof salaries)[number]) => (
    <form action={enregistrerSalarie} className="carte">
      <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="id" value={s?.id ?? ""} />
      <h3 style={{ marginTop: 0 }}>{s ? `Modifier · ${s.nom}` : "Ajouter un salarié"}</h3>
      <div className="ligne">
        <label className="champ">Nom<input name="nom" defaultValue={s?.nom} required /></label>
        <label className="champ">Poste<input name="poste" defaultValue={s?.poste ?? ""} placeholder="Cuisinier, agent de restauration…" /></label>
        <label className="champ">Contrat<select name="contrat" defaultValue={s?.contrat ?? "CDI"}>{CONTRATS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="champ">Profil de charges<select name="profilId" defaultValue={s?.profilId ?? profils[0]?.id}>{profils.map((p) => <option key={p.id} value={p.id}>{p.nom} ({pct(tauxPatronal(p))})</option>)}</select></label>
      </div>
      <div className="ligne">
        <label className="champ">Temps de travail (ETP)<input name="etp" inputMode="decimal" defaultValue={String(s?.etp ?? 1).replace(".", ",")} className="petit" /></label>
        <label className="champ">Salaire brut mensuel (€)<input name="salaireBrut" inputMode="decimal" defaultValue={s ? String(s.salaireBrut).replace(".", ",") : ""} required className="moyen" /></label>
        <label className="champ">Entrée<input type="date" name="entreeLe" defaultValue={s ? versISO(s.entreeLe) : ""} required /></label>
        <label className="champ">Sortie<input type="date" name="sortieLe" defaultValue={s?.sortieLe ? versISO(s.sortieLe) : ""} /></label>
        <button>{s ? "Enregistrer" : "Ajouter"}</button>
      </div>
      <p className="muted">Le salaire brut est le salaire mensuel réellement versé (déjà proratisé si temps partiel). L'ETP sert aux ratios de productivité. Entrées et sorties en cours de mois sont proratisées.</p>
    </form>
  );
  return (
    <>
      <h2>Personnel et masse salariale</h2>
      <p className="sous">Les charges patronales sont calculées avec le profil de charges de chaque salarié (paramétré par l'administrateur).</p>
      <SelecteurMois mois={mois} base={b} />
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <div className="gs-kpis">
        <div className="gs-kpi"><span className="gs-kpi-titre">Salaires bruts</span><strong>{euros(paie.brut)}</strong><span className="gs-kpi-detail">{libelleMois(mois)}</span></div>
        <div className="gs-kpi"><span className="gs-kpi-titre">Charges patronales</span><strong>{euros(paie.charges)}</strong><span className="gs-kpi-detail">{pct(paie.brut ? (paie.charges / paie.brut) * 100 : null)} du brut</span></div>
        <div className="gs-kpi"><span className="gs-kpi-titre">Masse salariale chargée</span><strong>{euros(paie.cout)}</strong>{paie.interim !== 0 && <span className="gs-kpi-detail">dont intérim {euros(paie.interim)}</span>}</div>
        <div className="gs-kpi"><span className="gs-kpi-titre">Effectif</span><strong>{paie.lignes.length} salarié(s)</strong><span className="gs-kpi-detail">{paie.etp.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} ETP</span></div>
      </div>
      <div className="tableau"><table className="table-gestion">
        <thead><tr><th>Salarié</th><th>Poste</th><th>Contrat</th><th>Profil</th><th className="n">ETP</th><th className="n">Brut du mois</th><th className="n">Charges</th><th className="n">Coût total</th><th></th></tr></thead>
        <tbody>
          {salaries.map((s) => {
            const l = paie.lignes.find((x) => x.id === s.id);
            return (
              <tr key={s.id} className={l ? "" : "inactif"}>
                <td><strong>{s.nom}</strong>{s.sortieLe && <span className="muted"> · sorti le {versISO(s.sortieLe).split("-").reverse().join("/")}</span>}</td>
                <td>{s.poste}</td><td>{s.contrat}</td><td>{s.profil.nom}</td><td className="n">{s.etp.toLocaleString("fr-FR")}</td>
                <td className="n">{l ? euros(l.brut, 2) : "—"}{l && l.presence < 1 && <span className="muted"> ({Math.round(l.presence * 100)} %)</span>}</td>
                <td className="n">{l ? euros(l.charges, 2) : "—"}</td><td className="n"><strong>{l ? euros(l.cout, 2) : "—"}</strong></td>
                <td><div className="ligne" style={{ margin: 0, flexWrap: "nowrap" }}><a href={`${b}?mois=${mois}&modifier=${s.id}`}>Modifier</a>
                  <form action={supprimerSalarie}><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="id" value={s.id} /><button className="lien-bouton danger">Supprimer</button></form></div></td>
              </tr>
            );
          })}
          {!salaries.length && <tr><td colSpan={9} className="muted">Aucun salarié enregistré.</td></tr>}
        </tbody>
      </table></div>
      {form(enModif)}

      <h3 id="variables">Éléments variables · {libelleMois(mois)}</h3>
      <form action={ajouterVariablePaie} className="carte ligne">
        <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} />
        <label className="champ">Salarié<select name="salarieId"><option value="">Non rattaché (remplaçant…)</option><option value="INTERIM">Intérim : facture d&apos;agence, sans charges</option>{salaries.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}</select></label>
        <label className="champ large">Libellé<input name="libelle" required placeholder="Heures supplémentaires, prime, remplacement…" /></label>
        <label className="champ">Montant brut, ou HT pour l&apos;intérim (€)<input name="montantBrut" inputMode="decimal" required className="moyen" /></label>
        <button className="second">Ajouter</button>
      </form>
      {variables.length > 0 && (
        <div className="tableau"><table className="table-gestion">
          <thead><tr><th>Salarié</th><th>Libellé</th><th className="n">Montant</th><th></th></tr></thead>
          <tbody>{variables.map((v) => (
            <tr key={v.id}><td>{v.interim ? "Intérim" : v.salarie?.nom ?? "Non rattaché"}</td><td>{v.libelle}</td><td className="n">{euros(v.montantBrut, 2)}</td>
              <td><form action={supprimerVariablePaie}><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="id" value={v.id} /><button className="lien-bouton danger">Supprimer</button></form></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
