import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { creerConvive, majConvive } from "@/lib/actions";

export const dynamic = "force-dynamic";

export default async function Page() {
  await exigerRole("ADMIN", "CUISINE");
  const convives = await db.typeConvive.findMany({ orderBy: { ordre: "asc" }, include: { _count: { select: { grammages: true, etablissements: true } } } });
  return (
    <>
      <h2>Types de convives</h2>
      <p className="sous">Chaque type de convive a ses propres grammages dans les fiches recettes. Vous pouvez en ajouter à tout moment.</p>
      <form action={creerConvive} className="carte ligne">
        <label className="champ large">Nouveau type de convive<input name="nom" placeholder="ex. Maternelle, Adulte, Personne âgée" required /></label>
        <button>Ajouter</button>
      </form>
      <div className="tableau"><table>
        <thead><tr><th>Nom</th><th className="n">Ordre</th><th>Actif</th><th className="n">Grammages saisis</th><th className="n">Établissements</th><th></th></tr></thead>
        <tbody>
          {convives.map((c) => (
            <tr key={c.id}>
              <td colSpan={6} style={{ padding: 0 }}>
                <form action={majConvive} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr auto", alignItems: "center", gap: 8, padding: "6px 9px" }}>
                  <input type="hidden" name="id" value={c.id} />
                  <input name="nom" defaultValue={c.nom} />
                  <input name="ordre" type="number" defaultValue={c.ordre} className="petit" />
                  <input name="actif" type="checkbox" defaultChecked={c.actif} />
                  <span className="n">{c._count.grammages}</span>
                  <span className="n">{c._count.etablissements}</span>
                  <button className="second">Enregistrer</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}
