import { utilisateurConnecte } from "@/lib/auth";
import { db } from "@/lib/db";
import { moisCourant, moisSuivant, moisValide } from "@/lib/gestion";
import { analyserSites } from "@/lib/siege";
import { bornesPeriode, periodeValide, sitesDuFiltre } from "@/lib/siege-calcul";

// Tableau des sites affiché sur l'accueil du siège, avec toutes ses colonnes (CSV pour Excel, séparateur « ; »)
export async function GET(req: Request) {
  const u = await utilisateurConnecte();
  if (u?.role !== "ADMIN") return new Response("Accès réservé au siège", { status: 403 });
  const q = new URL(req.url).searchParams, demande = q.get("mois");
  const mois = demande ? moisValide(demande) : moisSuivant(moisCourant(), -1), b = bornesPeriode(mois, periodeValide(q.get("periode") ?? undefined));
  const sites = sitesDuFiltre(await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, include: { directeur: { select: { nom: true } } } }), q.get("sites") ?? undefined);
  const n = (v: number | null) => (v === null ? "" : v.toFixed(2).replace(".", ","));
  // Un texte qui commence par = + - @ serait lu comme une formule par Excel
  const c = (v: string | null | undefined) => `"${(v ?? "").replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const lignes = [["Code", "Site", "Type", "Responsable", "Directeur", "Du", "Au", "Repas", "ETP", "CA HT", "Denrées", "Personnel chargé", "Frais généraux", "Résultat", "Coût par repas", "Denrées par repas", "Personnel par repas", "Frais par repas", "Personnel / CA (%)", "EGalim (%)", "Bio (%)"].join(";")];
  for (const { s, a } of await analyserSites(sites, b.debut, b.fin))
    lignes.push([c(s.code), c(s.nom), c(s.type), c(s.responsable), c(s.directeur?.nom), b.debut, b.fin, a.repas, n(a.etp), n(a.ventesHT), n(a.denrees), n(a.personnel), n(a.fraisHT), n(a.resultat), n(a.coutRepas), n(a.denreeRepas), n(a.personnelRepas), n(a.fraisRepas), n(a.ratioMasseSalariale), n(a.egalim.partDurable), n(a.egalim.partBio)].join(";"));
  return new Response("\uFEFF" + lignes.join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="sites-${b.debut === b.fin ? mois : `${b.debut}-a-${b.fin}`}.csv"` } });
}
