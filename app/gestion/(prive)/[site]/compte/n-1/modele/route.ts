import { db } from "@/lib/db";
import { exigerCompte } from "@/lib/compte";
import { POSTES_REFERENCE } from "@/lib/compte-calcul";

// Modèle d'import N-1, avec les montants déjà saisis (CSV à point-virgule, ouvrable dans Excel)
export async function GET(req: Request, { params }: { params: Promise<{ site: string }> }) {
  const { site } = await exigerCompte(Number((await params).site) || 0);
  const annee = new URL(req.url).searchParams.get("annee")?.match(/^20\d\d$/)?.[0] ?? String(new Date().getFullYear() - 1);
  const refs = await db.compteReference.findMany({ where: { siteId: site.id, mois: { startsWith: `${annee}-` } } });
  const mois = Array.from({ length: 12 }, (_, i) => `${annee}-${String(i + 1).padStart(2, "0")}`);
  const lignes = [["Montants HT", ...mois], ...POSTES_REFERENCE.map((p) => [p.libelle, ...mois.map((m) => refs.find((r) => r.poste === p.code && r.mois === m)?.montant.toString().replace(".", ",") ?? "")])];
  return new Response("\uFEFF" + lignes.map((l) => l.join(";")).join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="n-1-${site.code}-${annee}.csv"` } });
}
