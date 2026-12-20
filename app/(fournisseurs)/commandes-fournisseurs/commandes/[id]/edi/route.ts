import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { contexteCommandes, messageEdifact } from "@/lib/commandes-fournisseurs";

// Fichier EDIFACT ORDERS du bon de commande, à déposer sur la plateforme EDI du fournisseur
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { where, site } = await contexteCommandes();
  const c = await db.commandeFournisseur.findFirst({ where: { id: Number((await params).id) || 0, ...where }, include: { fournisseur: true, lignes: { include: { produit: true } } } });
  if (!c) return NextResponse.json({ erreur: "Bon de commande introuvable" }, { status: 404 });
  const prm = await db.parametres.findUnique({ where: { id: 1 } });
  const contenu = messageEdifact(c, { nom: site?.nom ?? prm?.nomCuisine ?? "Cuisine centrale", gln: prm?.gln ?? null });
  return new NextResponse(contenu, { headers: { "Content-Type": "application/edifact; charset=utf-8", "Content-Disposition": `attachment; filename="${c.numero}.edi"` } });
}
