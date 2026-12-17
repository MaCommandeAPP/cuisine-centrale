// À lancer toutes les 5 minutes par une tâche planifiée (cron) :
//   */5 * * * * cd /chemin/app && npx tsx scripts/verrouillage.ts
import { verrouillerCommandesEchues } from "../lib/production";
import { db } from "../lib/db";

verrouillerCommandesEchues()
  .then((n) => console.log(`${new Date().toISOString()} : ${n} commande(s) verrouillée(s)`))
  .finally(() => db.$disconnect());
