import type { PointEvolution } from "@/components/siege/GraphiqueEvolution";
import { utilisateurConnecte } from "@/lib/auth";
import { db } from "@/lib/db";
import { libelleMois, listeMois, moisCourant, moisSuivant, moisValide } from "@/lib/gestion";
import { analyserMois } from "@/lib/siege";
import { sitesDuFiltre, totaliser } from "@/lib/siege-calcul";

const VIDE = { repas: null, ca: null, resultat: null, coutRepas: null, denreesRepas: null, egalim: null };

// Douze mois des sites affichés sur l'accueil du siège, pour son graphique
export async function GET(req: Request) {
  const u = await utilisateurConnecte();
  if (u?.role !== "ADMIN") return new Response("Accès réservé au siège", { status: 403 });
  const q = new URL(req.url).searchParams, mois = moisValide(q.get("mois") ?? undefined);
  const sites = sitesDuFiltre(await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, select: { id: true, type: true, directeurId: true } }), q.get("sites") ?? undefined);
  const points: PointEvolution[] = (await analyserMois(sites, listeMois(moisSuivant(mois, -11), mois))).map(({ mois: m, analyses }) => {
    const { repas, ca, resultat, coutRepas, denreesRepas, egalim, personnel, denrees, frais } = totaliser(analyses);
    // Mois sans aucune saisie : pas de barre à zéro
    const vide = !repas && !ca && !personnel && !denrees && !frais;
    return { mois: libelleMois(m), court: libelleMois(m, true).replace(/ \d{4}$/, "").replace(".", ""), provisoire: m >= moisCourant(), valeurs: vide ? VIDE : { repas, ca, resultat, coutRepas, denreesRepas, egalim } };
  });
  return Response.json(points, { headers: { "Cache-Control": "no-store" } });
}
