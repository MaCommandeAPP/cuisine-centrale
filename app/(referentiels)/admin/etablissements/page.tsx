import { exigerRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { JOURS } from "@/lib/constantes";

export const dynamic = "force-dynamic";

export default async function Page() {
  await exigerRole("ADMIN", "CUISINE");
  const etabs = await db.etablissement.findMany({ orderBy: [{ tournee: { nom: "asc" } }, { ordreTournee: "asc" }, { nom: "asc" }], include: { tournee: true, services: true, convives: { include: { typeConvive: true } } } });
  return (
    <>
      <h2>Établissements</h2>
      <p className="sous">Jours, repas, heure limite, convives et nombre de choix se règlent établissement par établissement.</p>
      <p><Link className="bouton" href="/admin/etablissements/nouveau">Nouvel établissement</Link></p>
      <div className="tableau"><table>
        <thead><tr><th>Établissement</th><th>Type</th><th>Tournée</th><th>Services</th><th>Heure limite</th><th>Convives</th><th className="n">Coef.</th><th className="n">Choix max</th></tr></thead>
        <tbody>
          {etabs.map((e) => {
            const midi = e.services.filter((s) => s.repas === "MIDI").map((s) => JOURS[s.jour - 1].slice(0, 2));
            const soir = e.services.filter((s) => s.repas === "SOIR").map((s) => JOURS[s.jour - 1].slice(0, 2));
            return (
              <tr key={e.id} style={{ opacity: e.actif ? 1 : 0.5 }}>
                <td><Link href={`/admin/etablissements/${e.id}`}>{e.nom}</Link></td>
                <td>{e.type}</td><td>{e.tournee?.nom}</td>
                <td className="muted">Midi : {midi.join(" ") || "—"}<br />Soir : {soir.join(" ") || "—"}</td>
                <td>J-{e.joursAvance} à {e.heureLimite}</td>
                <td>{e.convives.map((c) => <span key={c.typeConviveId} className="badge bleu">{c.typeConvive.nom}</span>)}</td>
                <td className="n">{e.coefficient}</td><td className="n">{e.nbChoixMax}</td>
              </tr>
            );
          })}
        </tbody>
      </table></div>
    </>
  );
}
