// Rédaction d'une fiche recette par l'IA (API Claude d'Anthropic).
// Rien n'est enregistré ici : la proposition est gardée en brouillon et relue avant enregistrement.
import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/lib/db";
import { reglagesIa } from "@/lib/reglages-societe";
import { ALLERGENES, COMPOSANTES, REGIMES, TEXTURES, UNITES } from "@/lib/constantes";

export const MODELE_IA = "claude-opus-5-5";
// Tarif public du modèle, en dollars par million de jetons (entrée / sortie)
const PRIX_ENTREE = 4, PRIX_SORTIE = 20;

export type IngredientIA = {
  nom: string; produitCatalogue: string | null; unite: string; famille: string;
  allergenes: string[]; tauxPerte: number; grammages: { convive: string; quantite: number }[];
};
export type FicheIA = {
  nom: string; composante: string; tauxPerte: number; dlcJours: number;
  regimes: string[]; textures: string[];
  ingredients: IngredientIA[];
  etapes: string[]; cuisson: string;
  recettesAssociees: { nom: string; composante: string; raison: string; ficheExistante: string | null }[];
  remarques: string;
};

export class ErreurIA extends Error {}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Retrouve un nom dans une liste, sans tenir compte des accents ni de la casse. */
export function retrouver(nom: string | null | undefined, noms: string[]) {
  if (!nom) return null;
  const n = norm(nom);
  return noms.find((x) => norm(x) === n) ?? null;
}
const singulier = (s: string) => norm(s).split(" ").map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m)).join(" ");
/** Rapprochement plus souple : « Bœuf à braiser (paleron) » → « Bœuf à braiser », « Carotte » → « Carottes ». */
export function rapprocher(nom: string, noms: string[]) {
  const n = singulier(nom);
  const candidats = noms.filter((x) => { const c = singulier(x); return c === n || (c.length >= 4 && (n + " ").startsWith(c + " ")); });
  return candidats.sort((a, b) => b.length - a.length)[0] ?? null;
}

function schema(convives: string[], produits: string[], recettes: string[]) {
  const chaineOuNull = (valeurs: string[]) => valeurs.length ? { anyOf: [{ type: "string", enum: valeurs }, { type: "null" }] } : { type: "null" };
  return {
    type: "object",
    additionalProperties: false,
    required: ["nom", "composante", "tauxPerte", "dlcJours", "regimes", "textures", "ingredients", "etapes", "cuisson", "recettesAssociees", "remarques"],
    properties: {
      nom: { type: "string" },
      composante: { type: "string", enum: COMPOSANTES },
      tauxPerte: { type: "number", description: "Perte de fabrication en %, appliquée en plus des grammages bruts (souvent 2 à 5)" },
      dlcJours: { type: "integer" },
      regimes: { type: "array", items: { type: "string", enum: REGIMES } },
      textures: { type: "array", items: { type: "string", enum: TEXTURES } },
      ingredients: {
        type: "array",
        items: {
          type: "object", additionalProperties: false,
          required: ["nom", "produitCatalogue", "unite", "famille", "allergenes", "tauxPerte", "grammages"],
          properties: {
            nom: { type: "string" },
            produitCatalogue: chaineOuNull(produits),
            unite: { type: "string", enum: UNITES },
            famille: { type: "string" },
            allergenes: { type: "array", items: { type: "string", enum: ALLERGENES } },
            tauxPerte: { type: "number", description: "Perte à l'épluchage ou au parage en %" },
            grammages: {
              type: "array",
              items: {
                type: "object", additionalProperties: false, required: ["convive", "quantite"],
                properties: { convive: { type: "string", enum: convives }, quantite: { type: "number" } },
              },
            },
          },
        },
      },
      etapes: { type: "array", items: { type: "string" } },
      cuisson: { type: "string" },
      recettesAssociees: {
        type: "array",
        items: {
          type: "object", additionalProperties: false, required: ["nom", "composante", "raison", "ficheExistante"],
          properties: {
            nom: { type: "string" },
            composante: { type: "string", enum: COMPOSANTES },
            raison: { type: "string" },
            ficheExistante: chaineOuNull(recettes),
          },
        },
      },
      remarques: { type: "string" },
    },
  };
}

const CONSIGNES = `Tu es chef de production et diététicien dans une cuisine centrale française de restauration collective en liaison froide (fabrication à J-1, refroidissement rapide, livraison en barquettes, remise en température sur site).
Tu rédiges des fiches techniques de fabrication à partir d'un simple intitulé.

Règles :
- Les grammages sont des quantités BRUTES par portion, telles qu'achetées (épluchage et parage compris), dans l'unité indiquée (g, ml ou pièce). Donne un grammage pour CHAQUE type de convive de la liste, en t'appuyant sur les recommandations du GEMRCN et sur les usages de la restauration collective (enfant de maternelle < élémentaire < adolescent/adulte ; personne âgée proche de l'adulte, parfois un peu moins).
- tauxPerte de chaque ingrédient = perte à l'épluchage ou au parage (ex. carotte 15 à 20 %, oignon 10 %, viande parée 0 à 5 %). Elle est déjà comprise dans le grammage brut : c'est une information pour le cuisinier.
- tauxPerte de la fiche = perte de fabrication supplémentaire (manipulation, service), en général 2 à 5 %.
- Respecte strictement le périmètre de l'intitulé. Si l'intitulé ou les précisions disent « uniquement » (ex. « Sauté de bœuf, uniquement la cuisson »), ne mets dans la fiche que ce périmètre, et propose ce qui manque (sauce, garniture) dans recettesAssociees.
- recettesAssociees : fiches qui accompagnent naturellement ce plat et qu'on fabrique à part (sauce, jus, garniture). Liste vide si rien n'est utile. Si une fiche existante convient, indique son nom exact dans ficheExistante.
- produitCatalogue : quand un produit du catalogue correspond à l'ingrédient, recopie son nom exact ; sinon null et donne un nom de produit simple et générique (ex. « Carotte fraîche », « Bœuf à braiser (paleron) »).
- Allergènes : uniquement parmi les 14 allergènes réglementaires, ceux réellement présents dans l'ingrédient.
- etapes : étapes de fabrication courtes, dans l'ordre, sans numéro au début.
- cuisson : cuisson, températures à cœur, refroidissement rapide (+63 °C à moins de +10 °C en moins de 2 h), conservation entre 0 et +3 °C, remise en température (+63 °C à cœur).
- dlcJours : durée de vie en liaison froide (en général 3, au plus 5 si validé par une étude de vieillissement).
- regimes : ceux auxquels la fiche convient réellement. textures : « Normale » et les textures modifiées réalisables.
- remarques : points d'attention en une ou deux phrases (vide si rien).
Réponds en français.`;

export async function genererFicheIA(intitule: string, precisions: string | null, parentNom: string | null) {
  const [convives, produits, recettes] = await Promise.all([
    db.typeConvive.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } }),
    db.produit.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { nom: true, uniteBase: true } }),
    db.recette.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { nom: true, composante: true } }),
  ]);
  if (!convives.length) throw new ErreurIA("Créez d'abord vos types de convives (Admin › Types de convives) : l'IA en a besoin pour les grammages.");
  const nomsConvives = convives.map((c) => c.nom);

  const contexte = [
    `Types de convives (un grammage pour chacun) : ${nomsConvives.join(", ")}.`,
    `Catalogue produits (nom — unité) :\n${produits.map((p) => `${p.nom} — ${p.uniteBase}`).join("\n") || "(vide)"}`,
    `Fiches recettes existantes (nom — composante) :\n${recettes.map((r) => `${r.nom} — ${r.composante}`).join("\n") || "(aucune)"}`,
  ].join("\n\n");
  const demande = [
    `Intitulé de la fiche : ${intitule}`,
    precisions ? `Précisions : ${precisions}` : null,
    parentNom ? `Cette fiche sera associée à la fiche « ${parentNom} » et servie avec elle.` : null,
  ].filter(Boolean).join("\n");

  // Identifiants : clé de la société (Paramètres), sinon ANTHROPIC_API_KEY du fichier .env ou connexion « ant auth login »
  const client = await clientIa(5 * 60 * 1000);
  let reponse;
  try {
    reponse = await client.beta.messages.create({
      model: MODELE_IA,
      max_tokens: 16000,
      // Si le modèle décline la demande, l'API la relance d'elle-même sur un autre modèle
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "medium",
        format: { type: "json_schema", schema: schema(nomsConvives, produits.map((p) => p.nom), recettes.map((r) => r.nom)) },
      },
      system: [{ type: "text", text: CONSIGNES }],
      messages: [{ role: "user", content: `${contexte}\n\n${demande}` }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new ErreurIA("La clé de l'API Claude est refusée : vérifiez la clé dans Administration › Paramètres (ou ANTHROPIC_API_KEY dans le fichier .env).");
    if (e instanceof Anthropic.PermissionDeniedError) throw new ErreurIA("Le compte Anthropic n'a pas accès à ce modèle ou n'a plus de crédit.");
    if (e instanceof Anthropic.RateLimitError) throw new ErreurIA("Trop de demandes en même temps à l'IA : réessayez dans une minute.");
    if (e instanceof Anthropic.APIConnectionError) throw new ErreurIA("Impossible de joindre l'API Claude (connexion Internet ?).");
    if (e instanceof Anthropic.APIError) throw new ErreurIA(`L'API Claude a répondu une erreur (${e.status ?? "?"}) : ${e.message}`);
    if (e instanceof Error && /api ?key|auth/i.test(e.message)) {
      throw new ErreurIA("L'IA n'est pas encore branchée : ajoutez la clé de l'API Claude dans Administration › Paramètres › Assistant IA.");
    }
    throw e;
  }

  const u = reponse.usage;
  const entree = u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  const coutUsd = (entree * PRIX_ENTREE + u.output_tokens * PRIX_SORTIE) / 1_000_000;

  if (reponse.stop_reason === "refusal") throw new ErreurIA("L'IA a refusé de rédiger cette fiche. Reformulez l'intitulé.");
  if (reponse.stop_reason === "max_tokens") throw new ErreurIA("La fiche était trop longue et a été coupée. Précisez ou simplifiez l'intitulé.");
  const texte = reponse.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  let fiche: FicheIA;
  try { fiche = JSON.parse(texte); } catch { throw new ErreurIA("La réponse de l'IA est illisible. Relancez la génération."); }

  return { fiche: nettoyer(fiche, nomsConvives, produits.map((p) => p.nom), recettes.map((r) => r.nom)), coutUsd };
}

/** Contrôle la proposition : valeurs plausibles, noms ramenés au catalogue. */
export function nettoyer(f: FicheIA, convives: string[], produits: string[], recettes: string[]): FicheIA {
  const pct = (x: unknown) => Math.min(80, Math.max(0, Number(x) || 0));
  return {
    nom: String(f.nom || "").trim(),
    composante: COMPOSANTES.includes(f.composante) ? f.composante : "Plat",
    tauxPerte: pct(f.tauxPerte),
    dlcJours: Math.min(10, Math.max(1, Math.round(Number(f.dlcJours) || 3))),
    regimes: (f.regimes ?? []).filter((x) => REGIMES.includes(x)),
    textures: (f.textures ?? []).filter((x) => TEXTURES.includes(x)).length ? f.textures.filter((x) => TEXTURES.includes(x)) : ["Normale"],
    ingredients: (f.ingredients ?? []).map((i) => ({
      nom: String(i.nom || "").trim(),
      produitCatalogue: retrouver(i.produitCatalogue, produits) ?? retrouver(i.nom, produits) ?? rapprocher(i.nom, produits),
      unite: UNITES.includes(i.unite) ? i.unite : "g",
      famille: String(i.famille || ""),
      allergenes: (i.allergenes ?? []).filter((x) => ALLERGENES.includes(x)),
      tauxPerte: pct(i.tauxPerte),
      grammages: (i.grammages ?? [])
        .map((g) => ({ convive: retrouver(g.convive, convives) ?? "", quantite: Math.max(0, Math.round((Number(g.quantite) || 0) * 10) / 10) }))
        .filter((g) => g.convive),
    })).filter((i) => i.nom),
    etapes: (f.etapes ?? []).map((e) => String(e).replace(/^\s*\d+[.)-]\s*/, "").trim()).filter(Boolean),
    cuisson: String(f.cuisson || ""),
    recettesAssociees: (f.recettesAssociees ?? []).map((r) => ({
      nom: String(r.nom || "").trim(),
      composante: COMPOSANTES.includes(r.composante) ? r.composante : "Plat",
      raison: String(r.raison || ""),
      ficheExistante: retrouver(r.ficheExistante, recettes) ?? retrouver(r.nom, recettes),
    })).filter((r) => r.nom),
    remarques: String(f.remarques || ""),
  };
}

/** L'IA est-elle branchée ? (clé de la société, clé dans .env ou connexion « ant auth login » sur ce Mac) */
export async function iaConfiguree() {
  return (await reglagesIa())?.mode ?? null;
}

/** Client de l'API Claude avec les identifiants de la société. */
export async function clientIa(timeout: number) {
  const source = await reglagesIa();
  if (!source) throw new ErreurIA("L'IA n'est pas encore branchée : ajoutez la clé de l'API Claude dans Administration › Paramètres › Assistant IA.");
  return new Anthropic({ ...(source.mode === "cle" && source.apiKey ? { apiKey: source.apiKey } : {}), maxRetries: 2, timeout });
}
