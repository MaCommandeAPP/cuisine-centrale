// Tchat d'aide, côté serveur : à qui l'on parle, quelles pages lui sont ouvertes, et la réponse de l'IA.
// Rien de ce qui est enregistré dans une société n'est lu pour répondre : l'IA reçoit les fiches d'aide, les noms des pages et la conversation.
import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { consignesAide, creerLimites, pagesAide, situationAide, type PageAide } from "./aide";
import type { PublicAide } from "./aide-fiches";
import type { MessageAide } from "./aide-messages";
import { trouverPage, type AppModule } from "./apps";
import { utilisateurConnecte } from "./auth";
import { gestionActive } from "./contexte";
import { db } from "./db";
import { editeurConnecte } from "./editeur";
import { espaceAdministration, espaceCourant, espaceEquipe, espaceGestion } from "./espaces";
import { clientIa, iaConfiguree, MODELE_IA } from "./ia-recettes";
import { etatAdresse } from "./societes";

export type InterlocuteurAide = {
  public: PublicAide;
  /** Change avec la personne : le navigateur efface alors la conversation précédente (poste partagé) */
  profil: string;
  /** Clé de comptage des questions posées à l'IA. Vide : jamais d'IA */
  compte: string;
  societe: string;
  ia: boolean;
  apps: () => Promise<AppModule[]>;
};

const HEURE = 3600_000, JOUR = 24 * HEURE;
const g = globalThis as unknown as { limitesAide?: ReturnType<typeof creerLimites> };
const limites = (g.limitesAide ??= creerLimites());

const empreinte = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 16);
const menuEditeur: AppModule[] = [{ cle: "editeur", titre: "Espace éditeur", icone: "", detail: "", pages: [["/editeur", "Sociétés"], ["/editeur/nouvelle", "Nouvelle société"], ["/editeur/mise-a-jour", "Mise à jour"], ["/editeur/securite", "Sécurité"]].map(([href, titre]) => ({ href, titre, icone: "" })) }];
const cleEditeur = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

/** Adresse du visiteur : la dernière de la liste est celle vue par le serveur frontal, les autres peuvent être inventées. */
const adresseIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "inconnue";

/** La personne qui écrit, d'après l'adresse ouverte et sa session. Null : pas de tchat à cet endroit. */
export async function interlocuteur(req: Request): Promise<InterlocuteurAide | null> {
  const etat = await etatAdresse();
  if (etat.type === "inconnue" || etat.type === "suspendue") return null;
  if (etat.type === "racine") return { public: "visiteur", profil: "visiteur", compte: `ip:${empreinte(adresseIp(req))}`, societe: "site", ia: cleEditeur(), apps: async () => [] };
  if (etat.type === "editeur") return (await editeurConnecte()) ? { public: "editeur", profil: "editeur", compte: "editeur", societe: "editeur", ia: cleEditeur(), apps: async () => menuEditeur } : null;

  const societe = etat.type === "societe" ? `societe:${etat.societe.id}` : "societe";
  const u = await utilisateurConnecte();
  // Sans connexion, réponses toutes prêtes seulement : un inconnu ne doit pas pouvoir dépenser le crédit de la société
  if (!u) return { public: "connexion", profil: "connexion", compte: "", societe, ia: false, apps: async () => [] };
  const [mode, reglages] = await Promise.all([iaConfiguree(), db.parametres.findUnique({ where: { id: 1 }, select: { aideIa: true } })]);
  const commun = { profil: empreinte(`${societe}/${u.id}`), compte: `${societe}/${u.id}`, societe, ia: Boolean(mode) && reglages?.aideIa !== false };
  const page = (href: string, titre: string) => async (): Promise<AppModule[]> => [{ cle: "", titre, icone: "", detail: "", pages: [{ href, titre, icone: "" }] }];
  if (u.role === "ETABLISSEMENT") return { ...commun, public: "client", apps: page("/client", "Vos commandes") };
  if (u.role === "CHAUFFEUR") return { ...commun, public: "chauffeur", apps: page("/chauffeur", "Mes tournées") };
  return {
    ...commun, public: "equipe",
    apps: async () => {
      if (u.role !== "ADMIN") return (await espaceCourant(u)).apps;
      const site = await gestionActive(u);
      const espaces = await Promise.all([espaceAdministration(u), site ? espaceGestion(u, site) : espaceEquipe(u)]);
      return espaces.flatMap((e) => e.apps);
    },
  };
}

/** Pages ouvertes à la personne, et celle qu'elle regarde. */
export async function pagesOuvertes(i: InterlocuteurAide, chemin: string): Promise<{ pages: PageAide[]; ici: PageAide | null }> {
  const apps = await i.apps(), pages = pagesAide(apps), href = trouverPage(apps, chemin)?.page.href;
  return { pages, ici: pages.find((p) => p.href === href) ?? null };
}

/** Une question à l'IA de plus ? Au-delà des limites, le tchat continue avec les fiches d'aide. */
export function questionAutorisee(i: InterlocuteurAide) {
  if (!i.ia || !i.compte) return false;
  const visiteur = i.public === "visiteur";
  return limites([
    { cle: `h/${i.compte}`, max: visiteur ? 15 : 40, duree: HEURE },
    { cle: `j/${i.societe}`, max: visiteur ? 200 : 400, duree: JOUR },
  ]);
}

/**
 * Réponse de l'IA, au fil de l'écriture. Attend le premier mot avant de rendre la main :
 * null si l'IA n'a pas pu commencer (clé refusée, plus de crédit, panne), et l'appelant répond avec les fiches.
 */
export async function repondreAvecIA(i: InterlocuteurAide, messages: MessageAide[], pages: PageAide[], ici: PageAide | null, signal: AbortSignal): Promise<ReadableStream<Uint8Array> | null> {
  const noter = (e: unknown) => { if (!signal.aborted) console.error("Tchat d'aide : l'IA n'a pas répondu.", e instanceof Anthropic.APIError ? `${e.name} ${e.status ?? ""}` : e instanceof Error ? e.name : ""); };
  try {
    // Site public et espace éditeur : pas de société, donc la clé de l'éditeur (.env)
    const client = i.public === "visiteur" || i.public === "editeur" ? new Anthropic({ maxRetries: 1, timeout: 60_000 }) : (await clientIa(60_000)).withOptions({ maxRetries: 1 });
    const flux = client.beta.messages.stream({
      model: MODELE_IA,
      max_tokens: 3000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [
        { type: "text", text: consignesAide(i.public), cache_control: { type: "ephemeral" } },
        { type: "text", text: situationAide(i.public, pages, ici) },
      ],
      messages,
    }, { signal });
    const morceaux = (async function* () {
      for await (const e of flux) {
        if (e.type === "content_block_delta" && e.delta.type === "text_delta") yield e.delta.text;
        else if (e.type === "message_delta" && e.delta.stop_reason === "max_tokens") yield " (réponse coupée, trop longue)";
      }
    })();
    const premier = await morceaux.next();
    if (premier.done) return null;
    const encodeur = new TextEncoder();
    let debut: string | null = premier.value;
    return new ReadableStream<Uint8Array>({
      async pull(c) {
        if (debut !== null) { c.enqueue(encodeur.encode(debut)); debut = null; return; }
        try {
          const m = await morceaux.next();
          if (m.done) c.close(); else c.enqueue(encodeur.encode(m.value));
        } catch (e) {
          noter(e);
          c.enqueue(encodeur.encode("\n\nLa réponse a été interrompue. Reposez votre question."));
          c.close();
        }
      },
      cancel() { flux.abort(); },
    });
  } catch (e) {
    noter(e);
    return null;
  }
}
