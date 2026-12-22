import { repondre, suggestionsPour } from "@/lib/aide";
import { interlocuteur, pagesOuvertes } from "@/lib/aide-serveur";

export const dynamic = "force-dynamic";

const PRIVE = { "Cache-Control": "private, no-store" };

/** Ouverture du tchat : à qui l'on parle et les questions proposées. */
export async function GET(req: Request) {
  const i = await interlocuteur();
  if (!i) return new Response(null, { status: 204, headers: PRIVE });
  const { ici } = await pagesOuvertes(i, new URL(req.url).searchParams.get("chemin") ?? "");
  return Response.json({ profil: i.profil, suggestions: suggestionsPour(i.public, ici) }, { headers: PRIVE });
}

/** Une question : la fiche d'aide la plus proche. */
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > 10_000) return new Response(null, { status: 413 });
  const corps = await req.json().catch(() => null);
  if (typeof corps?.question !== "string" || !corps.question.trim()) return new Response(null, { status: 400 });
  const i = await interlocuteur();
  if (!i) return new Response(null, { status: 404 });
  const { pages, ici } = await pagesOuvertes(i, typeof corps.chemin === "string" ? corps.chemin : "");
  return Response.json(repondre(corps.question.slice(0, 300), i.public, pages, ici), { headers: PRIVE });
}
