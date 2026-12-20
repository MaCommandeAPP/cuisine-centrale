import { db } from "@/lib/db";
import { exigerDroit } from "@/lib/auth";

// Modèle d'import = catalogue actuel au format CSV (point-virgule, ouvrable dans Excel)
export async function GET() {
  await exigerDroit("fournisseurs");
  const produits = await db.produit.findMany({ where: { actif: true }, include: { fournisseur: true }, orderBy: [{ fournisseur: { nom: "asc" } }, { nom: "asc" }] });
  const q = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const nb = (n: number) => String(Math.round(n * 1000) / 1000).replace(".", ",");
  const lignes = [
    ["Fournisseur", "Référence", "EAN", "Désignation", "Famille", "Conditionnement", "Quantité", "Unité", "Prix HT", "TVA", "Origine"],
    ...produits.map((p) => [p.fournisseur?.nom, p.reference, p.ean, p.nom, p.famille, p.conditionnement, nb(p.uniteBase === "pièce" || p.uniteBase === "piece" ? p.qteParCond : p.qteParCond / 1000), p.uniteBase === "g" ? "kg" : p.uniteBase === "ml" ? "L" : "pièce", nb(p.prixCond), nb(p.tauxTva), p.origine]),
  ];
  const csv = "\uFEFF" + lignes.map((l) => l.map(q).join(";")).join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="mercuriale-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
