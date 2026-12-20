// Vide la base de données en ne gardant que les comptes administrateur.
// Usage : npm run db:vider  (demande de taper VIDER pour confirmer)
import { PrismaClient } from "@prisma/client";
import readline from "node:readline/promises";
import { viderBase } from "../prisma/vider";

const db = new PrismaClient();

async function main() {
  const admins = await db.utilisateur.findMany({ where: { role: "ADMIN" }, select: { email: true } });
  if (admins.length === 0) { console.error("Aucun compte administrateur : opération annulée (vous n'auriez plus d'accès)."); process.exit(1); }
  console.log("Toutes les données vont être supprimées (clients, recettes, produits, commandes, codes de gestion, HACCP, comptes…).");
  console.log("Comptes administrateur conservés : " + admins.map((a) => a.email).join(", "));
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const r = process.argv.includes("--oui") ? "VIDER" : await rl.question("Tapez VIDER pour confirmer : ");
  rl.close();
  if (r.trim() !== "VIDER") { console.log("Annulé, rien n'a été supprimé."); return; }
  const res = await viderBase(db);
  console.log(`Base vidée : ${res.tables} tables remises à zéro, ${res.comptesSupprimes} compte(s) supprimé(s).`);
  console.log("Vous pouvez vous connecter avec : " + res.admins.map((a) => a.email).join(", "));
  await db.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
