import { NextResponse, type NextRequest } from "next/server";
import { analyserHote, multiSocietes, urlSurHote } from "./lib/hote";

// Transmet le chemin demandé aux pages serveur (assistant de premier paramétrage)
// et, en mode plusieurs sociétés, réserve l'adresse editeur.<domaine> à l'espace éditeur.
export function middleware(req: NextRequest) {
  const chemin = req.nextUrl.pathname;
  if (multiSocietes()) {
    const hote = (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))?.split(",")[0].trim() ?? null;
    const h = analyserHote(hote);
    // Le tchat d'aide (/aide) répond aussi dans l'espace éditeur
    if (h.type === "editeur" && !chemin.startsWith("/editeur") && chemin !== "/aide") {
      return NextResponse.redirect(urlSurHote(req, "/editeur"));
    }
    if (h.type !== "editeur" && chemin.startsWith("/editeur")) return new NextResponse("Page introuvable", { status: 404 });
  } else if (chemin.startsWith("/editeur")) {
    return new NextResponse("Page introuvable", { status: 404 });
  }
  const entetes = new Headers(req.headers);
  entetes.set("x-chemin", chemin);
  return NextResponse.next({ request: { headers: entetes } });
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/|favicon.ico|icon|apple-icon|manifest.webmanifest).*)"],
};
