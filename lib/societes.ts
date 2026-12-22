// Registre des sociétés clientes (mode « plusieurs sociétés ») : une base de données par société, même application pour toutes.
// Le registre vit dans une base à part (EDITEUR_DATABASE_URL), réservée à l'éditeur du logiciel.
import { PrismaClient } from "@prisma/client";
import { analyserHote, multiSocietes, SOUS_DOMAINE_EDITEUR, type Hote } from "./hote";

export type StatutSociete = "ACTIVE" | "SUSPENDUE";

export type Societe = {
  id: number;
  identifiant: string; // début de l'adresse : <identifiant>.<domaine principal>
  nom: string;
  urlBase: string; // adresse de sa base PostgreSQL
  domaine: string | null; // domaine propre facultatif (ex. commandes.dupont.fr)
  statut: StatutSociete;
  contactNom: string | null;
  contactEmail: string | null;
  telephone: string | null;
  finAbonnement: Date | null;
  modules: string[] | null; // modules vendus (null : tous)
  reglagesEditeur: boolean; // peut utiliser le SMTP et la clé IA de l'éditeur (fichier .env) faute des siens
  notes: string | null;
  creeLe: Date;
  majLe: Date;
};

const g = globalThis as unknown as {
  registre?: PrismaClient;
  registrePret?: Promise<void>;
  clientsSocietes?: Map<string, PrismaClient>;
  cacheSocietes?: { lu: number; liste: Societe[] };
};

/** Connexion à la base du registre (éditeur). */
export function registre(): PrismaClient {
  if (!multiSocietes()) throw new Error("Mode plusieurs sociétés inactif : EDITEUR_DATABASE_URL absent du fichier .env.");
  g.registre ??= new PrismaClient({ datasourceUrl: process.env.EDITEUR_DATABASE_URL });
  return g.registre;
}

/** Crée les tables du registre si besoin (une fois par lancement). */
export function preparerRegistre(): Promise<void> {
  g.registrePret ??= (async () => {
    const r = registre();
    await r.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "Societe" (
      "id" SERIAL PRIMARY KEY,
      "identifiant" TEXT NOT NULL UNIQUE,
      "nom" TEXT NOT NULL,
      "urlBase" TEXT NOT NULL,
      "domaine" TEXT UNIQUE,
      "statut" TEXT NOT NULL DEFAULT 'ACTIVE',
      "contactNom" TEXT,
      "contactEmail" TEXT,
      "telephone" TEXT,
      "finAbonnement" DATE,
      "reglagesEditeur" BOOLEAN NOT NULL DEFAULT false,
      "notes" TEXT,
      "creeLe" TIMESTAMPTZ NOT NULL DEFAULT now(),
      "majLe" TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    await r.$executeRawUnsafe(`ALTER TABLE "Societe" ADD COLUMN IF NOT EXISTS "modules" TEXT[]`);
    await r.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "Editeur" ("id" INT PRIMARY KEY, "email" TEXT NOT NULL, "motDePasse" TEXT NOT NULL)`);
    await r.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "SessionEditeur" ("id" TEXT PRIMARY KEY, "expireLe" TIMESTAMPTZ NOT NULL)`);
    // Code à 6 chiffres du téléphone : secret actif, secret en cours d'activation, dernier code utilisé
    await r.$executeRawUnsafe(`ALTER TABLE "Editeur" ADD COLUMN IF NOT EXISTS "secretCode" TEXT, ADD COLUMN IF NOT EXISTS "secretEnAttente" TEXT, ADD COLUMN IF NOT EXISTS "dernierPas" BIGINT NOT NULL DEFAULT 0`);
  })().catch((e) => { g.registrePret = undefined; throw e; });
  return g.registrePret;
}

const DUREE_CACHE = 15_000;

/** Toutes les sociétés (mémorisées 15 s : la résolution de l'adresse est faite à chaque accès à la base). */
export async function listerSocietes(frais = false): Promise<Societe[]> {
  const c = g.cacheSocietes;
  if (!frais && c && Date.now() - c.lu < DUREE_CACHE) return c.liste;
  await preparerRegistre();
  const liste = await registre().$queryRawUnsafe<Societe[]>(`SELECT * FROM "Societe" ORDER BY "nom"`);
  g.cacheSocietes = { lu: Date.now(), liste };
  return liste;
}
export const oublierCacheSocietes = () => { g.cacheSocietes = undefined; };

export async function societeParId(id: number) {
  return (await listerSocietes(true)).find((s) => s.id === id) ?? null;
}

/** Société correspondant à une adresse (sous-domaine ou domaine propre). */
export async function societePourHote(h: Hote): Promise<Societe | null> {
  if (h.type !== "sous-domaine" && h.type !== "domaine") return null;
  const liste = await listerSocietes();
  return h.type === "sous-domaine"
    ? liste.find((s) => s.identifiant === h.identifiant) ?? null
    : liste.find((s) => s.domaine === h.domaine) ?? null;
}

/** Client Prisma de la base d'une société (un par base, gardé en mémoire ; 5 connexions au plus par société). */
export function clientPour(urlBase: string): PrismaClient {
  g.clientsSocietes ??= new Map();
  let c = g.clientsSocietes.get(urlBase);
  if (!c) {
    const u = new URL(urlBase);
    if (!u.searchParams.has("connection_limit")) u.searchParams.set("connection_limit", "5");
    c = new PrismaClient({ datasourceUrl: u.toString() });
    g.clientsSocietes.set(urlBase, c);
  }
  return c;
}

export async function deconnecterSocietes() {
  await Promise.all([...(g.clientsSocietes?.values() ?? [])].map((c) => c.$disconnect()));
  await g.registre?.$disconnect();
}

export type EtatAdresse =
  | { type: "mono" } // une seule société (installation classique)
  | { type: "editeur" }
  | { type: "racine" }
  | { type: "inconnue"; hote: string }
  | { type: "suspendue"; societe: Societe }
  | { type: "societe"; societe: Societe };

/** Hôte de la requête en cours (null hors requête : scripts, tâches planifiées). */
export async function hoteRequete(): Promise<string | null> {
  try {
    const { headers } = await import("next/headers");
    const h = await headers();
    // x-forwarded-host : posé par un serveur frontal (nginx, Caddy) et par Next lui-même quand il rend la page
    // de destination d'une action. Il ne donne pas plus de droits que d'ouvrir l'adresse de la société directement.
    return (h.get("x-forwarded-host") ?? h.get("host"))?.split(",")[0].trim() ?? null;
  } catch (e) {
    // Hors requête (script, tâche planifiée) : pas d'adresse. Toute autre erreur (dont le signal « page dynamique »
    // de Next pendant la compilation) doit remonter.
    if (e instanceof Error && e.message.includes("outside a request scope")) return null;
    throw e;
  }
}

/** Ce que désigne l'adresse de la requête en cours. */
export async function etatAdresse(): Promise<EtatAdresse> {
  if (!multiSocietes()) return { type: "mono" };
  const hote = await hoteRequete();
  const h = analyserHote(hote);
  if (h.type === "editeur") return { type: "editeur" };
  if (h.type === "racine") return { type: "racine" };
  const s = await societePourHote(h);
  if (!s) return { type: "inconnue", hote: String(hote ?? "") };
  return s.statut === "ACTIVE" ? { type: "societe", societe: s } : { type: "suspendue", societe: s };
}

/** Société de la requête en cours (null en installation classique ou hors d'une adresse de société). */
export async function societeCourante(): Promise<Societe | null> {
  const e = await etatAdresse();
  return e.type === "societe" ? e.societe : null;
}

/** Adresse de la base d'une nouvelle société : même serveur PostgreSQL que la base modèle, base « cc_<identifiant> ». */
export function urlNouvelleBase(identifiant: string) {
  const modele = process.env.SOCIETES_DATABASE_URL || process.env.DATABASE_URL || process.env.EDITEUR_DATABASE_URL;
  if (!modele) throw new Error("DATABASE_URL absent du fichier .env.");
  const u = new URL(modele);
  const nomBase = `cc_${identifiant.replace(/-/g, "_")}`;
  u.pathname = `/${nomBase}`;
  return { url: u.toString(), nomBase };
}

/** Adresse web d'une société, sur le modèle de l'adresse ouverte, espace éditeur ou site (même protocole et même port). */
export function adresseSociete(s: Pick<Societe, "identifiant" | "domaine">, hoteOuvert: string | null, proto = "https") {
  const port = (hoteOuvert ?? "").match(/:\d+$/)?.[0] ?? "";
  if (s.domaine) return `${proto}://${s.domaine}${port}`;
  const base = (hoteOuvert ?? "").replace(/:\d+$/, "").replace(/^(editeur|www)\./, "");
  return `${proto}://${s.identifiant}.${base || process.env.DOMAINE_PRINCIPAL || "localhost"}${port}`;
}

/** Adresse web d'une société d'après la requête en cours (depuis l'espace éditeur ou le site). */
export async function adresseWeb(s: Pick<Societe, "identifiant" | "domaine">) {
  const { headers } = await import("next/headers");
  const h = await headers();
  const hote = await hoteRequete();
  const proto = h.get("x-forwarded-proto") ?? (/(^|\.)localhost(:\d+)?$|^127\./.test(hote ?? "") ? "http" : "https");
  return adresseSociete(s, hote, proto);
}

/** Adresse de l'espace éditeur (le créateur du logiciel) d'après la requête en cours. */
export const adresseEditeur = () => adresseWeb({ identifiant: SOUS_DOMAINE_EDITEUR, domaine: null });
