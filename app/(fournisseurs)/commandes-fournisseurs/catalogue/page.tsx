import { stocksDe } from "@/lib/stock";
import Link from "next/link";
import { db } from "@/lib/db";
import { contexteCommandes, premiereLivraison } from "@/lib/commandes-fournisseurs";
import { formatDate } from "@/lib/dates";
import CatalogueCommande, { type ProduitCatalogue } from "@/components/CatalogueCommande";

export const dynamic = "force-dynamic";

const kg = (n: number, u: string) => (u === "g" ? `${(n / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg` : u === "ml" ? `${(n / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} L` : `${n.toLocaleString("fr-FR")} pièce(s)`);

// Catalogue de commande : tous les produits commandables, recherche et filtres, panier par fournisseur
export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { site, espace } = await contexteCommandes();
  const stocks = await stocksDe(espace);
  const sp = await searchParams;
  const produits = await db.produit.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, include: { fournisseur: true, historiquePrix: { orderBy: { le: "desc" }, take: 2 } } });
  const donnees: ProduitCatalogue[] = produits.map((p) => {
    const [a, b] = p.historiquePrix;
    const unite = p.uniteBase === "g" ? "kg" : p.uniteBase === "ml" ? "L" : "pièce";
    const parUnite = p.qteParCond > 0 ? p.prixCond / (p.uniteBase === "g" || p.uniteBase === "ml" ? p.qteParCond / 1000 : p.qteParCond) : 0;
    return {
      id: p.id, nom: p.nom, reference: p.reference, ean: p.ean, famille: p.famille, origine: p.origine, conditionnement: p.conditionnement,
      prixCond: p.prixCond, prixUnite: `${parUnite.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })} / ${unite}`,
      labels: p.labels, allergenes: p.allergenes, stockBas: p.stockMini > 0 && (stocks.get(p.id) ?? 0) < p.stockMini && !site, stockTexte: kg(stocks.get(p.id) ?? 0, p.uniteBase),
      variation: a && b && b.prixCond > 0 ? ((a.prixCond - b.prixCond) / b.prixCond) * 100 : null,
      fournisseur: p.fournisseur ? { id: p.fournisseur.id, nom: p.fournisseur.nom, franco: p.fournisseur.franco, fraisPort: p.fournisseur.fraisPort, livraison: formatDate(premiereLivraison(p.fournisseur)).toLowerCase() } : null,
    };
  });
  return (
    <>
      <div className="entete-page">
        <div><h2>Catalogue de commande</h2><p className="sous">Cherchez et filtrez les produits, saisissez les quantités : un bon de commande est préparé par fournisseur{site ? ` pour ${site.nom}` : ""}.</p></div>
        <div className="ligne" style={{ margin: 0 }}>
          <Link className="bouton second" href="/commandes-fournisseurs/commandes">Bons de commande</Link>
          <Link className="bouton second" href="/commandes-fournisseurs/mercuriale">Mercuriale</Link>
        </div>
      </div>
      <CatalogueCommande produits={donnees} erreur={sp.erreur} />
    </>
  );
}
