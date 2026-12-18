// Données d'exemple pour essayer l'application (à ne pas lancer en production)
import { PrismaClient, Repas } from "@prisma/client";
import { hacherMotDePasse } from "../lib/auth";
import { randomBytes } from "node:crypto";
import { aujourdhuiISO, versDate, ajouterJours, jourSemaine } from "../lib/dates";

const db = new PrismaClient();

async function main() {
  await db.$transaction([
    db.planProduction.deleteMany(), db.session.deleteMany(), db.utilisateur.deleteMany(), db.jetonConnexion.deleteMany(), db.accesEtablissement.deleteMany(),
    db.ligneCommande.deleteMany(), db.commande.deleteMany(), db.platMenu.deleteMany(), db.menu.deleteMany(),
    db.grammage.deleteMany(), db.ingredientRecette.deleteMany(), db.recette.deleteMany(), db.produit.deleteMany(),
    db.fournisseur.deleteMany(), db.serviceEtablissement.deleteMany(), db.etablissementConvive.deleteMany(),
    db.etablissement.deleteMany(), db.typeConvive.deleteMany(),
  ]);

  const noms = ["Maternelle", "Élémentaire", "Adulte", "Personne âgée"];
  const tc = await Promise.all(noms.map((nom, i) => db.typeConvive.create({ data: { nom, ordre: i + 1 } })));
  const [mat, elem, adu, pa] = tc;

  const viande = await db.fournisseur.create({ data: { nom: "Boucherie du Centre", delaiJours: 2 } });
  const primeur = await db.fournisseur.create({ data: { nom: "Primeurs Locaux", delaiJours: 1 } });
  const epicerie = await db.fournisseur.create({ data: { nom: "Épicerie Pro", delaiJours: 3 } });
  const laitier = await db.fournisseur.create({ data: { nom: "Laiterie Coopérative", delaiJours: 2 } });

  const P = async (nom: string, famille: string, f: number, cond: string, qte: number, prix: number, allergenes: string[] = [], labels: string[] = [], unite = "g") =>
    db.produit.create({ data: { nom, famille, fournisseurId: f, conditionnement: cond, qteParCond: qte, prixCond: prix, allergenes, labels, uniteBase: unite, origine: "France" } });
  const boeuf = await P("Bœuf à braiser", "Viandes", viande.id, "Sous-vide 5 kg", 5000, 64);
  const poulet = await P("Filet de poulet", "Viandes", viande.id, "Carton 5 kg", 5000, 42, [], ["Label rouge"]);
  const carotte = await P("Carottes", "Légumes", primeur.id, "Sac 10 kg", 10000, 9.5, [], ["Local"]);
  const pdt = await P("Pommes de terre", "Légumes", primeur.id, "Sac 25 kg", 25000, 17);
  const salade = await P("Salade batavia", "Légumes", primeur.id, "Colis 12 pièces", 12, 9, [], ["Local"], "pièce");
  const fond = await P("Fond brun", "Épicerie", epicerie.id, "Bidon 5 L", 5000, 11, ["Céleri"], [], "ml");
  const pates = await P("Pâtes penne", "Épicerie", epicerie.id, "Sac 5 kg", 5000, 8.2, ["Gluten"], ["Bio"]);
  const creme = await P("Crème fraîche", "Produits laitiers", laitier.id, "Seau 5 L", 5000, 19, ["Lait"], [], "ml");
  const yaourt = await P("Yaourt nature", "Produits laitiers", laitier.id, "Carton 48 pots", 48, 11.5, ["Lait"], ["Bio"], "pièce");
  const pomme = await P("Pommes", "Fruits", primeur.id, "Plateau 7 kg", 7000, 12, [], ["Local"]);
  const oeuf = await P("Œufs", "Épicerie", epicerie.id, "Plateau 30 pièces", 30, 7.5, ["Œufs"], ["Bio"], "pièce");
  const vinaigrette = await P("Vinaigrette moutarde", "Épicerie", epicerie.id, "Bidon 2 L", 2000, 9, ["Moutarde"], [], "ml");
  await db.produit.update({ where: { id: carotte.id }, data: { stock: 15000 } });

  const R = async (nom: string, composante: string, perte: number, regimes: string[], textures: string[], ings: [number, number[]][]) => {
    const r = await db.recette.create({ data: { nom, composante, tauxPerte: perte, regimes, textures } });
    for (const [produitId, g] of ings) {
      const ing = await db.ingredientRecette.create({ data: { recetteId: r.id, produitId } });
      await db.grammage.createMany({ data: tc.map((t, i) => ({ ingredientId: ing.id, typeConviveId: t.id, quantite: g[i] })) });
    }
    return r;
  };
  const bourguignon = await R("Bœuf bourguignon et carottes", "Plat", 5, ["Sans porc"], ["Normale", "Hachée", "Mixée"],
    [[boeuf.id, [70, 90, 120, 100]], [carotte.id, [50, 70, 100, 80]], [fond.id, [30, 40, 50, 50]]]);
  const pouletCreme = await R("Émincé de poulet à la crème", "Plat", 5, ["Sans porc"], ["Normale", "Mixée"],
    [[poulet.id, [60, 80, 110, 90]], [creme.id, [20, 25, 35, 30]]]);
  const omelette = await R("Omelette", "Plat", 0, ["Végétarien", "Sans porc"], ["Normale"], [[oeuf.id, [1, 2, 3, 2]]]);
  const puree = await R("Purée de pommes de terre", "Garniture", 15, ["Végétarien", "Sans porc"], ["Normale"],
    [[pdt.id, [100, 130, 180, 150]], [creme.id, [10, 10, 15, 15]]]);
  const penne = await R("Penne", "Garniture", 0, ["Végétarien", "Sans porc"], ["Normale"], [[pates.id, [50, 60, 80, 70]]]);
  const saladeV = await R("Salade verte vinaigrette", "Entrée", 20, ["Végétarien", "Sans porc"], ["Normale"],
    [[salade.id, [0.08, 0.1, 0.12, 0.1]], [vinaigrette.id, [8, 10, 15, 12]]]);
  const yaourtR = await R("Yaourt nature bio", "Fromage / laitage", 0, ["Végétarien"], ["Normale"], [[yaourt.id, [1, 1, 1, 1]]]);
  const compote = await R("Pomme fraîche", "Dessert", 10, ["Végétarien", "Sans porc"], ["Normale"], [[pomme.id, [100, 120, 150, 120]]]);

  const E = async (nom: string, type: string, tournee: string, joursAvance: number, heureLimite: string, coefficient: number, convives: number[], services: [number, Repas][]) =>
    db.etablissement.create({ data: {
      nom, lienAcces: randomBytes(24).toString("base64url"), type, tournee, joursAvance, heureLimite, coefficient, adresse: "Adresse à compléter",
      convives: { create: convives.map((typeConviveId) => ({ typeConviveId })) },
      services: { create: services.map(([jour, repas]) => ({ jour, repas })) },
    } });
  const semaine = (r: Repas, n = 5) => Array.from({ length: n }, (_, i) => [i + 1, r] as [number, Repas]);
  const ecole = await E("École Jules Ferry", "École", "Tournée 1", 2, "10:00", 1, [mat.id, elem.id, adu.id], semaine("MIDI", 5).filter(([j]) => j !== 3));
  const ehpad = await E("EHPAD Les Tilleuls", "EHPAD", "Tournée 1", 3, "14:00", 0.9, [pa.id, adu.id], [...semaine("MIDI", 7), ...semaine("SOIR", 7)]);
  const entreprise = await E("Entreprise Martin", "Entreprise", "Tournée 2", 1, "16:00", 1, [adu.id], semaine("MIDI", 5));

  // Menus des 14 prochains jours, publiés
  const debut = versDate(aujourdhuiISO());
  const plats = [saladeV, bourguignon, omelette, puree, yaourtR, compote];
  const platsBis = [saladeV, pouletCreme, omelette, penne, yaourtR, compote];
  for (let i = 0; i < 14; i++) {
    const date = ajouterJours(debut, i);
    for (const repas of ["MIDI", "SOIR"] as Repas[]) {
      const liste = (i + (repas === "SOIR" ? 1 : 0)) % 2 ? platsBis : plats;
      await db.menu.create({ data: { date, repas, publie: true, plats: { create: liste.map((r, k) => ({ recetteId: r.id, composante: r.composante, ordre: k })) } } });
    }
  }

  // Commandes pour les 4 prochains jours
  for (let i = 1; i <= 4; i++) {
    const date = ajouterJours(debut, i);
    const menu = await db.menu.findUnique({ where: { date_repas: { date, repas: "MIDI" } }, include: { plats: { include: { recette: true } } } });
    const ids = Object.fromEntries(menu!.plats.map((p) => [p.recette.composante + (p.recette.regimes.includes("Végétarien") && p.recette.composante === "Plat" ? "V" : ""), p.recetteId]));
    const commander = async (etabId: number, lignes: [string, number, number, string?][]) => {
      await db.commande.create({ data: { etablissementId: etabId, date, repas: "MIDI", statut: "ENVOYEE", envoyeeLe: new Date(),
        lignes: { create: lignes.map(([k, typeConviveId, quantite, texture]) => ({ recetteId: ids[k], typeConviveId, quantite, texture: texture ?? "Normale" })) } } });
    };
    if (jourSemaine(date) <= 5 && jourSemaine(date) !== 3) await commander(ecole.id, [
      ["Entrée", mat.id, 120], ["Entrée", elem.id, 300], ["Entrée", adu.id, 20],
      ["Plat", mat.id, 110], ["Plat", elem.id, 270], ["Plat", adu.id, 20], ["PlatV", mat.id, 10], ["PlatV", elem.id, 30],
      ["Garniture", mat.id, 120], ["Garniture", elem.id, 300], ["Garniture", adu.id, 20],
      ["Fromage / laitage", mat.id, 120], ["Fromage / laitage", elem.id, 300], ["Dessert", mat.id, 120], ["Dessert", elem.id, 300], ["Dessert", adu.id, 20],
    ]);
    await commander(ehpad.id, [["Plat", pa.id, 60], ["Plat", pa.id, 15, "Mixée"], ["Garniture", pa.id, 75], ["Dessert", pa.id, 75], ["Fromage / laitage", pa.id, 75], ["Plat", adu.id, 8]]);
    if (jourSemaine(date) <= 5) await commander(entreprise.id, [["Entrée", adu.id, 45], ["Plat", adu.id, 35], ["PlatV", adu.id, 10], ["Garniture", adu.id, 45], ["Dessert", adu.id, 45]]);
  }
  await db.parametres.upsert({
    where: { id: 1 }, update: {},
    create: { id: 1, nomCuisine: "Cuisine centrale (démo)", adresse: "Adresse à compléter", numeroAgrement: "FR 00.000.000 CE", mentionEtiquette: "Remettre en température à cœur à 63 °C minimum" },
  });

  // Comptes de démonstration (à changer avant toute mise en ligne)
  await db.utilisateur.create({ data: { nom: "Administrateur démo", email: "admin@demo.fr", role: "ADMIN", motDePasse: await hacherMotDePasse("demo-admin-2026") } });
  await db.utilisateur.create({ data: { nom: "Équipe cuisine démo", email: "cuisine@demo.fr", role: "CUISINE", motDePasse: await hacherMotDePasse("demo-cuisine-2026") } });
  // Accès clients : adresses autorisées par établissement (direction@demo.fr a accès à deux sites)
  const acces: [string, number][] = [["ecole@demo.fr", ecole.id], ["ehpad@demo.fr", ehpad.id], ["entreprise@demo.fr", entreprise.id], ["direction@demo.fr", ecole.id], ["direction@demo.fr", ehpad.id]];
  await db.accesEtablissement.createMany({ data: acces.map(([email, etablissementId]) => ({ email, etablissementId })) });
  const liens = await db.etablissement.findMany({ select: { nom: true, lienAcces: true } });
  console.log("Données d'exemple créées.\nCuisine : admin@demo.fr / demo-admin-2026, cuisine@demo.fr / demo-cuisine-2026");
  for (const l of liens) console.log(`Lien client ${l.nom} : /acces/${l.lienAcces}`);
}

main().finally(() => db.$disconnect());
