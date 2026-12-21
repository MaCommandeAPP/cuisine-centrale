// Avis de l'IA (API Claude) sur la place proposée pour une nouvelle ouverture.
// L'assistant de placement calcule la proposition ; l'IA la juge et dit s'il vaut mieux déplacer une autre crèche.
import Anthropic from "@anthropic-ai/sdk";
import { MODELE_IA, ErreurIA, clientIa } from "./ia-recettes";
import { libellePlace } from "./allotissement-calcul";
import type { propositionPour } from "./allotissement";

type Donnees = NonNullable<Awaited<ReturnType<typeof propositionPour>>>;

const CONSIGNES = `Tu es responsable de l'allotissement d'une cuisine centrale qui livre des crèches et d'autres clients.
Règles du local : chaque client a une place fixe numérotée sur des étagères ; les gros clients (beaucoup de caisses) sont en bas, les micro-crèches et petits clients en haut ;
quand l'option « par tournée » est active, chaque tournée a un bloc d'étagères, les chauffeurs qui arrivent le plus tôt au plus près de la porte sectionnelle ;
les étagères proches de la plonge sont utilisées en dernier. Déplacer un client a un coût (les équipes connaissent les places par cœur, il faut réétiqueter).
On te donne la place proposée par l'assistant pour une nouvelle ouverture. Dis en français, en 4 phrases maximum, si tu valides la proposition,
et si une autre crèche doit être déplacée car plus petite que la nouvelle. Commence par « Je valide » ou « Je propose plutôt ».`;

export async function avisIAPlacement(d: Donnees): Promise<string> {
  const { proposition: p, nouveau, clients, etat, local } = d;
  const parId = new Map(clients.map((c) => [c.allot.id, c]));
  const occupants = [...etat.places.entries()]
    .filter(([id]) => id !== nouveau.allot.id)
    .map(([id, pl]) => `- ${parId.get(id)?.allot.nom ?? id} : ${parId.get(id)?.allot.caisses ?? "?"} caisse(s), ${libellePlace(pl)}`)
    .slice(0, 200).join("\n");
  const etageres = etat.etageres.map((e) => `E${e.numero} (${e.niveaux} niveaux × ${e.capacite} caisses, ${e.zone}, ${e.dPorte} m du quai)`).join(" ; ");
  const texte = [
    `Organisation : ${local.mode === "NUMERO" ? "allotissement au numéro" : "allotissement normal"}${local.parTournee ? ", une place par tournée" : ""}.`,
    `Étagères : ${etageres}`,
    `Clients déjà placés :\n${occupants || "(aucun)"}`,
    `Nouvelle ouverture : ${nouveau.allot.nom} (${nouveau.etab.type}), ${nouveau.convives} berceaux/couverts, ${nouveau.allot.caisses} caisse(s)${nouveau.etab.tournee ? `, tournée ${nouveau.etab.tournee.nom}` : ""}.`,
    `Proposition de l'assistant (${p.type}) : ${libellePlace(p.place)}.`,
    ...p.deplacements.map((x) => `Déplacement prévu : ${x.nom} (${x.caisses} caisse(s)) de ${libellePlace(x.de)} vers ${libellePlace(x.vers)}.`),
    ...p.explications,
  ].join("\n\n");

  const client = await clientIa(2 * 60 * 1000);
  let reponse;
  try {
    reponse = await client.beta.messages.create({
      model: MODELE_IA,
      max_tokens: 1500,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [{ type: "text", text: CONSIGNES }],
      messages: [{ role: "user", content: texte }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new ErreurIA("La clé de l'API Claude est refusée : vérifiez la clé dans Administration › Paramètres (ou ANTHROPIC_API_KEY dans le fichier .env).");
    if (e instanceof Anthropic.APIConnectionError) throw new ErreurIA("Impossible de joindre l'API Claude (connexion Internet ?).");
    if (e instanceof Anthropic.APIError) throw new ErreurIA(`L'API Claude a répondu une erreur (${e.status ?? "?"}).`);
    if (e instanceof Error && /api ?key|auth/i.test(e.message)) throw new ErreurIA("L'IA n'est pas encore branchée : ajoutez ANTHROPIC_API_KEY dans le fichier .env, puis redémarrez.");
    throw e;
  }
  const t = reponse.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
  if (!t) throw new ErreurIA("L'IA n'a pas donné d'avis. Réessayez.");
  return t;
}
