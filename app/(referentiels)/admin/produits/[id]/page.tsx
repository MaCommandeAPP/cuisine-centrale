import { stocksDe, espaceCuisine } from "@/lib/stock";
import { cuisineCourante } from "@/lib/contexte";
import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { enregistrerProduit } from "@/lib/actions";
import { ALLERGENES, LABELS, UNITES } from "@/lib/constantes";
import Link from "next/link";
import { formatDate, formatDateHeure } from "@/lib/dates";
import { STATUTS_CF, euros } from "@/lib/commandes-fournisseurs";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigerDroit("referentiels");
  const { id } = await params;
  const espaceStock = espaceCuisine(await cuisineCourante(u));
  const p = id === "nouveau" ? null : await db.produit.findUnique({
    where: { id: Number(id) },
    include: { historiquePrix: { orderBy: { le: "desc" }, take: 12 }, lignesCommande: { orderBy: { id: "desc" }, take: 8, include: { commande: { include: { fournisseur: true } } } } },
  });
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
          <label className="champ">Stock de la cuisine (unité de base)<input name="stock" type="number" step="any" defaultValue={p ? (await stocksDe(espaceStock, [p.id])).get(p.id) ?? 0 : 0} /></label>
          <label className="champ">Stock minimum (unité de base)<input name="stockMini" type="number" step="any" defaultValue={p?.stockMini ?? 0} title="En dessous, le module Commandes fournisseurs propose un réassort" /></label>
          <label className="champ">Réf. fournisseur<input name="reference" defaultValue={p?.reference ?? ""} placeholder="code article" /></label>
          <label className="champ">EAN / GTIN<input name="ean" defaultValue={p?.ean ?? ""} inputMode="numeric" placeholder="pour l'EDI" /></label>
          <label className="champ">TVA (%)<select name="tauxTva" defaultValue={String(p?.tauxTva ?? 5.5)}>{["5.5", "10", "20"].map((t) => <option key={t} value={t}>{t.replace(".", ",")} %</option>)}</select></label>
        </div>
        <h3>Allergènes</h3>
        <div className="coches">{ALLERGENES.map((a) => <label key={a}><input type="checkbox" name="allergenes" value={a} defaultChecked={p?.allergenes.includes(a)} /> {a}</label>)}</div>
        <h3>Labels et signes de qualité</h3>
        <div className="coches">{LABELS.map((a) => <label key={a}><input type="checkbox" name="labels" value={a} defaultChecked={p?.labels.includes(a)} /> {a}</label>)}</div>
        {p && <p><label><input type="checkbox" name="actif" defaultChecked={p.actif} /> Produit actif</label></p>}
        <p><button>Enregistrer</button></p>
      </form>
      {p && (
        <div className="deux-colonnes">
          <section className="carte">
            <h3 style={{ marginTop: 0 }}>Évolution du prix (mercuriale)</h3>
            {p.historiquePrix.length ? (
              <table><tbody>{p.historiquePrix.map((h) => <tr key={h.id}><td>{formatDateHeure(h.le)}</td><td>{h.source === "RECEPTION" ? "Prix facturé à la réception" : "Catalogue"}</td><td style={{ textAlign: "right" }}>{euros(h.prixCond)}</td></tr>)}</tbody></table>
            ) : <p className="muted">Pas encore d&apos;historique.</p>}
          </section>
          <section className="carte">
            <h3 style={{ marginTop: 0 }}>Dernières commandes fournisseurs</h3>
            {p.lignesCommande.length ? (
              <table><tbody>{p.lignesCommande.map((l) => <tr key={l.id}><td><Link href={`/commandes-fournisseurs/commandes/${l.commandeId}`}>{l.commande.numero}</Link></td><td>{l.commande.fournisseur.nom}</td><td>{formatDate(l.commande.dateLivraison)}</td><td>{l.quantite} cond.</td><td><span className={`badge ${STATUTS_CF[l.commande.statut].classe}`}>{STATUTS_CF[l.commande.statut].libelle}</span></td></tr>)}</tbody></table>
            ) : <p className="muted">Aucune commande pour ce produit.</p>}
          </section>
        </div>
      )}
    </>
  );
}
