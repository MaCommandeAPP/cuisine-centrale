import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { enregistrerProduit } from "@/lib/actions";
import { ALLERGENES, LABELS, UNITES } from "@/lib/constantes";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await exigerRole("ADMIN", "CUISINE");
  const { id } = await params;
  const p = id === "nouveau" ? null : await db.produit.findUnique({ where: { id: Number(id) } });
  const fournisseurs = await db.fournisseur.findMany({ orderBy: { nom: "asc" } });
  return (
    <>
      <h2>{p ? p.nom : "Nouveau produit"}</h2>
      <p className="sous">Le grammage des recettes s'exprime dans l'unité de base (g, ml ou pièce).</p>
      <form action={enregistrerProduit} className="carte">
        <input type="hidden" name="id" value={p?.id ?? 0} />
        <div className="ligne">
          <label className="champ large">Désignation<input name="nom" defaultValue={p?.nom} required /></label>
          <label className="champ">Famille<input name="famille" defaultValue={p?.famille ?? ""} placeholder="Viandes, Légumes…" /></label>
          <label className="champ">Fournisseur
            <select name="fournisseurId" defaultValue={p?.fournisseurId ?? ""}>
              <option value="">—</option>
              {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </select>
          </label>
          <label className="champ">Origine<input name="origine" defaultValue={p?.origine ?? ""} placeholder="France" /></label>
        </div>
        <div className="ligne">
          <label className="champ">Unité de base<select name="uniteBase" defaultValue={p?.uniteBase ?? "g"}>{UNITES.map((u) => <option key={u}>{u}</option>)}</select></label>
          <label className="champ">Conditionnement<input name="conditionnement" defaultValue={p?.conditionnement ?? ""} placeholder="Carton 5 kg" /></label>
          <label className="champ">Quantité par conditionnement (unité de base)<input name="qteParCond" type="number" step="any" defaultValue={p?.qteParCond ?? 1000} /></label>
          <label className="champ">Prix HT du conditionnement (€)<input name="prixCond" type="number" step="0.01" defaultValue={p?.prixCond ?? 0} /></label>
          <label className="champ">Stock (unité de base)<input name="stock" type="number" step="any" defaultValue={p?.stock ?? 0} /></label>
        </div>
        <h3>Allergènes</h3>
        <div className="coches">{ALLERGENES.map((a) => <label key={a}><input type="checkbox" name="allergenes" value={a} defaultChecked={p?.allergenes.includes(a)} /> {a}</label>)}</div>
        <h3>Labels et signes de qualité</h3>
        <div className="coches">{LABELS.map((a) => <label key={a}><input type="checkbox" name="labels" value={a} defaultChecked={p?.labels.includes(a)} /> {a}</label>)}</div>
        {p && <p><label><input type="checkbox" name="actif" defaultChecked={p.actif} /> Produit actif</label></p>}
        <p><button>Enregistrer</button></p>
      </form>
    </>
  );
}
