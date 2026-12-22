import { db } from "@/lib/db";
import { moduleDuGroupe, rubriquesFrais } from "@/lib/compte";
import { estLimite, niveau } from "@/lib/droits";
import { sitesAttribues, utilisateurConnecte } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Facture fournisseur jointe : le site, son directeur, l'équipe à qui le code est attribué, et l'administrateur (contrôle du siège)
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const refus = new Response("Pièce introuvable", { status: 404 });
  const u = await utilisateurConnecte();
  if (!u) return refus;
  const piece = await db.pieceJointe.findUnique({ where: { id: Number((await params).id) || 0 }, include: { depenses: { select: { nature: true, categorie: true } }, site: { select: { id: true, utilisateurId: true, actif: true } } } });
  if (!piece) return refus;
  // Accès limité à certains modules : celui de la facture, ou le contrôle des factures par le siège
  const ouvreModule = async () => {
    if (u.role !== "CUISINE" || !estLimite(u.droits) || u.droits.includes("siege_factures")) return true;
    const { groupeDe } = await rubriquesFrais();
    return piece.depenses.some((d) => niveau(u.droits, `g:${d.nature === "DENREES" ? "achats" : moduleDuGroupe(groupeDe(d.categorie))}`) !== "aucun");
  };
  const autorise = u.role === "ADMIN"
    || (u.role === "GESTION" && piece.site.utilisateurId === u.id && piece.site.actif)
    || ((u.role === "DIRECTEUR" || u.role === "CUISINE") && (await sitesAttribues(u)).some((s) => s.id === piece.siteId) && (await ouvreModule()));
  if (!autorise) return refus;
  return new Response(new Uint8Array(piece.contenu), {
    headers: {
      "Content-Type": piece.type,
      // Un fichier XML se télécharge : ouvert dans la page, il pourrait exécuter du code
      "Content-Disposition": `${piece.type === "application/xml" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(piece.nom)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
