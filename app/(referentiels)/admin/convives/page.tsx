import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { creerConvive, majConvive } from "@/lib/actions";

export const dynamic = "force-dynamic";

const GRILLE = "minmax(200px, 2fr) 100px 70px 140px 140px 130px";

export default async function Page() {
  await exigerDroit("referentiels");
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
        {/* En-tête sur la même grille que les lignes, pour que les titres tombent au-dessus de leurs colonnes */}
        <thead><tr><th colSpan={6} style={{ padding: 0 }}>
          <div style={{ display: "grid", gridTemplateColumns: GRILLE, alignItems: "center", gap: 8, padding: "8px 9px" }}>
            <span>Nom</span><span>Ordre</span><span style={{ textAlign: "center" }}>Actif</span><span style={{ textAlign: "right" }}>Grammages saisis</span><span style={{ textAlign: "right" }}>Établissements</span><span />
          </div>
        </th></tr></thead>
        <tbody>
          {convives.map((c) => (
            <tr key={c.id}>
              <td colSpan={6} style={{ padding: 0 }}>
                <form action={majConvive} style={{ display: "grid", gridTemplateColumns: GRILLE, alignItems: "center", gap: 8, padding: "6px 9px" }}>
                  <input type="hidden" name="id" value={c.id} />
                  <input name="nom" defaultValue={c.nom} />
                  <input name="ordre" type="number" defaultValue={c.ordre} style={{ width: 80 }} />
                  <input name="actif" type="checkbox" defaultChecked={c.actif} style={{ justifySelf: "center" }} />
                  <span style={{ textAlign: "right" }}>{c._count.grammages}</span>
                  <span style={{ textAlign: "right" }}>{c._count.etablissements}</span>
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
