import { stocksDe, espaceCuisine } from "@/lib/stock";
import { cuisineCourante } from "@/lib/contexte";
import { exigerDroit } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await exigerDroit("referentiels");
  const { q } = await searchParams;
  // Stock affiché : celui de la cuisine centrale de travail
  const stocks = await stocksDe(espaceCuisine(await cuisineCourante(u)));
  const produits = await db.produit.findMany({
    where: q ? { OR: [{ nom: { contains: q, mode: "insensitive" } }, { famille: { contains: q, mode: "insensitive" } }] } : {},
    orderBy: [{ famille: "asc" }, { nom: "asc" }], include: { fournisseur: true },
  });
  const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  return (
    <>
      <h2>Catalogue produits</h2>
      <p className="sous">Matières premières utilisées dans les fiches recettes. Les allergènes des recettes sont déduits de ce catalogue.</p>
      <div className="ligne">
        <form className="ligne" style={{ margin: 0 }}><input name="q" defaultValue={q} placeholder="Rechercher un produit ou une famille" /><button className="second">Rechercher</button></form>
        <Link className="bouton" href="/admin/produits/nouveau">Nouveau produit</Link>
      </div>
      <div className="tableau"><table>
        <thead><tr><th>Produit</th><th>Famille</th><th>Fournisseur</th><th>Conditionnement</th><th className="n">Prix / cond.</th><th className="n">Prix / kg ou L</th><th className="n">Stock</th><th>Allergènes</th><th>Labels</th></tr></thead>
        <tbody>
          {produits.map((p) => (
            <tr key={p.id} style={{ opacity: p.actif ? 1 : 0.5 }}>
              <td><Link href={`/admin/produits/${p.id}`}>{p.nom}</Link></td>
              <td>{p.famille}</td>
              <td>{p.fournisseur?.nom}</td>
              <td>{p.conditionnement} <span className="muted">({p.qteParCond} {p.uniteBase})</span></td>
              <td className="n">{eur.format(p.prixCond)}</td>
              <td className="n">{p.uniteBase === "pièce" ? eur.format(p.prixCond / p.qteParCond) + " /pc" : eur.format((p.prixCond / p.qteParCond) * 1000)}</td>
              <td className="n">{(stocks.get(p.id) ?? 0).toLocaleString("fr-FR")} {p.uniteBase}</td>
              <td>{p.allergenes.map((a) => <span key={a} className="badge rouge">{a}</span>)}</td>
              <td>{p.labels.map((a) => <span key={a} className="badge vert">{a}</span>)}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}
