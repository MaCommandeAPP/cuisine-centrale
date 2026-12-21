import { exigerDroit } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { JOURS } from "@/lib/constantes";
import { codesClients, filtreClients } from "@/lib/contexte";
import { rattacherClients } from "@/lib/actions";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ rattaches?: string }> }) {
  const sp = await searchParams;
  const u = await exigerDroit("clients");
  const codes = await codesClients(u);
  const etabs = await db.etablissement.findMany({ where: await filtreClients(u), orderBy: [{ tournee: { nom: "asc" } }, { ordreTournee: "asc" }, { nom: "asc" }], include: { tournee: true, site: true, cuisine: { select: { code: true, nom: true } }, services: true, convives: { include: { typeConvive: true } } } });
  // Administrateur : rattachement en masse à un code de gestion
  const admin = codes === null;
  const tousCodes = admin ? await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } }) : [];
  const sansCode = etabs.filter((e) => !e.siteId).length;
  return (
    <>
      <h2>Établissements</h2>
      <p className="sous">Jours, repas, heure limite, convives et nombre de choix se règlent établissement par établissement.</p>
      {codes !== null && (codes.length === 0
        ? <div className="alerte">Aucun code de gestion ne vous est attribué : vous ne voyez aucun client. Demandez à l&apos;administrateur de vous attribuer un code.</div>
        : <p className="muted">Clients rattachés à : {codes.map((c) => <span key={c.id} className="badge bleu">{c.code} · {c.nom}</span>)}</p>)}
      {sp.rattaches && <div className="ok">{sp.rattaches} client(s) rattaché(s).</div>}
      {admin && sansCode > 0 && <div className="alerte">{sansCode} client(s) sans code de gestion : seul l&apos;administrateur les voit. Cochez-les puis rattachez-les à un code ci-dessous, ou rattachez-les tous d&apos;un coup.</div>}
      {(codes === null || codes.length > 0) && <p><Link className="bouton" href="/admin/etablissements/nouveau">Nouvel établissement</Link></p>}
      <form id="rattacher" action={rattacherClients} />
      {admin && (
        <div className="ligne carte" style={{ alignItems: "end" }}>
          <label className="champ">Rattacher au code de gestion<select name="siteId" form="rattacher" required>{tousCodes.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.nom}</option>)}</select></label>
          <button form="rattacher" name="mode" value="coches">Rattacher les clients cochés</button>
          {sansCode > 0 && <button form="rattacher" name="mode" value="sansCode" className="second">Rattacher tous les clients sans code ({sansCode})</button>}
        </div>
      )}
      <div className="tableau"><table>
        <thead><tr>{admin && <th></th>}<th>Établissement</th><th>Code de gestion</th><th>Type</th><th>Tournée</th><th>Services</th><th>Heure limite</th><th>Convives</th><th className="n">Coef.</th><th className="n">Choix max</th></tr></thead>
        <tbody>
          {etabs.map((e) => {
            const midi = e.services.filter((s) => s.repas === "MIDI").map((s) => JOURS[s.jour - 1].slice(0, 2));
            const soir = e.services.filter((s) => s.repas === "SOIR").map((s) => JOURS[s.jour - 1].slice(0, 2));
            return (
              <tr key={e.id} style={{ opacity: e.actif ? 1 : 0.5 }}>
                {admin && <td><input type="checkbox" name="ids" value={e.id} form="rattacher" aria-label={`Sélectionner ${e.nom}`} /></td>}
                <td><Link href={`/admin/etablissements/${e.id}`}>{e.nom}</Link></td>
                <td>{e.site ? e.site.code : <span className="badge">Sans code</span>}{e.cuisine && e.cuisine.code !== e.site?.code && <div className="muted" title="Cuisine qui livre">livré par {e.cuisine.code}</div>}</td><td>{e.type}</td><td>{e.tournee?.nom}</td>
                <td className="muted">Midi : {midi.join(" ") || "—"}<br />Soir : {soir.join(" ") || "—"}</td>
                <td>J-{e.joursAvance} à {e.heureLimite}</td>
                <td>{e.convives.map((c) => <span key={c.typeConviveId} className="badge bleu">{c.typeConvive.nom}</span>)}</td>
                <td className="n">{e.coefficient}</td><td className="n">{e.nbChoixMax}</td>
              </tr>
            );
          })}
          {etabs.length === 0 && <tr><td colSpan={10} className="muted">Aucun client.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
