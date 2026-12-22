import { sitesAttribues, utilisateurConnecte } from "@/lib/auth";
import { db } from "@/lib/db";
import { moisValide } from "@/lib/gestion";

// Export comptable des factures fournisseurs reçues des sites sur un mois (CSV pour Excel, séparateur « ; »)
export async function GET(req: Request) {
  const u = await utilisateurConnecte();
  if (!u || !(u.role === "ADMIN" || (u.role === "CUISINE" && u.droits.includes("siege_factures")))) return new Response("Accès réservé au siège", { status: 403 });
  const mois = moisValide(new URL(req.url).searchParams.get("mois") ?? undefined);
  const envois = await db.envoiDecade.findMany({ where: { mois, ...(u.role === "ADMIN" ? {} : { siteId: { in: (await sitesAttribues(u)).map((s) => s.id) } }), statut: { not: "A_CORRIGER" } }, include: { site: true, depenses: { orderBy: { date: "asc" } } }, orderBy: [{ siteId: "asc" }, { decade: "asc" }] });
  const n = (v: number) => v.toFixed(2).replace(".", ",");
  const c = (v: string | null | undefined) => `"${(v ?? "").replace(/"/g, '""')}"`;
  const lignes = [["Code site", "Site", "Décade", "Statut", "Date", "Fournisseur", "N° facture", "Nature", "Catégorie", "Libellé", "EGalim", "HT", "Taux TVA", "TVA", "TTC"].join(";")];
  for (const e of envois) for (const d of e.depenses) {
    const tva = d.montantHT * d.tauxTva / 100;
    lignes.push([c(e.site.code), c(e.site.nom), e.decade, e.statut === "CONTROLE" ? "Contrôlée" : "Envoyée", d.date.toISOString().slice(0, 10).split("-").reverse().join("/"), c(d.fournisseur), c(d.numeroFacture), d.nature === "DENREES" ? "Denrées" : "Frais", c(d.categorie), c(d.libelle), c(d.egalim), n(d.montantHT), n(d.tauxTva), n(tva), n(d.montantHT + tva)].join(";"));
  }
  return new Response("\uFEFF" + lignes.join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="factures-sites-${mois}.csv"` } });
}
