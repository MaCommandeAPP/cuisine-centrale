import { NextResponse } from "next/server";
import { editeurConnecte } from "@/lib/editeur";
import { lireEtatMaj, versionActuelle } from "@/lib/mise-a-jour";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await editeurConnecte())) return NextResponse.json({ erreur: "non autorisé" }, { status: 403 });
  return NextResponse.json({ etat: await lireEtatMaj(), version: (await versionActuelle())?.hash ?? null });
}
