// Espace éditeur (vous, qui vendez l'application) : connexion et outils sur les bases des sociétés.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { empreinteJeton, hacherMotDePasse, verifierMotDePasse } from "./auth";
import { registre, preparerRegistre, listerSocietes, type Societe } from "./societes";

const COOKIE = "session_editeur";
const DUREE_JOURS = 7;

export async function compteEditeur() {
  await preparerRegistre();
  const r = await registre().$queryRawUnsafe<{ email: string; motDePasse: string }[]>(`SELECT "email", "motDePasse" FROM "Editeur" WHERE "id" = 1`);
  return r[0] ?? null;
}

/** Enregistre (ou remplace) l'identifiant et le mot de passe de l'éditeur. */
export async function definirCompteEditeur(email: string, motDePasse: string) {
  await preparerRegistre();
  const h = await hacherMotDePasse(motDePasse);
  await registre().$executeRawUnsafe(
    `INSERT INTO "Editeur" ("id", "email", "motDePasse") VALUES (1, $1, $2) ON CONFLICT ("id") DO UPDATE SET "email" = $1, "motDePasse" = $2`,
    email.toLowerCase(), h,
  );
  await registre().$executeRawUnsafe(`DELETE FROM "SessionEditeur"`);
}

export async function connecterEditeur(email: string, motDePasse: string) {
  const c = await compteEditeur();
  if (!c || c.email !== email.toLowerCase() || !(await verifierMotDePasse(motDePasse, c.motDePasse))) return false;
  const jeton = randomBytes(32).toString("base64url");
  const expireLe = new Date(Date.now() + DUREE_JOURS * 86400000);
  await registre().$executeRawUnsafe(`INSERT INTO "SessionEditeur" ("id", "expireLe") VALUES ($1, $2)`, empreinteJeton(jeton), expireLe);
  (await cookies()).set(COOKIE, jeton, {
    httpOnly: true, sameSite: "lax", path: "/", expires: expireLe,
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_NON_SECURISE !== "1",
  });
  return true;
}

export async function deconnecterEditeur() {
  const c = await cookies();
  const jeton = c.get(COOKIE)?.value;
  if (jeton) await registre().$executeRawUnsafe(`DELETE FROM "SessionEditeur" WHERE "id" = $1`, empreinteJeton(jeton));
  c.delete(COOKIE);
}

export async function editeurConnecte() {
  const jeton = (await cookies()).get(COOKIE)?.value;
  if (!jeton) return false;
  await preparerRegistre();
  const r = await registre().$queryRawUnsafe<{ id: string }[]>(`SELECT "id" FROM "SessionEditeur" WHERE "id" = $1 AND "expireLe" > now()`, empreinteJeton(jeton));
  return r.length > 0;
}

export async function exigerEditeur() {
  if (!(await editeurConnecte())) redirect("/editeur/connexion");
}

/** Applique les migrations (création ou mise à jour des tables) à la base d'une société. */
export function migrerBase(urlBase: string): Promise<string> {
  const prisma = join(process.cwd(), "node_modules", "prisma", "build", "index.js");
  return new Promise((ok, ko) => {
    execFile(process.execPath, [prisma, "migrate", "deploy"], { cwd: process.cwd(), env: { ...process.env, DATABASE_URL: urlBase }, timeout: 5 * 60 * 1000 }, (e, stdout, stderr) => {
      if (e) ko(new Error((stderr || stdout || e.message).trim().split("\n").slice(-6).join("\n")));
      else ok(stdout);
    });
  });
}

/** Met à jour les tables de toutes les sociétés, une par une. */
export async function migrerToutesLesBases() {
  const resultats: { societe: Societe; ok: boolean; message: string }[] = [];
  for (const s of await listerSocietes(true)) {
    try { await migrerBase(s.urlBase); resultats.push({ societe: s, ok: true, message: "À jour" }); }
    catch (e) { resultats.push({ societe: s, ok: false, message: e instanceof Error ? e.message : String(e) }); }
  }
  return resultats;
}
