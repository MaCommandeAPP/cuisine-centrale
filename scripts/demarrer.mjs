// Lance l'application et la relance toute seule après une mise à jour demandée depuis l'admin.
//   npm run demarrer          → mode développement (comme npm run dev)
//   npm run demarrer -- --prod → mode production (compile puis npm start)
import { spawn } from "node:child_process";
import { existsSync, unlinkSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { RACINE, DOSSIER, mettreAJour, ecrireEtat } from "./mise-a-jour.mjs";

const prod = process.argv.includes("--prod");
const DEMANDE = join(DOSSIER, "demande");
const nextBin = join(RACINE, "node_modules", "next", "dist", "bin", "next");
let enfant = null;
let occupe = false;

function lancer() {
  const e = spawn(process.execPath, [nextBin, prod ? "start" : "dev"], {
    cwd: RACINE, stdio: "inherit", detached: process.platform !== "win32",
    env: { ...process.env, CUISINE_SUPERVISEUR: "1" },
  });
  enfant = e;
  e.on("exit", (code, signal) => {
    if (e === enfant && !occupe && !arret) { console.log(`\n[demarrer] L'application s'est arrêtée (${signal ?? code}). Relance dans 3 s…`); setTimeout(lancer, 3000); }
  });
}
function stopper() {
  const e = enfant;
  return new Promise((ok) => {
    if (!e || e.exitCode !== null || e.signalCode !== null) return ok();
    const tuer = (sig) => { try { process.kill(process.platform === "win32" ? e.pid : -e.pid, sig); } catch { try { e.kill(sig); } catch {} } };
    const minuterie = setTimeout(() => { tuer("SIGKILL"); ok(); }, 8000);
    e.once("exit", () => { clearTimeout(minuterie); ok(); });
    tuer("SIGTERM");
  });
}

let arret = false;
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, async () => { arret = true; await stopper(); process.exit(0); });

mkdirSync(DOSSIER, { recursive: true });
if (existsSync(DEMANDE)) unlinkSync(DEMANDE);
if (prod) {
  console.log("[demarrer] Compilation…");
  await new Promise((ok) => spawn(process.execPath, [nextBin, "build"], { cwd: RACINE, stdio: "inherit" }).on("exit", ok));
}
lancer();

// Surveille les demandes de mise à jour faites depuis l'admin
setInterval(async () => {
  if (occupe || !existsSync(DEMANDE)) return;
  occupe = true;
  unlinkSync(DEMANDE);
  console.log("\n[demarrer] Mise à jour demandée depuis l'admin…");
  const ok = await mettreAJour({ prod });
  console.log(ok ? "[demarrer] Mise à jour installée, redémarrage de l'application…" : "[demarrer] La mise à jour a échoué (voir Siège › Mise à jour). Redémarrage de l'application…");
  ecrireEtat({ redemarrage: "en_cours" });
  await stopper();
  lancer();
  ecrireEtat({ redemarrage: "fait" });
  occupe = false;
}, 2000);
