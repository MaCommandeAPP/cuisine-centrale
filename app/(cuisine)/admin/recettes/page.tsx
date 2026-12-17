import { exigerRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { creerRecette } from "@/lib/actions";
import { COMPOSANTES } from "@/lib/constantes";
import { analyseRecette } from "@/lib/production";

export const dynamic = "force-dynamic";

export default async function Page() {
  await exigerRole("ADMIN");
  const convives = await db.typeConvive.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } });
  const recettes = await db.recette.findMany({
    orderBy: [{ composante: "asc" }, { nom: "asc" }],
    include: { ingredients: { include: { produit: true, grammages: true } } },
  });
  const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  return (
    <>
      <h2>Fiches recettes</h2>
      <p className="sous">Chaque fiche porte un grammage par ingrédient et par type de convive. Le coût de revient et les allergènes sont calculés automatiquement.</p>
      <form action={creerRecette} className="carte ligne">
        <label className="champ large">Nom de la recette<input name="nom" required /></label>
        <label className="champ">Composante<select name="composante">{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <button>Créer la fiche</button>
      </form>
      <div className="tableau"><table>
        <thead><tr><th>Recette</th><th>Composante</th><th>Allergènes</th><th>Régimes</th>{convives.map((c) => <th key={c.id} className="n">Coût {c.nom}</th>)}</tr></thead>
        <tbody>
          {recettes.map((r) => {
            const a = analyseRecette(r, convives);
            return (
              <tr key={r.id} style={{ opacity: r.actif ? 1 : 0.5 }}>
                <td><Link href={`/admin/recettes/${r.id}`}>{r.nom}</Link> <span className="muted">v{r.version}</span></td>
                <td>{r.composante}</td>
                <td>{a.allergenes.map((x) => <span key={x} className="badge rouge">{x}</span>)}</td>
                <td>{r.regimes.map((x) => <span key={x} className="badge vert">{x}</span>)}</td>
                {convives.map((c) => <td key={c.id} className="n">{a.couts[c.id] == null ? <span className="badge orange">incomplet</span> : eur.format(a.couts[c.id]!)}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table></div>
    </>
  );
}
