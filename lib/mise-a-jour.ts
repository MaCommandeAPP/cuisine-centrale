// Infos de version et demande de mise à jour (bouton Admin › Mise à jour)
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const run = promisify(execFile);
const RACINE = process.cwd();
const DOSSIER = join(RACINE, ".maj");

async function git(...args: string[]) {
  const { stdout } = await run("git", args, { cwd: RACINE, timeout: 30000 });
  return stdout.trim();
}

export type EtatMaj = {
  etat?: "en_cours" | "ok" | "erreur"; etape?: string | null; debut?: string; fin?: string | null; erreur?: string | null;
  versionAvant?: string; versionApres?: string | null; redemarrage?: "en_cours" | "fait" | "manuel"; maj?: string;
};

export async function versionActuelle() {
  try {
    const [h, date, titre] = (await git("log", "-1", "--format=%h%x1f%cI%x1f%s")).split("\x1f");
    return { hash: h, date: new Date(date), titre };
  } catch { return null; }
}

/** Interroge GitHub : nouveautés disponibles (titres des changements). */
export async function nouveautes() {
  try {
    await git("fetch", "--quiet");
    const log = await git("log", "HEAD..@{u}", "--format=%h%x1f%cI%x1f%s");
    return { ok: true as const, liste: log ? log.split("\n").map((l) => { const [hash, date, titre] = l.split("\x1f"); return { hash, date: new Date(date), titre }; }) : [] };
  } catch (e) {
    return { ok: false as const, erreur: e instanceof Error ? e.message.split("\n")[0] : String(e), liste: [] };
  }
}

export async function lireEtatMaj(): Promise<EtatMaj | null> {
  try { return JSON.parse(await readFile(join(DOSSIER, "etat.json"), "utf8")); } catch { return null; }
}
export async function lireJournal() {
  try { const t = await readFile(join(DOSSIER, "journal.log"), "utf8"); return t.length > 20000 ? "…" + t.slice(-20000) : t; } catch { return ""; }
}

export const superviseur = () => process.env.CUISINE_SUPERVISEUR === "1";

/** Lance la mise à jour : par le lanceur (redémarrage automatique) ou, à défaut, en arrière-plan. */
export async function lancerMiseAJour() {
  await mkdir(DOSSIER, { recursive: true });
  const e = await lireEtatMaj();
  if (e?.etat === "en_cours" && e.maj && Date.now() - new Date(e.maj).getTime() < 10 * 60 * 1000) return "deja";
  await writeFile(join(DOSSIER, "etat.json"), JSON.stringify({ etat: "en_cours", etape: "Démarrage", debut: new Date().toISOString(), maj: new Date().toISOString() }));
  if (superviseur()) {
    await writeFile(join(DOSSIER, "demande"), new Date().toISOString());
  } else {
    // Sans le lanceur, on ne recompile pas pendant que l'application tourne : il faudra la relancer.
    const p = spawn(process.execPath, [join(RACINE, "scripts", "mise-a-jour.mjs")], { cwd: RACINE, detached: true, stdio: "ignore", env: process.env });
    p.unref();
  }
  return "lancee";
}
