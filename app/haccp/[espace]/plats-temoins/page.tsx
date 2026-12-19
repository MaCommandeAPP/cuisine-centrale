import { exigerEspaceHaccp, parametresHaccp, recettesDuJour } from "@/lib/haccp";
import { prelevePlatTemoin, detruirePlatTemoin } from "@/lib/actions-haccp";
import { db } from "@/lib/db";
import { aujourdhuiISO, versDate, formatDate, versISO } from "@/lib/dates";

export const dynamic = "force-dynamic";
const dh = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<{ date?: string; ok?: string }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const sp = await searchParams;
  const p = await parametresHaccp(ctx.espace);
  const jour = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : aujourdhuiISO();
  const [r, preleves, enConservation] = await Promise.all([
    recettesDuJour(ctx, jour),
    db.haccpPlatTemoin.findMany({ where: { espace: ctx.espace, date: versDate(jour) } }),
    db.haccpPlatTemoin.findMany({ where: { espace: ctx.espace, detruitLe: null }, orderBy: { conserverJusquau: "asc" } }),
  ]);
  const aujourd = versDate(aujourdhuiISO());
  const b = `/haccp/${ctx.espace}`;
  const caches = (repas: string, nom: string, id?: number) => (
    <><input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="date" value={jour} /><input type="hidden" name="repas" value={repas} />
      <input type="hidden" name="recetteNom" value={nom} />{id ? <input type="hidden" name="recetteId" value={id} /> : null}<input type="hidden" name="retour" value={`${b}/plats-temoins?date=${jour}`} /></>
  );
  return (
    <>
      <h2>Plats témoins</h2>
      <p className="sous">Un échantillon d&apos;au moins 80 g de chaque plat, conservé {p.joursPlatTemoin} jours entre 0 et +3 °C, étiqueté (date, repas, plat). {ctx.cuisine ? "Liste tirée de la production du jour (commandes à livrer)." : "Liste tirée des menus attribués au site."}</p>
      <form className="ligne no-print"><label className="champ">Date<input type="date" name="date" defaultValue={jour} /></label><button className="second">Afficher</button></form>
      {sp.ok && <div className="ok">Prélèvement enregistré.</div>}
      <div className="tableau"><table className="table-haccp">
        <thead><tr><th>Plat</th><th>Repas</th><th>Prélevé</th><th>À conserver jusqu&apos;au</th><th></th></tr></thead>
        <tbody>
          {r.liste.map((x) => {
            const pt = preleves.find((y) => y.recetteNom === x.nom && y.repas === x.repas);
            return (
              <tr key={`${x.recetteId}${x.repas}`}>
                <td>{x.nom}</td><td>{x.repas === "SOIR" ? "Soir" : "Midi"}</td>
                <td>{pt?.preleveLe ? <span className="badge vert">{dh(pt.preleveLe)} · {pt.prelevePar}</span> : <span className="badge orange">à prélever</span>}</td>
                <td>{pt ? formatDate(pt.conserverJusquau).toLowerCase() : "—"}</td>
                <td>{!pt?.preleveLe && <form action={prelevePlatTemoin}>{caches(x.repas, x.nom, x.recetteId)}<button className="petit-bouton">Prélevé</button></form>}</td>
              </tr>
            );
          })}
          {r.liste.length === 0 && <tr><td colSpan={5} className="muted">Aucun plat prévu ce jour. Vous pouvez saisir un plat ci-dessous.</td></tr>}
        </tbody>
      </table></div>
      <form action={prelevePlatTemoin} className="carte form-compact">
        <input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="date" value={jour} /><input type="hidden" name="retour" value={`${b}/plats-temoins?date=${jour}`} />
        <label className="champ" style={{ flex: 1 }}>Autre plat prélevé<input name="recetteNom" required /></label>
        <label className="champ">Repas<select name="repas"><option value="MIDI">Midi</option><option value="SOIR">Soir</option></select></label>
        <button className="second">Enregistrer</button>
      </form>

      <h3>En conservation</h3>
      <div className="tableau"><table className="table-haccp">
        <thead><tr><th>Plat</th><th>Du</th><th>Repas</th><th>Jusqu&apos;au</th><th></th></tr></thead>
        <tbody>{enConservation.map((x) => (
          <tr key={x.id} className={x.conserverJusquau < aujourd ? "nc" : ""}>
            <td>{x.recetteNom}</td><td>{formatDate(x.date).toLowerCase()}</td><td>{x.repas === "SOIR" ? "Soir" : "Midi"}</td>
            <td>{x.conserverJusquau < aujourd ? <span className="badge rouge">à détruire depuis le {versISO(x.conserverJusquau).split("-").reverse().join("/")}</span> : formatDate(x.conserverJusquau).toLowerCase()}</td>
            <td><form action={detruirePlatTemoin}><input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="id" value={x.id} /><button className="second petit-bouton">Détruit</button></form></td>
          </tr>
        ))}
        {enConservation.length === 0 && <tr><td colSpan={5} className="muted">Aucun plat témoin en conservation.</td></tr>}</tbody>
      </table></div>
    </>
  );
}
