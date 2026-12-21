import { stocksDe } from "@/lib/stock";
import Link from "next/link";
import { db } from "@/lib/db";
import { contexteCommandes, euros } from "@/lib/commandes-fournisseurs";
import { formatDate } from "@/lib/dates";
import FiltreTableau from "@/components/FiltreTableau";

export const dynamic = "force-dynamic";
const sansAccent = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

// Mercuriale : prix du catalogue, évolution (catalogue et réceptions) et dernier achat de chaque produit
export default async function Page() {
  const { espace } = await contexteCommandes();
  const stocks = await stocksDe(espace);
  const produits = await db.produit.findMany({
    where: { actif: true }, orderBy: [{ fournisseur: { nom: "asc" } }, { nom: "asc" }],
    include: { fournisseur: true, historiquePrix: { orderBy: { le: "desc" }, take: 2 }, lignesCommande: { where: { commande: { statut: { in: ["RECUE", "PARTIELLE"] } } }, orderBy: { id: "desc" }, take: 1, include: { commande: true } } },
  });
  const fournisseurs = [...new Map(produits.filter((p) => p.fournisseur).map((p) => [p.fournisseur!.id, p.fournisseur!])).values()];
  return (
    <>
      <div className="entete-page">
        <div><h2>Mercuriale</h2><p className="sous">Prix du catalogue produits (fiches et référentiels), mis à jour à la réception des commandes. Les variations aident à repérer les hausses avant de commander.</p></div>
        <div className="ligne" style={{ margin: 0 }}>
          <Link className="bouton" href="/commandes-fournisseurs/mercuriale/import">Importer un fichier Excel / CSV</Link>
          <a className="bouton second" href="/commandes-fournisseurs/mercuriale/export">Exporter</a>
          <Link className="bouton second" href="/admin/produits">Catalogue produits</Link>
        </div>
      </div>
      <FiltreTableau cible="mercuriale" filtres={fournisseurs.map((f) => ({ valeur: `f${f.id}`, libelle: f.nom }))} placeholder="Rechercher un produit…" />
      <div className="carte" style={{ padding: 0 }}>
        <table id="mercuriale">
          <thead><tr><th>Produit</th><th>Fournisseur</th><th>Conditionnement</th><th style={{ textAlign: "right" }}>Prix HT</th><th style={{ textAlign: "right" }}>Variation</th><th>Dernier achat</th><th style={{ textAlign: "right" }}>Stock</th></tr></thead>
          <tbody>
            {produits.map((p) => {
              const [actuel, avant] = p.historiquePrix;
              const v = actuel && avant && avant.prixCond > 0 ? ((actuel.prixCond - avant.prixCond) / avant.prixCond) * 100 : null;
              const dernier = p.lignesCommande[0];
              return (
                <tr key={p.id} data-texte={sansAccent(`${p.nom} ${p.famille ?? ""} ${p.reference ?? ""} ${p.fournisseur?.nom ?? ""}`)} data-filtre={p.fournisseurId ? `f${p.fournisseurId}` : ""}>
                  <td><Link href={`/admin/produits/${p.id}`}>{p.nom}</Link>{p.reference && <span className="muted"> · {p.reference}</span>}</td>
                  <td>{p.fournisseur?.nom ?? "—"}</td>
                  <td>{p.conditionnement ?? `${p.qteParCond} ${p.uniteBase}`}</td>
                  <td style={{ textAlign: "right" }}>{euros(p.prixCond)}</td>
                  <td style={{ textAlign: "right" }}>{v === null || Math.abs(v) < 0.05 ? "—" : <span className={`badge ${v > 0 ? "rouge" : "vert"}`}>{v > 0 ? "+" : ""}{v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %</span>}</td>
                  <td>{dernier ? <Link href={`/commandes-fournisseurs/commandes/${dernier.commandeId}`}>{dernier.commande.numero}</Link> : "—"}{dernier?.commande.recueLe ? ` · ${formatDate(dernier.commande.recueLe).toLowerCase()}` : ""}</td>
                  <td style={{ textAlign: "right" }} className={p.stockMini > 0 && (stocks.get(p.id) ?? 0) < p.stockMini ? "texte-rouge" : ""}>{p.uniteBase === "piece" || p.uniteBase === "pièce" ? (stocks.get(p.id) ?? 0) : `${((stocks.get(p.id) ?? 0) / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ${p.uniteBase === "ml" ? "L" : "kg"}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
