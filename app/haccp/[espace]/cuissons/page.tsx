import Link from "next/link";
import { exigerEspaceHaccp, parametresHaccp, recettesDuJour, ETAPES_CUISSON } from "@/lib/haccp";
import { enregistrerCuisson } from "@/lib/actions-haccp";
import { db } from "@/lib/db";
import { aujourdhuiISO, versDate, formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<{ date?: string; ok?: string; nc?: string; erreur?: string }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const sp = await searchParams;
  const p = await parametresHaccp(ctx.espace);
  const jour = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : aujourdhuiISO();
  const [r, enregistrements, recettes] = await Promise.all([
    recettesDuJour(ctx, jour),
    db.haccpCuisson.findMany({ where: { espace: ctx.espace, date: versDate(jour) }, orderBy: { le: "desc" } }),
    db.recette.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
  ]);
  const duJour = [...new Map(r.liste.map((x) => [x.recetteId, x])).values()];
  const b = `/haccp/${ctx.espace}`;
  return (
    <>
      <h2>Cuissons, refroidissements et remises en température</h2>
      <p className="sous">{formatDate(versDate(jour))}. Seuils : cuisson ≥ {p.tCuissonMin} °C à cœur ; refroidissement de {p.tRefroidDebut} °C à {p.tRefroidFin} °C en moins de {p.dureeRefroidMax} min ; remise en température ≥ {p.tRemiseMin} °C en moins de {p.dureeRemiseMax} min ; maintien au chaud ≥ {p.tMaintienChaudMin} °C.</p>
      <form className="ligne no-print"><label className="champ">Date<input type="date" name="date" defaultValue={jour} /></label><button className="second">Afficher</button></form>
      {sp.ok && <div className="ok">Enregistré : conforme.</div>}
      {sp.nc && <div className="erreur">Non conforme : une non-conformité a été ouverte. <Link href={`${b}/non-conformites`}>La traiter</Link></div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}

      <form action={enregistrerCuisson} className="carte">
        <input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="date" value={jour} />
        <input type="hidden" name="retour" value={`${b}/cuissons?date=${jour}`} />
        <div className="form-compact">
          <label className="champ">Recette<select name="recetteId" required defaultValue="">
            <option value="">Choisir…</option>
            {duJour.length > 0 && <optgroup label={ctx.cuisine ? "Production du jour" : "Menu du jour"}>{duJour.map((x) => <option key={x.recetteId} value={x.recetteId}>{x.nom}</option>)}</optgroup>}
            <optgroup label="Toutes les fiches">{recettes.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</optgroup>
          </select></label>
          <label className="champ">Étape<select name="etape">{Object.entries(ETAPES_CUISSON).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="champ">Repas<select name="repas" defaultValue="MIDI"><option value="MIDI">Midi</option><option value="SOIR">Soir</option></select></label>
          <label className="champ">T° début<input name="tDebut" inputMode="decimal" className="petit" /></label>
          <label className="champ">Heure début<input name="heureDebut" type="time" /></label>
          <label className="champ">T° fin / à cœur<input name="tFin" inputMode="decimal" className="petit" required /></label>
          <label className="champ">Heure fin<input name="heureFin" type="time" /></label>
          <label className="champ" style={{ flex: 1 }}>Action corrective<input name="action" placeholder="si non conforme" /></label>
          <button>Enregistrer</button>
        </div>
      </form>

      <div className="tableau"><table className="table-haccp">
        <thead><tr><th>Recette</th><th>Étape</th><th>Repas</th><th>Début</th><th>Fin</th><th>Durée</th><th>Résultat</th><th>Action</th><th>Par</th></tr></thead>
        <tbody>
          {enregistrements.map((c) => (
            <tr key={c.id} className={c.conforme ? "" : "nc"}>
              <td>{c.recetteNom}</td><td>{ETAPES_CUISSON[c.etape]}</td><td>{c.repas === "SOIR" ? "Soir" : c.repas ? "Midi" : "—"}</td>
              <td>{c.tDebut !== null ? `${c.tDebut} °C` : ""} {c.heureDebut ?? ""}</td><td>{c.tFin !== null ? `${c.tFin} °C` : ""} {c.heureFin ?? ""}</td>
              <td>{c.duree !== null ? `${c.duree} min` : "—"}</td>
              <td>{c.conforme ? <span className="badge vert">conforme</span> : <span className="badge rouge">non conforme</span>}</td><td>{c.action ?? ""}</td><td className="muted">{c.auteur}</td>
            </tr>
          ))}
          {enregistrements.length === 0 && <tr><td colSpan={9} className="muted">Aucun enregistrement ce jour.</td></tr>}
        </tbody>
      </table></div>
      {duJour.length > 0 && (
        <p className="muted">Recettes du jour sans enregistrement : {duJour.filter((x) => !enregistrements.some((e) => e.recetteNom === x.nom)).map((x) => x.nom).join(", ") || "aucune"}.</p>
      )}
    </>
  );
}
