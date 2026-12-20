"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { commanderDepuisCatalogue } from "@/lib/actions-commandes-fournisseurs";

export type ProduitCatalogue = {
  id: number; nom: string; reference: string | null; ean: string | null; famille: string | null; origine: string | null;
  conditionnement: string | null; prixCond: number; prixUnite: string; labels: string[]; allergenes: string[];
  stockBas: boolean; stockTexte: string; variation: number | null;
  fournisseur: { id: number; nom: string; franco: number; fraisPort: number; livraison: string } | null;
};

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

// Catalogue de commande : recherche, filtres, quantités et panier par fournisseur
export default function CatalogueCommande({ produits, erreur }: { produits: ProduitCatalogue[]; erreur?: string }) {
  const [q, setQ] = useState("");
  const [fournisseur, setFournisseur] = useState("");
  const [famille, setFamille] = useState("");
  const [label, setLabel] = useState("");
  const [sansAllergene, setSansAllergene] = useState("");
  const [stockBas, setStockBas] = useState(false);
  const [panierSeul, setPanierSeul] = useState(false);
  const [tri, setTri] = useState("nom");
  const [qte, setQte] = useState<Record<number, number>>({});

  const listes = useMemo(() => ({
    fournisseurs: [...new Map(produits.filter((p) => p.fournisseur).map((p) => [p.fournisseur!.id, p.fournisseur!])).values()].sort((a, b) => a.nom.localeCompare(b.nom)),
    familles: [...new Set(produits.map((p) => p.famille).filter(Boolean) as string[])].sort(),
    labels: [...new Set(produits.flatMap((p) => p.labels))].sort(),
    allergenes: [...new Set(produits.flatMap((p) => p.allergenes))].sort(),
  }), [produits]);

  const visibles = useMemo(() => {
    const mots = norm(q).split(/\s+/).filter(Boolean);
    const r = produits.filter((p) => {
      const t = norm(`${p.nom} ${p.reference ?? ""} ${p.ean ?? ""} ${p.famille ?? ""} ${p.fournisseur?.nom ?? ""} ${p.origine ?? ""} ${p.labels.join(" ")}`);
      return mots.every((m) => t.includes(m))
        && (!fournisseur || String(p.fournisseur?.id) === fournisseur)
        && (!famille || p.famille === famille)
        && (!label || p.labels.includes(label))
        && (!sansAllergene || !p.allergenes.includes(sansAllergene))
        && (!stockBas || p.stockBas)
        && (!panierSeul || (qte[p.id] ?? 0) > 0);
    });
    return r.sort((a, b) => tri === "prix" ? a.prixCond - b.prixCond : tri === "fournisseur" ? (a.fournisseur?.nom ?? "").localeCompare(b.fournisseur?.nom ?? "") || a.nom.localeCompare(b.nom) : a.nom.localeCompare(b.nom));
  }, [produits, q, fournisseur, famille, label, sansAllergene, stockBas, panierSeul, tri, qte]);

  const panier = useMemo(() => {
    const m = new Map<number, { nom: string; franco: number; fraisPort: number; livraison: string; total: number; n: number }>();
    for (const p of produits) {
      const n = qte[p.id] ?? 0;
      if (!n || !p.fournisseur) continue;
      const x = m.get(p.fournisseur.id) ?? { nom: p.fournisseur.nom, franco: p.fournisseur.franco, fraisPort: p.fournisseur.fraisPort, livraison: p.fournisseur.livraison, total: 0, n: 0 };
      x.total += n * p.prixCond; x.n++;
      m.set(p.fournisseur.id, x);
    }
    return [...m.values()];
  }, [produits, qte]);
  const totalPanier = panier.reduce((t, f) => t + f.total, 0);
  const changer = (id: number, v: number) => setQte((x) => ({ ...x, [id]: Math.max(0, Math.round(v * 100) / 100) }));
  const filtresActifs = [fournisseur, famille, label, sansAllergene].filter(Boolean).length + (stockBas ? 1 : 0) + (panierSeul ? 1 : 0);

  return (
    <form action={commanderDepuisCatalogue} className="catalogue-commande">
      <div className="catalogue-colonne">
        <div className="carte catalogue-filtres">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un produit, une référence, un EAN, une famille…" aria-label="Rechercher un produit" autoFocus />
          <div className="ligne">
            <select value={fournisseur} onChange={(e) => setFournisseur(e.target.value)} aria-label="Fournisseur"><option value="">Tous les fournisseurs</option>{listes.fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}</select>
            <select value={famille} onChange={(e) => setFamille(e.target.value)} aria-label="Famille"><option value="">Toutes les familles</option>{listes.familles.map((f) => <option key={f}>{f}</option>)}</select>
            {listes.labels.length > 0 && <select value={label} onChange={(e) => setLabel(e.target.value)} aria-label="Label"><option value="">Tous labels</option>{listes.labels.map((f) => <option key={f}>{f}</option>)}</select>}
            {listes.allergenes.length > 0 && <select value={sansAllergene} onChange={(e) => setSansAllergene(e.target.value)} aria-label="Sans allergène"><option value="">Allergènes : tous</option>{listes.allergenes.map((f) => <option key={f} value={f}>Sans {f.toLowerCase()}</option>)}</select>}
            <select value={tri} onChange={(e) => setTri(e.target.value)} aria-label="Trier"><option value="nom">Tri : nom</option><option value="prix">Tri : prix</option><option value="fournisseur">Tri : fournisseur</option></select>
          </div>
          <div className="ligne">
            <label className="coche"><input type="checkbox" checked={stockBas} onChange={(e) => setStockBas(e.target.checked)} /> Stock sous le minimum</label>
            <label className="coche"><input type="checkbox" checked={panierSeul} onChange={(e) => setPanierSeul(e.target.checked)} /> Seulement mon panier</label>
            <span className="muted">{visibles.length} produit(s)</span>
            {(filtresActifs > 0 || q) && <button type="button" className="lien-bouton" onClick={() => { setQ(""); setFournisseur(""); setFamille(""); setLabel(""); setSansAllergene(""); setStockBas(false); setPanierSeul(false); }}>Effacer les filtres</button>}
          </div>
          {listes.familles.length > 1 && (
            <div className="puces familles">
              {listes.familles.map((f) => <button key={f} type="button" className={`puce ${famille === f ? "active" : ""}`} onClick={() => setFamille(famille === f ? "" : f)}>{f}</button>)}
            </div>
          )}
        </div>
        {erreur && <div className="erreur">{erreur}</div>}
        <div className="grille-catalogue">
          {visibles.map((p) => {
            const n = qte[p.id] ?? 0;
            return (
              <div key={p.id} className={`carte produit-catalogue${n ? " au-panier" : ""}`}>
                <div className="pc-tete">
                  <strong><Link href={`/admin/produits/${p.id}`}>{p.nom}</Link></strong>
                  {p.famille && <span className="badge gris">{p.famille}</span>}
                </div>
                <div className="muted petit-texte">{p.fournisseur?.nom ?? "Sans fournisseur"}{p.reference ? ` · réf. ${p.reference}` : ""}{p.origine ? ` · ${p.origine}` : ""}</div>
                <div className="pc-labels">
                  {p.labels.map((l) => <span key={l} className="badge vert">{l}</span>)}
                  {p.stockBas && <span className="badge rouge">stock bas</span>}
                </div>
                <div className="pc-prix">
                  <div><strong>{euros(p.prixCond)}</strong> <span className="muted">HT · {p.conditionnement ?? "conditionnement"}</span>{p.variation !== null && Math.abs(p.variation) >= 0.05 && <span className={`badge ${p.variation > 0 ? "rouge" : "vert"}`}>{p.variation > 0 ? "+" : ""}{p.variation.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %</span>}</div>
                  <div className="muted petit-texte">{p.prixUnite} · stock {p.stockTexte}</div>
                </div>
                {p.fournisseur ? (
                  <div className="pc-quantite">
                    <button type="button" className="second" aria-label={`Retirer un ${p.nom}`} onClick={() => changer(p.id, n - 1)} disabled={!n}>−</button>
                    <input name={`q_${p.id}`} type="number" min="0" step="any" inputMode="decimal" value={n || ""} placeholder="0" aria-label={`Quantité de ${p.nom}`} onChange={(e) => changer(p.id, Number(e.target.value))} />
                    <button type="button" className="second" aria-label={`Ajouter un ${p.nom}`} onClick={() => changer(p.id, n + 1)}>+</button>
                    {n > 0 && <span className="muted">{euros(n * p.prixCond)}</span>}
                  </div>
                ) : <p className="muted petit-texte">Ajoutez un fournisseur à la fiche produit pour le commander.</p>}
              </div>
            );
          })}
          {!visibles.length && <p className="muted">Aucun produit ne correspond.</p>}
        </div>
      </div>
      <aside className="carte panier-commande">
        <h3>Panier</h3>
        {!panier.length ? <p className="muted">Ajoutez des quantités (en conditionnements) : un bon de commande sera préparé par fournisseur.</p> : (
          <>
            {panier.map((f) => (
              <div key={f.nom} className="panier-fournisseur">
                <div className="ligne-entre"><strong>{f.nom}</strong><span>{euros(f.total)}</span></div>
                <div className="muted petit-texte">{f.n} produit(s) · livraison {f.livraison}</div>
                {f.franco > 0 && (f.total < f.franco
                  ? <div className="petit-texte texte-rouge">Franco {euros(f.franco)} : encore {euros(f.franco - f.total)} (sinon {euros(f.fraisPort)} de port)</div>
                  : <div className="petit-texte texte-vert">Franco atteint</div>)}
              </div>
            ))}
            <div className="ligne-entre total-panier"><strong>Total HT</strong><strong>{euros(totalPanier)}</strong></div>
            <button>Préparer {panier.length > 1 ? `les ${panier.length} bons de commande` : "le bon de commande"}</button>
            <button type="button" className="lien-bouton" onClick={() => setQte({})}>Vider le panier</button>
            <p className="muted petit-texte">Les bons sont créés en brouillon (ou complètent un brouillon déjà ouvert chez le fournisseur) : vous les vérifiez avant l&apos;envoi.</p>
          </>
        )}
      </aside>
    </form>
  );
}
