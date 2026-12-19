import { NextResponse } from "next/server";
import { connexionParQr } from "@/lib/acces-chauffeur";

// Lien du QR code du chauffeur : ouvre sa session sur le téléphone et l'amène à ses tournées
export async function GET(req: Request, { params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  const ok = await connexionParQr(jeton);
  const base = new URL(req.url);
  return NextResponse.redirect(new URL(ok ? "/chauffeur" : "/connexion?erreur=" + encodeURIComponent("QR code invalide ou remplacé. Demandez un nouveau QR code à la cuisine."), base), 303);
}
