import { NextResponse } from "next/server";
import { utilisateurConnecte } from "@/lib/auth";
import { lireEtatMaj, versionActuelle } from "@/lib/mise-a-jour";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await utilisateurConnecte();
  if (u?.role !== "ADMIN") return NextResponse.json({ erreur: "non autorisé" }, { status: 403 });
  return NextResponse.json({ etat: await lireEtatMaj(), version: (await versionActuelle())?.hash ?? null });
}
