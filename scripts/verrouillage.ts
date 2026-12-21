// À lancer toutes les 5 minutes par une tâche planifiée (cron) :
//   */5 * * * * cd /chemin/app && npx tsx scripts/verrouillage.ts
// En mode plusieurs sociétés, verrouille les commandes de chaque société active.
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const { verrouillerCommandesEchues } = await import("../lib/production");
  const { db, avecBase } = await import("../lib/db");
  const { multiSocietes } = await import("../lib/hote");
  const { listerSocietes, clientPour } = await import("../lib/societes");
  try {
    if (!multiSocietes()) {
      console.log(`${new Date().toISOString()} : ${await verrouillerCommandesEchues()} commande(s) verrouillée(s)`);
      return;
    }
    for (const s of await listerSocietes(true)) {
      if (s.statut !== "ACTIVE") continue;
      try {
        const n = await avecBase(clientPour(s.urlBase), () => verrouillerCommandesEchues());
        console.log(`${new Date().toISOString()} : ${s.identifiant} : ${n} commande(s) verrouillée(s)`);
      } catch (e) {
        console.error(`${new Date().toISOString()} : ${s.identifiant} : ${e instanceof Error ? e.message : e}`);
      }
    }
  } finally {
    await db.$disconnect();
  }
}
main();
