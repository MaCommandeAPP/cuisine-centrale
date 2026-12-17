import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { enregistrerEtablissement } from "@/lib/actions";
import { JOURS, TYPES_ETABLISSEMENT } from "@/lib/constantes";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await exigerRole("ADMIN");
  const { id } = await params;
  const e = id === "nouveau" ? null : await db.etablissement.findUnique({ where: { id: Number(id) }, include: { services: true, convives: true } });
  const convives = await db.typeConvive.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } });
  const a = (jour: number, repas: string) => e ? e.services.some((s) => s.jour === jour && s.repas === repas) : jour <= 5 && repas === "MIDI";
  return (
    <>
      <h2>{e ? e.nom : "Nouvel établissement"}</h2>
      <form action={enregistrerEtablissement} className="carte">
        <input type="hidden" name="id" value={e?.id ?? 0} />
        <div className="ligne">
          <label className="champ large">Nom<input name="nom" defaultValue={e?.nom} required /></label>
          <label className="champ">Type<select name="type" defaultValue={e?.type}>{TYPES_ETABLISSEMENT.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="champ">Tournée<input name="tournee" defaultValue={e?.tournee ?? ""} placeholder="Tournée 1" /></label>
        </div>
        <div className="ligne">
          <label className="champ large">Adresse<input name="adresse" defaultValue={e?.adresse ?? ""} /></label>
          <label className="champ">Contact<input name="contact" defaultValue={e?.contact ?? ""} /></label>
          <label className="champ">E-mail<input name="email" type="email" defaultValue={e?.email ?? ""} /></label>
        </div>

        <h3>Jours et repas servis</h3>
        <table style={{ width: "auto" }}>
          <thead><tr><th></th>{JOURS.map((j) => <th key={j}>{j}</th>)}</tr></thead>
          <tbody>
            {["MIDI", "SOIR"].map((r) => (
              <tr key={r}><th>{r === "MIDI" ? "Midi" : "Soir"}</th>
                {JOURS.map((j, i) => <td key={j} style={{ textAlign: "center" }}><input type="checkbox" name="services" value={`${i + 1}_${r}`} defaultChecked={a(i + 1, r)} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>

        <h3>Règles de commande</h3>
        <div className="ligne">
          <label className="champ">Commande verrouillée à J-<input name="joursAvance" type="number" min="0" defaultValue={e?.joursAvance ?? 2} className="petit" /></label>
          <label className="champ">à (heure)<input name="heureLimite" type="time" defaultValue={e?.heureLimite ?? "10:00"} /></label>
          <label className="champ">Plats au choix max par composante<input name="nbChoixMax" type="number" min="1" defaultValue={e?.nbChoixMax ?? 2} className="petit" /></label>
          <label className="champ">Coefficient de portion<input name="coefficient" type="number" step="0.05" defaultValue={e?.coefficient ?? 1} className="petit" /></label>
        </div>

        <h3>Types de convives servis</h3>
        <div className="coches">{convives.map((c) => <label key={c.id}><input type="checkbox" name="convives" value={c.id} defaultChecked={e?.convives.some((x) => x.typeConviveId === c.id)} /> {c.nom}</label>)}</div>
        {e && <p><label><input type="checkbox" name="actif" defaultChecked={e.actif} /> Établissement actif</label></p>}
        <p><button>Enregistrer</button></p>
      </form>
    </>
  );
}
