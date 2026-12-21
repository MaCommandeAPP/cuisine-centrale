import { NextResponse } from "next/server";
import { utilisateurConnecte } from "@/lib/auth";
import { lireEtatMaj, versionActuelle } from "@/lib/mise-a-jour";
import { multiSocietes } from "@/lib/hote";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await utilisateurConnecte();
  if (u?.role !== "ADMIN" || multiSocietes()) return NextResponse.json({ erreur: "non autorisé" }, { status: 403 });
  return NextResponse.json({ etat: await lireEtatMaj(), version: (await versionActuelle())?.hash ?? null });
}
