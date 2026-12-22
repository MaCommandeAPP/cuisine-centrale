import { analyserHote, multiSocietes } from "@/lib/hote";
import { societePourHote } from "@/lib/societes";

export const dynamic = "force-dynamic";

// Question posée par le serveur frontal (Caddy, « on_demand_tls ») avant de demander un certificat HTTPS :
// cette adresse est-elle servie ici ? Sans ce contrôle, n'importe quel domaine dirigé vers le serveur en obtiendrait un.
export async function GET(req: Request) {
  const domaine = new URL(req.url).searchParams.get("domain");
  if (!multiSocietes() || !domaine) return new Response("non", { status: 404 });
  const h = analyserHote(domaine);
  const servie = h.type === "racine" || h.type === "editeur" || Boolean(await societePourHote(h));
  return new Response(servie ? "oui" : "non", { status: servie ? 200 : 404 });
}
