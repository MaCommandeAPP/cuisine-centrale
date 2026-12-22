// Données de test (cuisine centrale, clients, menus, un an de commandes et de gestion, tous fictifs), ajoutées à une société sans rien effacer :
//   npm run donnees-test -- <identifiant>             ajoute les données à la société <identifiant>
//   npm run donnees-test -- <identifiant> --retirer   retire tout ce qui est de test
// Installation classique (une seule société) : sans identifiant.
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const { multiSocietes } = await import("../lib/hote");
  const { db, avecBase } = await import("../lib/db");
  const { listerSocietes, clientPour } = await import("../lib/societes");
  const { chargerDonneesTest, retirerDonneesTest } = await import("../lib/donnees-test");
  const retirer = process.argv.includes("--retirer");
  const identifiant = process.argv.slice(2).find((a) => !a.startsWith("--"));

  const travail = async () => {
    if (retirer) {
      const r = await retirerDonneesTest();
      console.log(`DONNEES RETIREES : ${r.clients} clients, ${r.commandes} commandes, ${r.menus} menus.`);
      return;
    }
    const r = await chargerDonneesTest();
    console.log(`DONNEES AJOUTEES : ${r.clients} clients, 4 menus (${r.menus} repas publiés jusqu'au ${r.menusJusquau}), ${r.commandes} commandes du ${r.du} au ${r.au}.`);
    console.log(`Gestion « TEST-CC » : ${r.salaries} salariés, ${r.inventaires} inventaires, ${r.factures} factures clients, achats, frais, budget et HACCP.`);
  };
  try {
    if (!multiSocietes()) return await travail();
    const societes = await listerSocietes(true);
    const s = societes.find((x) => x.identifiant === identifiant);
    if (!s) throw new Error(`${identifiant ? `Société « ${identifiant} » introuvable` : "Indiquez l'identifiant de la société"}. Sociétés : ${societes.map((x) => x.identifiant).join(", ") || "aucune"}.`);
    console.log(`${retirer ? "Retrait" : "Ajout"} des données de test dans la société « ${s.nom} » (${s.identifiant})…`);
    await avecBase(clientPour(s.urlBase), travail);
  } finally {
    await db.$disconnect();
  }
}
main().catch((e) => { console.error("ECHEC : " + (e instanceof Error ? e.message : e)); process.exit(1); });
