import { NextResponse } from "next/server";
import { urlSurHote } from "@/lib/hote";
import { utilisateurConnecte, accueilUtilisateur } from "@/lib/auth";

// « Mon profil » : referme la gestion ouverte et ramène à la page d'accueil du compte
export async function GET(req: Request) {
  // Un préchargement de lien ne doit jamais refermer la gestion ouverte
  if (req.headers.get("next-router-prefetch") || req.headers.get("purpose") === "prefetch" || req.headers.get("rsc")) return new NextResponse(null, { status: 204 });
  const u = await utilisateurConnecte();
  const cible = u ? await accueilUtilisateur(u) : "/connexion";
  const r = NextResponse.redirect(urlSurHote(req, cible === "/" && u?.role === "ADMIN" ? "/admin" : cible));
  r.cookies.set("gestion", "", { path: "/", maxAge: 0 });
  return r;
}
