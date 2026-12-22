import { lireConversation, repondreAvecFiches, suggestionsPour } from "@/lib/aide";
import { interlocuteur, pagesOuvertes, questionAutorisee, repondreAvecIA } from "@/lib/aide-serveur";

export const dynamic = "force-dynamic";

const PRIVE = { "Cache-Control": "private, no-store" };

/** Ouverture du tchat : à qui l'on parle et les questions proposées. */
export async function GET(req: Request) {
  const i = await interlocuteur(req);
  if (!i) return new Response(null, { status: 204, headers: PRIVE });
  return Response.json({ profil: i.profil, ia: i.ia, suggestions: suggestionsPour(i.public) }, { headers: PRIVE });
}

/** Une question : texte au fil de l'eau si l'IA répond, sinon la fiche d'aide la plus proche (JSON). */
export async function POST(req: Request) {
  // Le type JSON impose l'accord du navigateur pour un envoi depuis un autre site : il est refusé
  if (!req.headers.get("content-type")?.startsWith("application/json") || Number(req.headers.get("content-length") ?? 0) > 100_000) return new Response(null, { status: 400 });
  const corps = await req.json().catch(() => null);
  const messages = lireConversation(corps?.messages);
  if (!messages) return new Response(null, { status: 400 });
  const i = await interlocuteur(req);
  if (!i) return new Response(null, { status: 404 });
  const { pages, ici } = await pagesOuvertes(i, typeof corps.chemin === "string" ? corps.chemin.slice(0, 300) : "");
  const flux = questionAutorisee(i) ? await repondreAvecIA(i, messages, pages, ici, req.signal) : null;
  if (flux) return new Response(flux, { headers: { ...PRIVE, "Content-Type": "text/plain; charset=utf-8", "X-Accel-Buffering": "no" } });
  return Response.json(repondreAvecFiches(messages.at(-1)!.content, i.public, pages), { headers: PRIVE });
}
