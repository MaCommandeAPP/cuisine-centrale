// Espace éditeur (vous, qui vendez l'application) : connexion et outils sur les bases des sociétés.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { empreinteJeton, hacherMotDePasse, verifierMotDePasse } from "./auth";
import { nouveauSecret, pasDuCode } from "./totp";
import { registre, preparerRegistre, listerSocietes, type Societe } from "./societes";

const COOKIE = "session_editeur";
const DUREE_JOURS = 7;

export async function compteEditeur() {
  await preparerRegistre();
  const r = await registre().$queryRawUnsafe<{ email: string; motDePasse: string; secretCode: string | null; secretEnAttente: string | null; dernierPas: bigint }[]>(`SELECT "email", "motDePasse", "secretCode", "secretEnAttente", "dernierPas" FROM "Editeur" WHERE "id" = 1`);
  return r[0] ?? null;
}

/** Enregistre (ou remplace) l'identifiant et le mot de passe de l'éditeur. */
export async function definirCompteEditeur(email: string, motDePasse: string) {
  await preparerRegistre();
  const h = await hacherMotDePasse(motDePasse);
  await registre().$executeRawUnsafe(
    `INSERT INTO "Editeur" ("id", "email", "motDePasse") VALUES (1, $1, $2) ON CONFLICT ("id") DO UPDATE SET "email" = $1, "motDePasse" = $2, "secretCode" = NULL, "secretEnAttente" = NULL, "dernierPas" = 0`,
    email.toLowerCase(), h,
  );
  await registre().$executeRawUnsafe(`DELETE FROM "SessionEditeur"`);
}

export async function connecterEditeur(email: string, motDePasse: string, code = "") {
  const c = await compteEditeur();
  if (!c || c.email !== email.toLowerCase() || !(await verifierMotDePasse(motDePasse, c.motDePasse))) return false;
  if (c.secretCode && !(await consommerCode(c.secretCode, code, c.dernierPas))) return false;
  const jeton = randomBytes(32).toString("base64url");
  const expireLe = new Date(Date.now() + DUREE_JOURS * 86400000);
  await registre().$executeRawUnsafe(`INSERT INTO "SessionEditeur" ("id", "expireLe") VALUES ($1, $2)`, empreinteJeton(jeton), expireLe);
  (await cookies()).set(COOKIE, jeton, {
    httpOnly: true, sameSite: "lax", path: "/", expires: expireLe,
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_NON_SECURISE !== "1",
  });
  return true;
}

/** Vérifie le code du téléphone et le marque comme utilisé (une seule fois, même si deux demandes arrivent ensemble). */
async function consommerCode(secret: string, code: string, dernierPas: bigint) {
  const pas = pasDuCode(secret, code, Number(dernierPas));
  if (pas === null) return false;
  return (await registre().$executeRawUnsafe(`UPDATE "Editeur" SET "dernierPas" = $1 WHERE "id" = 1 AND "dernierPas" < $1`, pas)) === 1;
}

/** Prépare un nouveau secret, actif seulement après confirmation par un premier code. */
export async function preparerCode() {
  await preparerRegistre();
  await registre().$executeRawUnsafe(`UPDATE "Editeur" SET "secretEnAttente" = $1, "dernierPas" = 0 WHERE "id" = 1 AND "secretCode" IS NULL`, nouveauSecret());
}

export async function activerCode(code: string) {
  const c = await compteEditeur();
  if (!c?.secretEnAttente || !(await consommerCode(c.secretEnAttente, code, c.dernierPas))) return false;
  await registre().$executeRawUnsafe(`UPDATE "Editeur" SET "secretCode" = "secretEnAttente", "secretEnAttente" = NULL WHERE "id" = 1`);
  // Les autres appareils déjà connectés devront repasser par le code
  const jeton = (await cookies()).get(COOKIE)?.value ?? "";
  await registre().$executeRawUnsafe(`DELETE FROM "SessionEditeur" WHERE "id" <> $1`, empreinteJeton(jeton));
  return true;
}

export async function desactiverCode(code: string) {
  const c = await compteEditeur();
  if (!c?.secretCode || !(await consommerCode(c.secretCode, code, c.dernierPas))) return false;
  await registre().$executeRawUnsafe(`UPDATE "Editeur" SET "secretCode" = NULL WHERE "id" = 1`);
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
