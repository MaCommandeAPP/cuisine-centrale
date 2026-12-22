// Outils de l'éditeur (mode plusieurs sociétés), à lancer dans le dossier de l'application :
//   npm run editeur -- acces     crée ou remplace votre accès à l'espace éditeur (e-mail + mot de passe)
//   npm run editeur -- migrer    met à jour les tables de la base de chaque société
//   npm run editeur -- liste     liste les sociétés
import { existsSync } from "node:fs";
import { createInterface } from "node:readline";
if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const { multiSocietes } = await import("../lib/hote");
  if (!multiSocietes()) {
    console.log("Mode plusieurs sociétés inactif : ajoutez EDITEUR_DATABASE_URL dans le fichier .env (voir README, « Vendre à plusieurs sociétés »).");
    return;
  }
  const { listerSocietes, deconnecterSocietes } = await import("../lib/societes");
  const { definirCompteEditeur, migrerToutesLesBases } = await import("../lib/editeur");
  const { motDePasseValide } = await import("../lib/auth");
  const commande = process.argv[2];
  try {
    if (commande === "acces") {
      const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
      const lignes = rl[Symbol.asyncIterator]();
      let masque = false; // le mot de passe s'affiche en étoiles
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (rl as any)._writeToOutput = (t: string) => process.stdout.write(masque ? (t.includes("\n") || t.includes("\r") ? "\n" : "*") : t);
      const demander = async (q: string) => { process.stdout.write(q); const r = await lignes.next(); return r.done ? "" : String(r.value).trim(); };
      const email = await demander("Votre adresse e-mail : ");
      masque = true;
      const mdp = await demander("Mot de passe (10 caractères minimum) : ");
      masque = false;
      rl.close();
      process.stdout.write("\n");
      const pb = motDePasseValide(mdp);
      if (!/^[^@\s]+@[^@\s]+$/.test(email) || pb) throw new Error(pb ?? "Adresse e-mail invalide.");
      await definirCompteEditeur(email, mdp);
      console.log("Accès éditeur enregistré. Connectez-vous sur l'adresse editeur.<votre domaine>, puis activez le code sur téléphone dans « Sécurité ».");
    } else if (commande === "migrer") {
      for (const r of await migrerToutesLesBases()) console.log(`${r.ok ? "✔" : "✖"} ${r.societe.nom} : ${r.ok ? "à jour" : r.message}`);
    } else if (commande === "liste") {
      for (const s of await listerSocietes(true)) console.log(`${s.identifiant.padEnd(24)} ${s.statut.padEnd(10)} ${s.nom}`);
    } else {
      console.log("Commandes : acces, migrer, liste (ex. npm run editeur -- acces)");
    }
  } finally {
    await deconnecterSocietes();
  }
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
