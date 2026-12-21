import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { idsClientsVisibles } from "@/lib/contexte";
import { db } from "@/lib/db";
import { lireLocal, cuisineAllot, clientsAControler, TYPES_NC } from "@/lib/allotissement";
import { validerControle } from "@/lib/actions-allotissement";
import { aujourdhuiISO, versDate, formatDate, FUSEAU } from "@/lib/dates";

export const dynamic = "force-dynamic";

const hm = (d: Date) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU }).format(d);

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string; ok?: string; erreur?: string }> }) {
  const u = await exigerDroit("allotissement");
  const sp = await searchParams;
  const dateISO = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : aujourdhuiISO();
  const date = versDate(dateISO);
  const l = await lireLocal(await cuisineAllot(u));
  const [ctrl, visibles, arrets, ncJour, controles] = await Promise.all([
    clientsAControler(l),
    idsClientsVisibles(u),
    db.arretLivraison.findMany({ where: { tourneeJour: { date, tournee: { cuisineId: l.cuisineId } } }, include: { tourneeJour: { include: { tournee: true } } } }),
    db.allotNonConformite.findMany({ where: { date, etablissement: { cuisineId: l.cuisineId } }, include: { etablissement: true, chauffeur: true, tourneeJour: { include: { tournee: true } } }, orderBy: { creeLe: "desc" } }),
    db.allotControle.findMany({ where: { date, etablissement: { cuisineId: l.cuisineId } }, orderBy: { creeLe: "desc" } }),
  ]);
  const voit = (id: number) => !visibles || visibles.has(id);
  const duJour = new Map(arrets.map((a) => [a.etablissementId, a.tourneeJour.tournee]));
  const ids = [...new Set([...ctrl.rouges, ...ctrl.coches])].filter((id) => voit(id) && (!arrets.length || duJour.has(id)));
  const [etabs, places, historique] = await Promise.all([
    db.etablissement.findMany({ where: { id: { in: ids } }, orderBy: { nom: "asc" } }),
    db.allotEmplacement.findMany({ where: { etablissementId: { in: ids } }, include: { etagere: true } }),
    db.allotNonConformite.findMany({ where: { etablissementId: { in: ids }, soldeeLe: null }, orderBy: { creeLe: "desc" } }),
  ]);
  const placeDe = new Map(places.map((p) => [p.etablissementId, p]));
  const dernier = new Map<number, (typeof controles)[number]>();
  for (const c of controles) if (!dernier.has(c.etablissementId)) dernier.set(c.etablissementId, c);
  const tri = [...etabs].sort((a, b) => Number(ctrl.rouges.has(b.id)) - Number(ctrl.rouges.has(a.id)) || (placeDe.get(a.id)?.numero ?? 0) - (placeDe.get(b.id)?.numero ?? 0));
  const faits = tri.filter((e) => dernier.get(e.id)?.conforme).length;

  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Contrôle de fin d&apos;allotissement</h2>
          <p className="sous">Clients en rouge ({l.seuilNc} non-conformités au chargement ou plus, signalées par les chauffeurs){l.controleClients ? " et clients cochés « à recontrôler »" : ""}{arrets.length ? ", livrés ce jour-là" : ""}. Un contrôle conforme solde les NC : le client repasse au vert.</p>
        </div>
        <form className="ligne no-print" style={{ margin: 0 }}><input type="date" name="date" defaultValue={dateISO} /><button className="second">Afficher</button></form>
      </div>
      {sp.ok && <div className="ok">Contrôle enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <h3>{formatDate(date)} · {faits} / {tri.length} contrôlé(s)</h3>

      {!tri.length && <div className="carte">Aucun client à contrôler{arrets.length ? " parmi les clients livrés ce jour-là" : ""}.</div>}
      {tri.map((e) => {
        const p = placeDe.get(e.id);
        const rouge = ctrl.rouges.has(e.id);
        const d = dernier.get(e.id);
        const nc = historique.filter((n) => n.etablissementId === e.id);
        return (
          <div key={e.id} id={`client-${e.id}`} className="carte" style={rouge && !d?.conforme ? { borderLeft: "5px solid var(--rouge)" } : d?.conforme ? { borderLeft: "5px solid var(--vert)" } : undefined}>
            <div className="entete-page">
              <div>
                <h3 style={{ margin: 0 }}>{p ? `n° ${p.numero} · ` : ""}{e.nom}</h3>
                <p className="muted" style={{ margin: "4px 0 0" }}>{p ? `Étagère E${p.etagere.numero} · niveau ${p.niveau} · ${p.caisses} caisse(s)` : "Sans place à l'allotissement"}{duJour.get(e.id) ? ` · ${duJour.get(e.id)!.nom}` : ""}</p>
              </div>
              <div>
                {rouge && <span className="badge rouge">{ctrl.nc.get(e.id)} NC au chargement</span>}
                {ctrl.coches.has(e.id) && <span className="badge orange">Client à recontrôler</span>}
                {d && <span className={`badge ${d.conforme ? "vert" : "rouge"}`}>{d.conforme ? "Conforme" : "Non conforme"} · {d.controlePar} à {hm(d.creeLe)}</span>}
              </div>
            </div>
            {nc.length > 0 && <ul className="muted">{nc.slice(0, 6).map((n) => <li key={n.id}>{formatDate(n.date)} : {TYPES_NC[n.type] ?? n.type}{n.commentaire ? ` (${n.commentaire})` : ""}{n.declarePar ? ` · ${n.declarePar}` : ""}</li>)}</ul>}
            <form action={validerControle} className="ligne no-print">
              <input type="hidden" name="etablissementId" value={e.id} />
              <input type="hidden" name="date" value={dateISO} />
              <label className="champ">Contrôlé par<input name="controlePar" defaultValue={u.nom} required /></label>
              <label className="champ large">Remarque<input name="commentaire" placeholder="Obligatoire si non conforme" /></label>
              <button name="resultat" value="conforme">✓ Conforme</button>
              <button name="resultat" value="non" className="danger">Non conforme</button>
            </form>
          </div>
        );
      })}

      <h3 style={{ marginTop: 28 }}>Non-conformités au chargement du jour</h3>
      <div className="tableau">
        <table>
          <thead><tr><th>Heure</th><th>Client</th><th>Tournée</th><th>Chauffeur</th><th>Non-conformité</th><th>État</th></tr></thead>
          <tbody>
            {ncJour.filter((n) => voit(n.etablissementId)).map((n) => (
              <tr key={n.id}>
                <td>{hm(n.creeLe)}</td>
                <td>{n.etablissement.nom}</td>
                <td>{n.tourneeJour?.tournee.nom ?? ""}</td>
                <td>{n.chauffeur?.nom ?? n.declarePar ?? ""}</td>
                <td>{TYPES_NC[n.type] ?? n.type}{n.commentaire ? ` : ${n.commentaire}` : ""}</td>
                <td>{n.soldeeLe ? <span className="badge vert">Soldée</span> : <span className="badge orange">Ouverte</span>}</td>
              </tr>
            ))}
            {!ncJour.some((n) => voit(n.etablissementId)) && <tr><td colSpan={6} className="muted">Aucune non-conformité signalée ce jour-là.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
