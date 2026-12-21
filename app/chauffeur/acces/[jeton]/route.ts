import { NextResponse } from "next/server";
import { urlSurHote } from "@/lib/hote";
import { connexionParQr } from "@/lib/acces-chauffeur";

// Lien du QR code du chauffeur : ouvre sa session sur le téléphone et l'amène à ses tournées
export async function GET(req: Request, { params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  const ok = await connexionParQr(jeton);
  return NextResponse.redirect(urlSurHote(req, ok ? "/chauffeur" : "/connexion?erreur=" + encodeURIComponent("QR code invalide ou remplacé. Demandez un nouveau QR code à la cuisine.")), 303);
}
