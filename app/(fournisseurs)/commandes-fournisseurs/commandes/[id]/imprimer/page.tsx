import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { contexteCommandes, totalLignes, euros } from "@/lib/commandes-fournisseurs";
import { formatDate, formatDateHeure } from "@/lib/dates";
import BoutonImprimer from "@/components/BoutonImprimer";
import { adresseLogo } from "@/lib/logo";

export const dynamic = "force-dynamic";

// Bon de commande imprimable (PDF depuis le navigateur)
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { where, site, prm } = await contexteCommandes();
  const c = await db.commandeFournisseur.findFirst({ where: { id: Number((await params).id) || 0, ...where }, include: { fournisseur: true, site: true, lignes: { include: { produit: true }, orderBy: { id: "asc" } } } });
  if (!c) redirect("/commandes-fournisseurs/commandes");
  const acheteur = c.site ?? site;
  const logo = await adresseLogo();
  const total = totalLignes(c.lignes);
  const tva = c.lignes.reduce((s, l) => s + l.quantite * l.prixCond * (l.produit.tauxTva / 100), 0);
  return (
    <div className="bon-commande">
      <div className="no-print ligne"><BoutonImprimer /></div>
      <header className="ligne-entre">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo && <img src={logo} alt="" className="facture-logo" />}
          <strong style={{ fontSize: 18 }}>{acheteur?.nom ?? prm?.nomCuisine ?? "Cuisine centrale"}</strong>
          <div className="muted">{acheteur?.adresse ?? prm?.adresse}{prm?.telephone ? ` · ${prm.telephone}` : ""}</div>
          {prm?.numeroAgrement && !acheteur && <div className="muted">Agrément sanitaire {prm.numeroAgrement}</div>}
        </div>
        <div style={{ textAlign: "right" }}>
          <h1 style={{ margin: 0 }}>Bon de commande</h1>
          <div><strong>{c.numero}</strong></div>
          <div className="muted">Émis le {formatDateHeure(c.envoyeLe ?? c.creeLe)}</div>
        </div>
      </header>
      <div className="deux-colonnes" style={{ margin: "18px 0" }}>
        <div className="carte"><div className="muted">Fournisseur</div><strong>{c.fournisseur.nom}</strong><div>{c.fournisseur.adresse}</div><div className="muted">{c.fournisseur.emailCommande ?? c.fournisseur.email}{c.fournisseur.telephone ? ` · ${c.fournisseur.telephone}` : ""}</div>{c.fournisseur.codeClient && <div>Notre n° client : <strong>{c.fournisseur.codeClient}</strong></div>}</div>
        <div className="carte"><div className="muted">Livraison souhaitée</div><strong>{formatDate(c.dateLivraison)}</strong><div>{acheteur?.adresse ?? prm?.adresse}</div>{c.note && <div>Remarque : {c.note}</div>}</div>
      </div>
      <table>
        <thead><tr><th>Réf.</th><th>Désignation</th><th>EAN</th><th>Conditionnement</th><th style={{ textAlign: "right" }}>Qté</th><th style={{ textAlign: "right" }}>PU HT</th><th style={{ textAlign: "right" }}>Montant HT</th></tr></thead>
        <tbody>
          {c.lignes.map((l) => (
            <tr key={l.id}><td>{l.produit.reference ?? ""}</td><td>{l.produit.nom}</td><td>{l.produit.ean ?? ""}</td><td>{l.produit.conditionnement ?? `${l.produit.qteParCond} ${l.produit.uniteBase}`}</td><td style={{ textAlign: "right" }}>{l.quantite}</td><td style={{ textAlign: "right" }}>{euros(l.prixCond)}</td><td style={{ textAlign: "right" }}>{euros(l.quantite * l.prixCond)}</td></tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td colSpan={6} style={{ textAlign: "right" }}>Total marchandises HT</td><td style={{ textAlign: "right" }}>{euros(total)}</td></tr>
          {c.fraisPort > 0 && <tr><td colSpan={6} style={{ textAlign: "right" }}>Frais de port HT</td><td style={{ textAlign: "right" }}>{euros(c.fraisPort)}</td></tr>}
          <tr><td colSpan={6} style={{ textAlign: "right" }}>TVA (estimée)</td><td style={{ textAlign: "right" }}>{euros(tva)}</td></tr>
          <tr><td colSpan={6} style={{ textAlign: "right" }}><strong>Total TTC (estimé)</strong></td><td style={{ textAlign: "right" }}><strong>{euros(total + c.fraisPort + tva)}</strong></td></tr>
        </tfoot>
      </table>
      <p className="muted">Merci de confirmer cette commande et de rappeler le n° {c.numero} sur le bon de livraison et la facture. Produits réfrigérés livrés entre 0 et +4 °C, surgelés à -18 °C ou moins.</p>
    </div>
  );
}
