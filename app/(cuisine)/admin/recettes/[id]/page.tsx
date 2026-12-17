import { exigerRole } from "@/lib/auth";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { majRecette, ajouterIngredient, retirerIngredient, enregistrerGrammages } from "@/lib/actions";
import { COMPOSANTES, REGIMES, TEXTURES } from "@/lib/constantes";
import { analyseRecette } from "@/lib/production";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await exigerRole("ADMIN");
  const { id } = await params;
  const r = await db.recette.findUnique({
    where: { id: Number(id) },
    include: { ingredients: { include: { produit: true, grammages: true }, orderBy: { id: "asc" } } },
  });
  if (!r) notFound();
  const convives = await db.typeConvive.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } });
  const produits = await db.produit.findMany({ where: { actif: true, id: { notIn: r.ingredients.map((i) => i.produitId) } }, orderBy: { nom: "asc" } });
  const a = analyseRecette(r, convives);
  const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 3 });
  const manquants = r.ingredients.reduce((n, i) => n + convives.filter((c) => !i.grammages.some((g) => g.typeConviveId === c.id)).length, 0);

  return (
    <>
      <h2>{r.nom}</h2>
      <p className="sous">{r.composante} · version {r.version} · DLC J+{r.dlcJours} (liaison froide)</p>

      <div className="carte">
        <strong>Allergènes : </strong>{a.allergenes.length ? a.allergenes.map((x) => <span key={x} className="badge rouge">{x}</span>) : <span className="muted">aucun déclaré</span>}
      </div>

      <h3>Ingrédients et grammages bruts par portion</h3>
      {manquants > 0 && <div className="alerte">{manquants} grammage(s) manquant(s) : la production de cette recette sera incomplète pour les convives concernés.</div>}
      <form action={enregistrerGrammages} className="carte" style={{ overflowX: "auto" }}>
        <input type="hidden" name="recetteId" value={r.id} />
        <table>
          <thead><tr><th>Ingrédient</th><th>Unité</th>{convives.map((c) => <th key={c.id} className="n">{c.nom}</th>)}</tr></thead>
          <tbody>
            {r.ingredients.map((i) => (
              <tr key={i.id}>
                <td>{i.produit.nom}</td>
                <td>{i.produit.uniteBase}</td>
                {convives.map((c) => (
                  <td key={c.id} className="n">
                    <input name={`g_${i.id}_${c.id}`} type="number" step="any" min="0" className="petit" defaultValue={i.grammages.find((g) => g.typeConviveId === c.id)?.quantite ?? ""} />
                  </td>
                ))}
              </tr>
            ))}
            <tr><th colSpan={2}>Coût matière par portion{r.tauxPerte ? ` (perte ${r.tauxPerte} % incluse)` : ""}</th>{convives.map((c) => <th key={c.id} className="n">{a.couts[c.id] == null ? "—" : eur.format(a.couts[c.id]!)}</th>)}</tr>
          </tbody>
        </table>
        {r.ingredients.length > 0 && <p><button>Enregistrer les grammages</button></p>}
      </form>
      <div className="ligne">
        <form action={ajouterIngredient} className="ligne" style={{ margin: 0 }}>
          <input type="hidden" name="recetteId" value={r.id} />
          <select name="produitId"><option value="">Ajouter un produit du catalogue…</option>{produits.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select>
          <button className="second">Ajouter</button>
        </form>
        {r.ingredients.map((i) => (
          <form key={i.id} action={retirerIngredient} style={{ margin: 0 }}>
            <input type="hidden" name="recetteId" value={r.id} /><input type="hidden" name="ingredientId" value={i.id} />
            <button className="danger">Retirer {i.produit.nom}</button>
          </form>
        ))}
      </div>

      <h3>Informations de la fiche</h3>
      <form action={majRecette} className="carte">
        <input type="hidden" name="id" value={r.id} />
        <div className="ligne">
          <label className="champ large">Nom<input name="nom" defaultValue={r.nom} required /></label>
          <label className="champ">Composante<select name="composante" defaultValue={r.composante}>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="champ">Taux de perte (%)<input name="tauxPerte" type="number" step="any" defaultValue={r.tauxPerte} className="petit" /></label>
          <label className="champ">DLC (jours)<input name="dlcJours" type="number" defaultValue={r.dlcJours} className="petit" /></label>
        </div>
        <div className="ligne"><span className="champ">Régimes compatibles</span><div className="coches">{REGIMES.map((x) => <label key={x}><input type="checkbox" name="regimes" value={x} defaultChecked={r.regimes.includes(x)} /> {x}</label>)}</div></div>
        <div className="ligne"><span className="champ">Textures proposées</span><div className="coches">{TEXTURES.map((x) => <label key={x}><input type="checkbox" name="textures" value={x} defaultChecked={r.textures.includes(x)} /> {x}</label>)}</div></div>
        <label className="champ">Étapes de fabrication<textarea name="etapes" defaultValue={r.etapes ?? ""} /></label>
        <label className="champ">Cuisson, refroidissement, températures<textarea name="cuisson" defaultValue={r.cuisson ?? ""} /></label>
        <p><label><input type="checkbox" name="actif" defaultChecked={r.actif} /> Recette active</label></p>
        <button>Enregistrer la fiche</button>
      </form>
    </>
  );
}
