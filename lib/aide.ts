// Tchat d'aide : recherche dans les fiches, liens vers les pages et consignes données à l'IA.
// Sans accès à la base ni au réseau : tout ce qui part vers l'IA est préparé ici et vérifié par tests/aide.test.ts.
import { FICHES_AIDE, SUGGESTIONS, type FicheAide, type PublicAide } from "./aide-fiches";
import { LONGUEUR_QUESTION, type MessageAide } from "./aide-messages";
import type { AppModule } from "./apps";
import { NOM_LOGICIEL } from "./logiciel";

export type PageAide = { titre: string; href: string };

const LONGUEUR_MESSAGE = 3000, MESSAGES_GARDES = 8;

export const fichesPour = (p: PublicAide) => FICHES_AIDE.filter((f) => f.publics.includes(p));
export const suggestionsPour = (p: PublicAide) => SUGGESTIONS[p].flatMap((id) => FICHES_AIDE.filter((f) => f.id === id).map((f) => f.question));

/* ----- Pages ouvertes à la personne ----- */

/**
 * Pages des apps de la personne, pour les liens du tchat. Les noms de sites et les compteurs n'y figurent pas :
 * cette liste est envoyée à l'IA.
 */
export function pagesAide(apps: AppModule[]): PageAide[] {
  const vues = new Map<string, PageAide>();
  for (const a of apps) for (const p of a.pages) {
    if (/^\/gestion\/\d+$/.test(p.href) || vues.has(p.href)) continue; // « GES-0001 · nom du site »
    vues.set(p.href, { titre: p.titre.replace(/ \(\d+\)$/, ""), href: p.href });
  }
  return [...vues.values()];
}

export function pageDeFiche(f: FicheAide, pages: PageAide[]): PageAide | null {
  if (!f.page) return null;
  const motif = new RegExp(`^${f.page.replace(/:id/g, "[^/]+")}$`);
  return pages.find((p) => motif.test(p.href)) ?? null;
}

/* ----- Réponses toutes prêtes ----- */

const VIDES = new Set("a ai au aux avec avoir ca ce ces cet cette comment combien dans de des dois doit donc du elle en est et etre faire fait faut il ils j je l la le les leur ma mais me mes mettre mon n ne nos notre nous on ou par pas peut peux plus pour pourquoi pouvez puis qu quand que quel quelle quelles quels qui quoi s sa se ses si son sont sur t te tu un une utiliser veux voir vos votre vous y bonjour bonsoir merci svp plait stp salut est-ce possible".split(" "));
const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe");
// « un avoir » (la facture) n'est pas le verbe « avoir », trop courant pour être cherché
const mots = (s: string) => sansAccent(s).replace(/\b(un|d|l) avoir\b/g, "avoirs").split(/[^a-z0-9]+/).filter((m) => m.length > 1 && !VIDES.has(m));
/** « facturer », « factures », « facturation » se rejoignent : même début, à la terminaison près. */
function memeMot(a: string, b: string) {
  if (a === b) return true;
  const n = Math.min(a.length, b.length);
  if (n < 4) return false;
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  return i >= 4 && i >= Math.max(a.length, b.length) * 0.6 && Math.max(a.length, b.length) - i <= 5;
}

const index = new Map(FICHES_AIDE.map((f) => [f.id, { question: mots(f.question), autres: mots(f.mots), reponse: mots(f.reponse) }]));

/** Fiches qui répondent le mieux à une question, la meilleure d'abord. Liste vide : rien d'assez proche. */
export function chercherFiches(question: string, p: PublicAide): FicheAide[] {
  const demandes = [...new Set(mots(question))].slice(0, 30);
  if (!demandes.length) return [];
  const fiches = fichesPour(p);
  const poidsDans = (m: string, f: FicheAide) => {
    const i = index.get(f.id)!, dans = (l: string[]) => l.some((x) => memeMot(m, x));
    return Math.max(dans(i.question) ? 3 : 0, dans(i.autres) ? 2.5 : 0, dans(i.reponse) ? 1 : 0);
  };
  const scores = new Map(fiches.map((f) => [f.id, 0]));
  for (const m of demandes) {
    const poids = fiches.map((f) => [f.id, poidsDans(m, f)] as const).filter(([, x]) => x > 0);
    const rarete = Math.log(1 + fiches.length / Math.max(1, poids.length)); // un mot présent partout ne départage rien
    for (const [id, x] of poids) scores.set(id, scores.get(id)! + x * rarete);
  }
  const seuil = 2.2 * Math.log(1 + fiches.length / 4);
  const classees = fiches.filter((f) => scores.get(f.id)! >= seuil).sort((a, b) => scores.get(b.id)! - scores.get(a.id)!);
  return classees.filter((f) => scores.get(f.id)! >= scores.get(classees[0].id)! * 0.55).slice(0, 3);
}

/** Réponse sans IA : la fiche la plus proche, le lien vers sa page et les autres sujets possibles. */
export function repondreAvecFiches(question: string, p: PublicAide, pages: PageAide[]): { texte: string; autres: string[] } {
  const [f, ...suite] = chercherFiches(question, p);
  if (!f) return { texte: "Je n'ai pas trouvé la réponse à cette question. Essayez avec d'autres mots, ou choisissez un de ces sujets :", autres: suggestionsPour(p) };
  const page = pageDeFiche(f, pages);
  return { texte: `**${f.question}**\n\n${f.reponse}${page ? `\n\n[Ouvrir « ${page.titre} »](${page.href})` : ""}`, autres: suite.map((x) => x.question) };
}

/* ----- Consignes de l'IA ----- */

const QUI: Record<PublicAide, string> = {
  visiteur: `un visiteur du site public de ${NOM_LOGICIEL}, souvent un futur client. Présente ce que fait le logiciel, sans promettre ce qui n'est pas dans les fiches (prix, délais, références, nouveautés)`,
  connexion: "une personne qui n'est pas encore connectée",
  equipe: "un membre de l'équipe d'une société de restauration collective (administration, direction, cuisine ou responsable de site)",
  client: "un établissement client (école, crèche, EHPAD…) qui commande ses repas",
  chauffeur: "un chauffeur-livreur, sur son téléphone : réponds très court",
  editeur: `l'éditeur du logiciel, qui gère les sociétés clientes de ${NOM_LOGICIEL}`,
};

/** Partie commune à toutes les personnes d'un même public (mise en cache par l'API). */
export function consignesAide(p: PublicAide): string {
  return `Tu réponds dans le tchat d'aide de ${NOM_LOGICIEL}, un logiciel français de gestion pour la restauration collective. Tu parles à ${QUI[p]}.

Règles :
- Réponds en français, en vouvoyant, en 2 à 6 phrases ou en étapes numérotées courtes. Commence par la réponse, sans formule d'accueil. Si on t'écrit dans une autre langue, réponds dans cette langue.
- Appuie-toi sur les fiches ci-dessous pour tout ce qui touche au logiciel. Reprends le nom exact des pages et des boutons. Si les fiches ne disent pas comment faire, dis-le simplement et indique à qui s'adresser (l'administrateur, la cuisine centrale), sans inventer de page, de bouton ni de prix.
- Tu peux aussi répondre aux questions générales de restauration collective (HACCP, allergènes, EGalim, grammages), en précisant qu'un point réglementaire ou de santé se vérifie auprès de la source officielle ou d'un professionnel. Pour un autre sujet, dis que tu es là pour le logiciel et la restauration collective.
- Tu ne vois aucune donnée : ni commandes, ni clients, ni factures, ni comptes. Si on te demande un chiffre ou une information enregistrée, explique où la lire dans le logiciel. Tu ne peux rien modifier ni transmettre un message à quelqu'un.
- Ne demande jamais de mot de passe, de code ou de donnée personnelle.
- Mise en forme : phrases simples, **gras** pour les boutons, listes si besoin. Ni titres, ni tableaux, ni images. Pour une page, fais un lien [nom de la page](adresse) en utilisant seulement les adresses données plus bas.

Fiches :

${fichesPour(p).map((f) => `## ${f.question}\n${f.reponse}`).join("\n\n")}`;
}

/** Partie propre à la personne : les pages qu'elle peut ouvrir et celle qu'elle regarde. */
export function situationAide(p: PublicAide, pages: PageAide[], ici: PageAide | null): string {
  if (p === "visiteur") return "Adresses utilisables pour les liens : #solutions (les solutions), #questions (questions fréquentes), #connexion (se connecter).";
  if (!pages.length) return "Aucune adresse n'est disponible : ne fais pas de lien.";
  return `Pages que cette personne peut ouvrir (adresses utilisables pour les liens) :\n${pages.map((x) => `- ${x.titre} : ${x.href}`).join("\n")}\nSi une page des fiches n'est pas dans cette liste, la personne n'y a pas accès pour l'instant : il faut ouvrir la gestion du site concerné, ou demander l'accès à l'administrateur.${ici ? `\nPage affichée en ce moment : ${ici.titre}.` : ""}`;
}

/** Conversation reçue du navigateur : vérifiée, raccourcie, et finissant par la question. Null si elle n'est pas utilisable. */
export function lireConversation(brut: unknown): MessageAide[] | null {
  if (!Array.isArray(brut) || !brut.length || brut.length > 200) return null;
  const messages: MessageAide[] = [];
  for (const m of brut.slice(-MESSAGES_GARDES)) {
    if (!m || typeof m !== "object" || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return null;
    const content = m.content.trim().slice(0, m.role === "user" ? LONGUEUR_QUESTION : LONGUEUR_MESSAGE);
    if (content) messages.push({ role: m.role, content });
  }
  while (messages.length && messages[0].role !== "user") messages.shift();
  return messages.at(-1)?.role === "user" ? messages : null;
}

/* ----- Limites d'usage de l'IA (chaque question a un coût) ----- */

type Compteur = { n: number; jusqua: number };
/** Compte les questions par clé sur une durée. Faux : limite atteinte, la question n'est pas comptée. */
export function creerLimites(maintenant = () => Date.now()) {
  const compteurs = new Map<string, Compteur>();
  return (regles: { cle: string; max: number; duree: number }[]) => {
    const t = maintenant();
    if (compteurs.size > 5000) for (const [k, c] of compteurs) if (c.jusqua <= t) compteurs.delete(k);
    const lus = regles.map((r) => { const c = compteurs.get(r.cle); return c && c.jusqua > t ? c : { n: 0, jusqua: t + r.duree }; });
    if (lus.some((c, i) => c.n >= regles[i].max)) return false;
    lus.forEach((c, i) => { c.n++; compteurs.set(regles[i].cle, c); });
    return true;
  };
}
