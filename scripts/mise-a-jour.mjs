// Mise à jour de l'application : récupère la nouvelle version sur GitHub, installe, met la base à jour.
// Utilisé par le bouton « Mise à jour » (Admin) et par « npm run demarrer ».
// L'avancement est écrit dans .maj/etat.json et le détail dans .maj/journal.log.
import { spawn, execSync } from "node:child_process";
import { mkdirSync, writeFileSync, appendFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
export const DOSSIER = join(RACINE, ".maj");
const ETAT = join(DOSSIER, "etat.json");
const JOURNAL = join(DOSSIER, "journal.log");

export function lireEtat() {
  try { return JSON.parse(readFileSync(ETAT, "utf8")); } catch { return null; }
}
export function ecrireEtat(e) {
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(ETAT, JSON.stringify({ ...(lireEtat() ?? {}), ...e, maj: new Date().toISOString() }));
}
const journal = (t) => { mkdirSync(DOSSIER, { recursive: true }); appendFileSync(JOURNAL, t); };
// Mode plusieurs sociétés : EDITEUR_DATABASE_URL dans l'environnement ou dans le fichier .env
const plusieursSocietes = () => {
  if (process.env.EDITEUR_DATABASE_URL) return true;
  try { return /^\s*EDITEUR_DATABASE_URL\s*=\s*\S/m.test(readFileSync(join(RACINE, ".env"), "utf8")); } catch { return false; }
};
const version = () => { try { return execSync("git log -1 --format=%h", { cwd: RACINE }).toString().trim(); } catch { return "?"; } };

function etape(libelle, cmd, args) {
  ecrireEtat({ etape: libelle });
  journal(`\n▶ ${libelle} : ${cmd} ${args.join(" ")}\n`);
  return new Promise((ok, ko) => {
    const p = spawn(cmd, args, { cwd: RACINE, env: process.env, shell: process.platform === "win32" });
    p.stdout.on("data", (d) => journal(d.toString()));
    p.stderr.on("data", (d) => journal(d.toString()));
    p.on("error", (e) => ko(new Error(`${libelle} : ${e.message}`)));
    p.on("close", (code) => (code === 0 ? ok() : ko(new Error(`${libelle} a échoué (code ${code})`))));
  });
}

/** Enchaîne les étapes. prod = recompile aussi l'application (mode « npm start »). */
export async function mettreAJour({ prod = false } = {}) {
  mkdirSync(DOSSIER, { recursive: true });
  writeFileSync(JOURNAL, `Mise à jour lancée le ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}\n`);
  const avant = version();
  ecrireEtat({ etat: "en_cours", debut: new Date().toISOString(), fin: null, erreur: null, versionAvant: avant, versionApres: null, redemarrage: null });
  try {
    // Fichiers modifiés localement par la compilation ou npm (ex. package-lock.json) : mis de côté pour que git pull passe.
    // Le fichier .env n'est jamais touché. Récupérable avec « git stash list ».
    const modifies = execSync("git status --porcelain --untracked-files=no", { cwd: RACINE }).toString().trim();
    if (modifies) await etape("Mise de côté des modifications locales", "git", ["stash", "push", "-m", `avant mise a jour ${new Date().toISOString()}`]);
    await etape("Récupération de la nouvelle version", "git", ["pull", "--ff-only"]);
    await etape("Installation des dépendances", "npm", ["install", "--no-audit", "--no-fund"]);
    await etape("Mise à jour de la base de données", "npx", ["prisma", "migrate", "deploy"]);
    await etape("Préparation du client de base", "npx", ["prisma", "generate"]);
    if (plusieursSocietes()) await etape("Mise à jour des bases de toutes les sociétés", "npx", ["tsx", "scripts/editeur.ts", "migrer"]);
    if (prod) await etape("Compilation", "npx", ["next", "build"]);
    const apres = version();
    ecrireEtat({ etat: "ok", etape: null, fin: new Date().toISOString(), versionApres: apres });
    journal(`\n✔ Terminé : version ${avant} → ${apres}\n`);
    return true;
  } catch (e) {
    ecrireEtat({ etat: "erreur", etape: null, fin: new Date().toISOString(), erreur: e.message });
    journal(`\n✖ ${e.message}\n`);
    return false;
  }
}

// Lancement direct : node scripts/mise-a-jour.mjs [--prod]
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const ok = await mettreAJour({ prod: process.argv.includes("--prod") });
  if (!process.env.CUISINE_SUPERVISEUR) ecrireEtat({ redemarrage: "manuel" });
  process.exit(ok ? 0 : 1);
}
