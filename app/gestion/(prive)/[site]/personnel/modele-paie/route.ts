import { analyseSite, exigerSiteGestion, moisValide } from "@/lib/gestion";

// Modèle d'import de la paie, avec les salariés présents dans le mois (CSV à point-virgule, ouvrable dans Excel)
export async function GET(req: Request, { params }: { params: Promise<{ site: string }> }) {
  const { site } = await exigerSiteGestion(Number((await params).site) || 0, "personnel");
  const mois = moisValide(new URL(req.url).searchParams.get("mois") ?? undefined);
  const presents = (await analyseSite(site.id, mois, mois)).paies[0].lignes.filter((l) => !l.interimaire);
  // Guillemets, et apostrophe devant un nom qu'Excel prendrait pour une formule
  const cellule = (t: string) => `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`;
  const lignes = [["Nom et prénom", "Heures", "Salaire brut", "Charges patronales"], ...presents.map((l) => [l.nom, "", "", ""])];
  return new Response("\uFEFF" + lignes.map((l) => l.map(cellule).join(";")).join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="paie-${site.code}-${mois}.csv"`, "Cache-Control": "private, no-store" } });
}
