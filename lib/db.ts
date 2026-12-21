import { AsyncLocalStorage } from "node:async_hooks";
import { PrismaClient } from "@prisma/client";
import { multiSocietes } from "./hote";
import { clientPour, etatAdresse, deconnecterSocietes } from "./societes";

const g = globalThis as unknown as { prisma?: PrismaClient; surchargeBase?: AsyncLocalStorage<PrismaClient> };

/** Base de l'installation classique (DATABASE_URL). */
export const dbParDefaut = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prisma = dbParDefaut;

// ---------- Plusieurs sociétés : chaque requête travaille dans la base de la société de son adresse ----------

const surcharge = (g.surchargeBase ??= new AsyncLocalStorage<PrismaClient>());

/** Exécute fn sur la base d'une société donnée (scripts, tâches planifiées, espace éditeur). */
export const avecBase = <T,>(client: PrismaClient, fn: () => T) => surcharge.run(client, fn);

export class SocieteIndisponible extends Error {}

async function baseCourante(): Promise<PrismaClient> {
  const forcee = surcharge.getStore();
  if (forcee) return forcee;
  const e = await etatAdresse();
  if (e.type === "societe") return clientPour(e.societe.urlBase);
  if (e.type === "suspendue") throw new SocieteIndisponible(`L'accès de ${e.societe.nom} est suspendu.`);
  throw new SocieteIndisponible("Cette adresse ne correspond à aucune société.");
}

type Appel = (c: PrismaClient) => Promise<unknown>;
const DIFFERE = Symbol("appelDiffere");

// Comme une requête Prisma : rien ne part tant qu'on n'attend pas le résultat (await), ce qui permet
// de la rejouer telle quelle dans un $transaction([...]) sur la bonne base.
function differe(appel: Appel) {
  let p: Promise<unknown> | undefined;
  const lancer = () => (p ??= baseCourante().then(appel));
  return {
    [DIFFERE]: appel,
    then: (ok?: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => lancer().then(ok, ko),
    catch: (ko?: (e: unknown) => unknown) => lancer().catch(ko),
    finally: (f?: () => void) => lancer().finally(f),
    [Symbol.toStringTag]: "PrismaPromise",
  };
}

function modele(nom: string) {
  return new Proxy({}, {
    get(_, methode) {
      if (typeof methode !== "string" || methode === "then") return undefined;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (...args: unknown[]) => differe((c) => (c as any)[nom][methode](...args));
    },
  });
}

const modeles = new Map<string, object>();

function aiguilleur(): PrismaClient {
  return new Proxy({} as PrismaClient, {
    get(_, cle) {
      if (typeof cle !== "string" || cle === "then") return undefined;
      if (cle === "$transaction") {
        return (arg: unknown, options?: unknown) => baseCourante().then((c) => Array.isArray(arg)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ? c.$transaction(arg.map((r) => (r?.[DIFFERE] ? r[DIFFERE](c) : r)) as any, options as any)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          : c.$transaction(arg as any, options as any));
      }
      if (cle === "$disconnect") return () => Promise.all([dbParDefaut.$disconnect(), deconnecterSocietes()]).then(() => undefined);
      if (cle === "$connect") return () => baseCourante().then((c) => c.$connect());
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (cle.startsWith("$")) return (...args: unknown[]) => differe((c) => (c as any)[cle](...args));
      let m = modeles.get(cle);
      if (!m) modeles.set(cle, (m = modele(cle)));
      return m;
    },
  });
}

/**
 * Accès à la base. Installation classique : la base DATABASE_URL.
 * Plusieurs sociétés (EDITEUR_DATABASE_URL renseigné) : la base de la société dont l'adresse est ouverte.
 */
export const db: PrismaClient = multiSocietes() ? aiguilleur() : dbParDefaut;
