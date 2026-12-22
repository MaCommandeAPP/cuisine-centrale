import Link from "next/link";
import { exigerEspaceHaccp, parametresHaccp, TYPES_EQUIPEMENT } from "@/lib/haccp";
import { enregistrerReleve } from "@/lib/actions-haccp";
import { db } from "@/lib/db";
import { aujourdhuiISO, versDate, ajouterJours, versISO, formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";
const heure = (d: Date) => d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
const jourParis = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<{ ok?: string; nc?: string; erreur?: string }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const sp = await searchParams;
  await parametresHaccp(ctx.espace);
  const jour = aujourdhuiISO();
  const depuis = new Date(`${versISO(ajouterJours(versDate(jour), -6))}T00:00:00`);
  const equipements = await db.haccpEquipement.findMany({ where: { espace: ctx.espace, actif: true }, orderBy: { ordre: "asc" }, include: { releves: { where: { le: { gte: depuis } }, orderBy: { le: "desc" } } } });
  const jours = Array.from({ length: 7 }, (_, i) => versISO(ajouterJours(versDate(jour), -i)));
  const b = `/haccp/${ctx.espace}`;
  return (
    <>
      <h2>Températures des enceintes</h2>
      <p className="sous">Relevez chaque enceinte {equipements[0] ? "selon la fréquence prévue" : ""}. Une température hors limites crée automatiquement une non-conformité : notez l&apos;action corrective (produits déplacés, technicien appelé…).</p>
      {sp.ok && <div className="ok">Relevé enregistré.</div>}
      {sp.nc && <div className="erreur">Température hors limites : une non-conformité a été ouverte. <Link href={`${b}/non-conformites`}>La traiter</Link></div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <div className="equipements-haccp">
        {equipements.map((e) => {
          const duJour = e.releves.filter((r) => jourParis(r.le) === jour);
          return (
            <div key={e.id} className="carte">
              <strong>{e.nom}</strong> <span className="muted petit-texte">{TYPES_EQUIPEMENT[e.type]?.libelle} · {e.tMin ?? "—"} à {e.tMax ?? "—"} °C</span>
              <div className="releves">
                {duJour.length === 0 && <span className="badge orange">aucun relevé aujourd&apos;hui</span>}
                {duJour.map((r) => <span key={r.id} className={`badge ${r.conforme ? "vert" : "rouge"}`} title={r.action ?? ""}>{heure(r.le)} · {r.valeur} °C</span>)}
                <span className="muted petit-texte">{duJour.length}/{e.relevesParJour}</span>
              </div>
              <form action={enregistrerReleve} className="form-compact">
                <input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="equipementId" value={e.id} />
                <label className="champ">T° (°C)<input name="valeur" inputMode="decimal" required className="petit" /></label>
                <label className="champ" style={{ flex: 1 }}>Action si hors limites<input name="action" placeholder="facultatif" /></label>
                <button>Enregistrer</button>
              </form>
            </div>
          );
        })}
      </div>
      {equipements.length === 0 && <p className="muted">Aucun équipement. <Link href={`${b}/parametres#equipements`}>Ajouter les enceintes</Link></p>}

      <h3>Sept derniers jours</h3>
      <div className="tableau"><table className="table-haccp" data-tableau="defile">
        <thead><tr><th>Enceinte</th>{jours.map((j) => <th key={j}>{formatDate(versDate(j)).split(" ").slice(0, 2).join(" ")}</th>)}</tr></thead>
        <tbody>{equipements.map((e) => (
          <tr key={e.id}><td>{e.nom}</td>{jours.map((j) => {
            const rs = e.releves.filter((r) => jourParis(r.le) === j);
            return <td key={j}>{rs.length === 0 ? <span className="muted">—</span> : rs.map((r) => <span key={r.id} className={`badge ${r.conforme ? "vert" : "rouge"}`}>{r.valeur}</span>)}</td>;
          })}</tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
