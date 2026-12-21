import { NextResponse } from "next/server";
import { urlSurHote } from "@/lib/hote";
import { connexionParQr } from "@/lib/acces-chauffeur";
import { utilisateurConnecte } from "@/lib/auth";

// Lien du QR code du chauffeur : ouvre sa session sur le téléphone et l'amène à ses tournées
export async function GET(req: Request, { params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  // Lien ouvert sur un poste déjà connecté avec un autre compte (administrateur, cuisine, direction…) :
  // on garde ce compte (sinon toute l'application renverrait vers l'espace chauffeur) et on montre l'espace chauffeur.
  const deja = await utilisateurConnecte();
  if (deja && deja.role !== "CHAUFFEUR") return NextResponse.redirect(urlSurHote(req, "/chauffeur?apercu=1"), 303);
  const ok = await connexionParQr(jeton);
  return NextResponse.redirect(urlSurHote(req, ok ? "/chauffeur" : "/connexion?erreur=" + encodeURIComponent("QR code invalide ou remplacé. Demandez un nouveau QR code à la cuisine.")), 303);
}
