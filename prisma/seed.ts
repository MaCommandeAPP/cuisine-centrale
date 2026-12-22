// Données d'exemple pour essayer l'application (à ne pas lancer en production)
import { PrismaClient, Repas } from "@prisma/client";
import { hacherMotDePasse } from "../lib/auth";
import { initialiserParametresGestion, joursDuMois, libelleMois } from "../lib/gestion";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { aujourdhuiISO, versDate, ajouterJours, jourSemaine } from "../lib/dates";
import { parametresHaccp } from "../lib/haccp";
import { rattacherCuisineUnique } from "../lib/cuisines";

const db = new PrismaClient();

async function main() {
  // Plusieurs sociétés : jamais de données de démonstration par erreur dans la base d'une vraie société
  const env = existsSync(".env") ? readFileSync(".env", "utf8") : "";
  if ((process.env.EDITEUR_DATABASE_URL || /^\s*EDITEUR_DATABASE_URL\s*=\s*\S/m.test(env)) && !process.argv.includes("--demo-confirmee")) {
    console.error("Mode plusieurs sociétés : la démonstration effacerait la base DATABASE_URL. Si c'est bien une base de test, relancez : npm run db:seed -- --demo-confirmee");
    process.exit(1);
  }
  await db.$transaction([
    db.ligneCommandeFournisseur.deleteMany(), db.commandeFournisseur.deleteMany(), db.prixProduit.deleteMany(),
    db.siteGestion.deleteMany(), db.dateCloture.deleteMany(), db.profilCharges.deleteMany(), db.tauxTva.deleteMany(), db.categorieGestion.deleteMany(),
    db.arretLivraison.deleteMany(), db.tourneeJour.deleteMany(), db.planProduction.deleteMany(), db.session.deleteMany(), db.utilisateur.deleteMany(), db.jetonConnexion.deleteMany(), db.accesEtablissement.deleteMany(),
    db.ligneCommande.deleteMany(), db.commande.deleteMany(), db.platMenu.deleteMany(), db.menu.deleteMany(), db.carteMenu.deleteMany(),
    db.haccpUtilisation.deleteMany(), db.haccpLot.deleteMany(), db.haccpReception.deleteMany(), db.haccpReleve.deleteMany(), db.haccpEquipement.deleteMany(),
    db.haccpNettoyage.deleteMany(), db.haccpTache.deleteMany(), db.haccpCuisson.deleteMany(), db.haccpPlatTemoin.deleteMany(), db.haccpNonConformite.deleteMany(),
    db.haccpControle.deleteMany(), db.haccpParametres.deleteMany(),
    db.grammage.deleteMany(), db.ingredientRecette.deleteMany(), db.recette.deleteMany(), db.produit.deleteMany(),
    db.fournisseur.deleteMany(), db.serviceEtablissement.deleteMany(), db.etablissementConvive.deleteMany(),
    db.etablissement.deleteMany(), db.typeConvive.deleteMany(), db.tournee.deleteMany(), db.chauffeur.deleteMany(), db.vehicule.deleteMany(),
  ]);

  const noms = ["Maternelle", "Élémentaire", "Adulte", "Personne âgée"];
  const tc = await Promise.all(noms.map((nom, i) => db.typeConvive.create({ data: { nom, ordre: i + 1 } })));
  const [mat, elem, adu, pa] = tc;

  const viande = await db.fournisseur.create({ data: { nom: "Boucherie du Centre", delaiJours: 2, contact: "Paul Morel", email: "commandes@boucherie-centre.example", telephone: "04 74 00 11 22", franco: 250, fraisPort: 25, joursLivraison: [1, 2, 3, 4, 5], heureLimite: "11:00", codeClient: "CC-4521", modeEnvoi: "EMAIL" } });
  const primeur = await db.fournisseur.create({ data: { nom: "Primeurs Locaux", delaiJours: 1, contact: "Léa Bonnet", email: "pro@primeurs-locaux.example", franco: 120, fraisPort: 15, joursLivraison: [1, 2, 3, 4, 5, 6], heureLimite: "14:00", modeEnvoi: "EMAIL" } });
  const epicerie = await db.fournisseur.create({ data: { nom: "Épicerie Pro", delaiJours: 3, email: "edi@epicerie-pro.example", franco: 400, fraisPort: 35, joursLivraison: [2, 4], heureLimite: "16:00", codeClient: "778812", gln: "3012345000017", modeEnvoi: "EDI" } });
  const laitier = await db.fournisseur.create({ data: { nom: "Laiterie Coopérative", delaiJours: 2, email: "commandes@laiterie-coop.example", franco: 150, fraisPort: 12, joursLivraison: [1, 3, 5], heureLimite: "12:00", modeEnvoi: "PORTAIL" } });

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
  await db.stockProduit.create({ data: { espace: "cuisine", produitId: carotte.id, quantite: 15000 } });
  // Commandes fournisseurs : références, EAN, stock minimum et historique des prix (mercuriale)
  let refN = 1;
  for (const p of await db.produit.findMany({ orderBy: { id: "asc" } })) {
    await db.produit.update({ where: { id: p.id }, data: { reference: `ART-${String(refN).padStart(4, "0")}`, ean: `30123450${String(10000 + refN).slice(1)}${refN % 10}`, tauxTva: 5.5 } });
    await db.prixProduit.create({ data: { produitId: p.id, prixCond: p.id === boeuf.id ? 60 : p.id === creme.id ? 19.8 : p.prixCond, le: new Date(Date.now() - 40 * 86400000), source: "CATALOGUE" } });
    if (p.id === boeuf.id || p.id === creme.id) await db.prixProduit.create({ data: { produitId: p.id, prixCond: p.prixCond, le: new Date(Date.now() - 6 * 86400000), source: "RECEPTION" } });
    refN++;
  }
  await db.produit.update({ where: { id: pates.id }, data: { stockMini: 10000 } });
  await db.stockProduit.create({ data: { espace: "cuisine", produitId: pates.id, quantite: 4000 } });
  await db.produit.update({ where: { id: yaourt.id }, data: { stockMini: 96 } });
  await db.stockProduit.create({ data: { espace: "cuisine", produitId: yaourt.id, quantite: 40 } });
  await db.produit.update({ where: { id: salade.id }, data: { stockMini: 24 } });
  await db.stockProduit.create({ data: { espace: "cuisine", produitId: salade.id, quantite: 6 } });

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

  // Livraisons : véhicules, chauffeurs (avec accès téléphone) et tournées types
  const camion1 = await db.vehicule.create({ data: { nom: "Camion frigo 1", immatriculation: "AA-101-CC", type: "Frigorifique", marque: "Iveco", modele: "Daily 35S frigorifique", configuration: "16 m³ (L4H2)", longueurUtile: 4.5, largeurUtile: 1.62, hauteurUtile: 1.72, chargeUtile: 800, capacite: 105 } });
  const camion2 = await db.vehicule.create({ data: { nom: "Camion frigo 2", immatriculation: "AA-202-CC", type: "Frigorifique", marque: "Renault", modele: "Master frigorifique", configuration: "L3H2", longueurUtile: 3.55, largeurUtile: 1.58, hauteurUtile: 1.7, chargeUtile: 900, capacite: 64 } });
  await db.vehicule.create({ data: { nom: "Utilitaire isotherme", immatriculation: "AA-303-CC", type: "Isotherme", marque: "Renault", modele: "Trafic frigorifique", configuration: "L2H1", longueurUtile: 2.76, largeurUtile: 1.48, hauteurUtile: 1.22, chargeUtile: 750, capacite: 36 } });
  await db.vehicule.create({ data: { nom: "Fourgon électrique", immatriculation: "AA-404-EV", type: "Frigorifique", marque: "Renault", modele: "Master E-Tech frigorifique", configuration: "L3H2", longueurUtile: 3.55, largeurUtile: 1.58, hauteurUtile: 1.7, chargeUtile: 750, capacite: 64, energie: "ELECTRIQUE", autonomieKm: 150 } });
  const compteChauffeur = await db.utilisateur.create({ data: { nom: "Karim Benali", email: "chauffeur@demo.fr", role: "CHAUFFEUR", motDePasse: await hacherMotDePasse("demo-chauffeur-2026") } });
  const karim = await db.chauffeur.create({ data: { nom: "Karim Benali", telephone: "06 00 00 00 01", permis: "C", vehiculeId: camion1.id, utilisateurId: compteChauffeur.id } });
  const sophie = await db.chauffeur.create({ data: { nom: "Sophie Martin", telephone: "06 00 00 00 02", permis: "B", vehiculeId: camion2.id } });
  const t1 = await db.tournee.create({ data: { nom: "Tournée Nord", couleur: "#2563eb", heureDepart: "14:00", dureeArret: 12, dureeTrajet: 15, chauffeurId: karim.id, vehiculeId: camion1.id } });
  const t2 = await db.tournee.create({ data: { nom: "Tournée Sud", couleur: "#e07a3f", heureDepart: "14:00", dureeArret: 10, dureeTrajet: 20, chauffeurId: sophie.id, vehiculeId: camion2.id } });
  const tournees: Record<string, number> = { "Tournée 1": t1.id, "Tournée 2": t2.id };
  const rangs: Record<string, number> = {};

  const E = async (nom: string, type: string, tournee: string, joursAvance: number, heureLimite: string, coefficient: number, convives: number[], services: [number, Repas][]) =>
    db.etablissement.create({ data: {
      nom, lienAcces: randomBytes(24).toString("base64url"), type, tourneeId: tournees[tournee], ordreTournee: (rangs[tournee] = (rangs[tournee] ?? 0) + 1),
      joursAvance, heureLimite, coefficient, adresse: ADRESSES[nom] ?? null, consignesLivraison: CONSIGNES[nom] ?? null,
      latitude: POSITIONS[nom]?.[0] ?? null, longitude: POSITIONS[nom]?.[1] ?? null, livrerAvant: nom === "Crèche Les Lutins" ? "17:30" : null,
      livrerApres: nom === "Collège Victor Hugo" ? "15:30" : null,
      fermeDebut: nom === "Collège Victor Hugo" ? "16:30" : null, fermeFin: nom === "Collège Victor Hugo" ? "17:00" : null,
      convives: { create: convives.map((typeConviveId) => ({ typeConviveId })) },
      services: { create: services.map(([jour, repas]) => ({ jour, repas })) },
    } });
  const ADRESSES: Record<string, string> = {
    "EHPAD Les Tilleuls": "4 allée des Tilleuls, 69400 Villefranche-sur-Saône", "École Jules Ferry": "12 rue des Écoles, 69400 Limas", "Collège Victor Hugo": "30 avenue Victor Hugo, 01600 Trévoux",
    "Entreprise Martin": "8 rue de l'Industrie, 69250 Neuville-sur-Saône", "Crèche Les Lutins": "2 impasse des Lilas, 69400 Gleizé",
  };
  const POSITIONS: Record<string, [number, number]> = {
    "EHPAD Les Tilleuls": [45.9890, 4.7180], "École Jules Ferry": [45.9750, 4.7050], "Collège Victor Hugo": [45.9400, 4.7750],
    "Entreprise Martin": [45.8760, 4.8410], "Crèche Les Lutins": [45.9880, 4.6960],
  };
  const CONSIGNES: Record<string, string> = {
    "EHPAD Les Tilleuls": "Entrée de service à l'arrière, sonner à la cuisine. Réception à partir de 7 h.",
    "École Jules Ferry": "Portail code 1234. Office au rez-de-chaussée, réception avant 9 h.",
    "Crèche Les Lutins": "Livrer avant 9 h 30. Ne pas sonner (sieste) : appeler la directrice.",
  };
  const semaine = (r: Repas, n = 5) => Array.from({ length: n }, (_, i) => [i + 1, r] as [number, Repas]);
  const ehpad = await E("EHPAD Les Tilleuls", "EHPAD", "Tournée 1", 3, "14:00", 0.9, [pa.id, adu.id], [...semaine("MIDI", 7), ...semaine("SOIR", 7)]);
  const ecole = await E("École Jules Ferry", "École", "Tournée 1", 2, "10:00", 1, [mat.id, elem.id, adu.id], semaine("MIDI", 5).filter(([j]) => j !== 3));
  const college = await E("Collège Victor Hugo", "Collège", "Tournée 1", 2, "10:00", 1, [elem.id, adu.id], semaine("MIDI", 5));
  const entreprise = await E("Entreprise Martin", "Entreprise", "Tournée 2", 1, "16:00", 1, [adu.id], semaine("MIDI", 5));
  const creche = await E("Crèche Les Lutins", "Crèche", "Tournée 2", 2, "10:00", 1, [mat.id], semaine("MIDI", 5));
  // Clients supplémentaires (secteur Beaujolais – Val de Saône) pour la démonstration de l'assistant de tournées
  const AUTRES: [string, string, string, number, number][] = [
    ["Restaurant scolaire de Belleville", "École", "Rue du Collège, 69220 Belleville-en-Beaujolais", 46.1090, 4.7490],
    ["EHPAD Le Val d'Azergues", "EHPAD", "Route de Lyon, 69380 Lozanne", 45.8560, 4.6820],
    ["École de Chazay", "École", "Place de l'Église, 69380 Chazay-d'Azergues", 45.8750, 4.7120],
    ["Collège Jean Moulin", "Collège", "Avenue du Stade, 69170 Tarare", 45.8960, 4.4330],
    ["Crèche Les Petits Pas", "Crèche", "Rue Pasteur, 01480 Jassans-Riottier", 45.9810, 4.7610],
    ["Foyer logement Les Vignes", "EHPAD", "Rue des Vignes, 69430 Beaujeu", 46.1550, 4.5860],
    ["École du Bois-d'Oingt", "École", "Rue du Lavoir, 69620 Le Bois-d'Oingt", 45.9180, 4.5840],
    ["Mairie de Saint-Georges (cantine)", "École", "Place de la Mairie, 69830 Saint-Georges-de-Reneins", 46.0600, 4.7240],
    ["Centre de loisirs de L'Arbresle", "Centre de loisirs", "Rue Gabriel Péri, 69210 L'Arbresle", 45.8350, 4.6160],
    ["École de Civrieux", "École", "Chemin des Écoliers, 69380 Civrieux-d'Azergues", 45.8530, 4.7150],
    ["Restaurant d'entreprise Fontaines", "Entreprise", "Rue de la Gare, 69270 Fontaines-sur-Saône", 45.8350, 4.8460],
    ["École de Genay", "École", "Rue Centrale, 01600 Genay", 45.9000, 4.8400],
    ["Cantine de Lamure", "École", "Grande Rue, 69870 Lamure-sur-Azergues", 46.0600, 4.4930],
    ["École de Chamelet", "École", "Le Bourg, 69620 Chamelet", 45.9790, 4.5090],
    ["EHPAD d'Arnas", "EHPAD", "Rue du Château, 69400 Arnas", 46.0230, 4.7080],
  ];
  const autres = [];
  for (const [k, [nom, type, adresse, lat, lon]] of AUTRES.entries()) {
    autres.push(await db.etablissement.create({ data: {
      nom, type, adresse, latitude: lat, longitude: lon, lienAcces: randomBytes(24).toString("base64url"), tourneeId: k % 2 ? t1.id : t2.id,
      ordreTournee: (rangs[k % 2 ? "Tournée 1" : "Tournée 2"] = (rangs[k % 2 ? "Tournée 1" : "Tournée 2"] ?? 0) + 1), dureeArret: type === "Collège" ? 15 : 10,
      convives: { create: [{ typeConviveId: type === "EHPAD" ? pa.id : type === "Entreprise" ? adu.id : elem.id }] },
      services: { create: Array.from({ length: 5 }, (_, i) => ({ jour: i + 1, repas: "MIDI" as Repas })) },
    } }));
  }

  // Menus des 14 prochains jours, publiés
  const debut = versDate(aujourdhuiISO());
  const carte = await db.carteMenu.create({ data: { nom: "Menu principal", description: "Menu proposé par défaut aux établissements" } });
  const plats = [saladeV, bourguignon, omelette, puree, yaourtR, compote];
  const platsBis = [saladeV, pouletCreme, omelette, penne, yaourtR, compote];
  for (let i = 0; i < 14; i++) {
    const date = ajouterJours(debut, i);
    for (const repas of ["MIDI", "SOIR"] as Repas[]) {
      const liste = (i + (repas === "SOIR" ? 1 : 0)) % 2 ? platsBis : plats;
      await db.menu.create({ data: { carteId: carte.id, date, repas, publie: true, plats: { create: liste.map((r, k) => ({ recetteId: r.id, composante: r.composante, ordre: k })) } } });
    }
  }

  // Commandes du jour et des 4 prochains jours
  for (let i = 0; i <= 4; i++) {
    const date = ajouterJours(debut, i);
    const menu = await db.menu.findUnique({ where: { carteId_date_repas: { carteId: carte.id, date, repas: "MIDI" } }, include: { plats: { include: { recette: true } } } });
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
    if (jourSemaine(date) <= 5) await commander(college.id, [["Entrée", elem.id, 380], ["Plat", elem.id, 340], ["PlatV", elem.id, 40], ["Garniture", elem.id, 380], ["Dessert", elem.id, 380], ["Plat", adu.id, 25]]);
    if (jourSemaine(date) <= 5) await commander(creche.id, [["Plat", mat.id, 30, "Hachée"], ["Garniture", mat.id, 30], ["Dessert", mat.id, 30]]);
    if (jourSemaine(date) <= 5) for (const a of autres) {
      const cv = a.type === "EHPAD" ? pa.id : a.type === "Entreprise" ? adu.id : elem.id, n = 30 + (a.id * 37) % 120;
      await commander(a.id, [["Plat", cv, n], ["Garniture", cv, n], ["Dessert", cv, n]]);
    }
    if (jourSemaine(date) <= 5) await commander(entreprise.id, [["Entrée", adu.id, 45], ["Plat", adu.id, 35], ["PlatV", adu.id, 10], ["Garniture", adu.id, 45], ["Dessert", adu.id, 45]]);
  }
  await db.parametres.upsert({
    where: { id: 1 }, update: {},
    create: { id: 1, nomCuisine: "Cuisine centrale (démo)", adresse: "ZA des Bruyères, 69480 Anse", latitude: 45.9370, longitude: 4.7200, numeroAgrement: "FR 00.000.000 CE", mentionEtiquette: "Remettre en température à cœur à 63 °C minimum" },
  });  // Position de la cuisine (démo) si elle n'est pas encore renseignée
  await db.parametres.updateMany({ where: { id: 1, latitude: null, OR: [{ adresse: null }, { adresse: "Adresse à compléter" }] }, data: { adresse: "ZA des Bruyères, 69480 Anse", latitude: 45.9370, longitude: 4.7200 } });


  // Comptes de démonstration (à changer avant toute mise en ligne)
  await db.utilisateur.create({ data: { nom: "Administrateur démo", email: "admin@demo.fr", role: "ADMIN", fonction: "administrateur", droits: ["admin"], motDePasse: await hacherMotDePasse("demo-admin-2026") } });
  await db.utilisateur.create({ data: { nom: "Marc Lefèvre", email: "cuisine@demo.fr", role: "CUISINE", fonction: "directeur_cuisine", droits: ["production", "livraisons", "clients", "referentiels", "fournisseurs", "haccp", "allotissement"], motDePasse: await hacherMotDePasse("demo-cuisine-2026") } });
  await db.utilisateur.create({ data: { nom: "Sophie Martin", email: "clientele@demo.fr", role: "CUISINE", fonction: "charge_clientele", droits: ["clients", "production"], motDePasse: await hacherMotDePasse("demo-clientele-2026") } });
  await db.utilisateur.create({ data: { nom: "Julien Roche", email: "chef@demo.fr", role: "CUISINE", fonction: "chef_cuisine", droits: ["production", "referentiels", "fournisseurs", "haccp"] } }); // pas encore activé : lien de connexion à générer
  // Gestion des sites en autogestion : 2 sites, 4 mois d'activité (septembre à décembre)
  await initialiserParametresGestion();
  const profils = await db.profilCharges.findMany();
  const nonCadre = profils.find((p) => p.nom === "Non-cadre")!.id, cadre = profils.find((p) => p.nom === "Cadre")!.id;
  let graine = 7;
  const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  const creerSite = async (code: string, nom: string, type: string, responsable: string, cible: number, convives: string[], services: string[], siret: string) =>
    db.siteGestion.create({ data: { code, nom, type, responsable, coutDenreeCible: cible, services, convives, accesCuisineCentrale: type === "Cuisine centrale",
      raisonSociale: nom, siret, adresse: "12 rue des Écoles, 69000 Lyon",
      utilisateur: { create: { email: `${code.toLowerCase()}@code-gestion`, nom, role: "GESTION", motDePasse: await hacherMotDePasse("demo-gestion-2026") } } } });
  const scolaire = await creerSite("GES-0001", "Restaurant scolaire Les Tilleuls", "Restaurant scolaire", "Mme Laurent", 2.3, ["Maternelle", "Élémentaire", "Adultes"], ["Déjeuner", "Goûter"], "123 456 789 00012");
  const rie = await creerSite("GES-0002", "Restaurant d'entreprise Martin", "Restaurant d'entreprise", "M. Garnier", 2.9, ["Personnel", "Extérieurs"], ["Petit-déjeuner", "Déjeuner"], "987 654 321 00021");
  // Directeur de secteur : pilote GES-0001 et GES-0002 (modules de gestion, sans cuisine centrale ni HACCP)
  const directeur = await db.utilisateur.create({ data: { nom: "Claire Dumont", email: "directeur@demo.fr", role: "DIRECTEUR", fonction: "directeur_secteur", droits: ["direction"], secteur: "Rhône Nord", motDePasse: await hacherMotDePasse("demo-directeur-2026"),
    modulesAutorises: ["effectifs", "achats", "frais", "personnel", "ventes", "factures", "pilotage"] } });
  await db.siteGestion.updateMany({ where: { id: { in: [scolaire.id, rie.id] } }, data: { directeurId: directeur.id } });
  const centrale = await creerSite("GES-0003", "Cuisine centrale Val de Saône", "Cuisine centrale", "M. Maille", 2.5, ["Maternelle", "Élémentaire", "Personnes âgées", "Personnel"], ["Petit-déjeuner", "Déjeuner", "Goûter", "Dîner"], "555 666 777 00030");
  // Clients de démo rattachés au code de la cuisine centrale, attribué à l'équipe cuisine (sans code, un compte ne voit aucun client)
  await db.etablissement.updateMany({ data: { siteId: centrale.id, cuisineId: centrale.id } });
  await db.siteGestion.update({ where: { id: centrale.id }, data: { equipe: { connect: [{ email: "cuisine@demo.fr" }, { email: "clientele@demo.fr" }] } } });
  const moisDemo = ["2026-09", "2026-10", "2026-11", "2026-12"];
  const remplir = async (site: { id: number }, cfg: { jours: number[]; convives: [string, number, string?][]; panier: number; personnel: [string, string, number, number, number][]; frais: [string, number][]; ventes: (repas: Record<string, number>) => [string, number | null, number, number][] }) => {
    for (const [nom, poste, brut, etp, profilId] of cfg.personnel) await db.salarie.create({ data: { siteId: site.id, nom, poste, salaireBrut: brut, etp, profilId, entreeLe: versDate("2025-09-01") } });
    for (const [k, m] of moisDemo.entries()) {
      const nbJours = Number(m.slice(5)) === 12 ? 18 : joursDuMois(m);
      const repasMois: Record<string, number> = {};
      for (let j = 1; j <= nbJours; j++) {
        const date = versDate(`${m}-${String(j).padStart(2, "0")}`);
        if (!cfg.jours.includes(jourSemaine(date))) continue;
        for (const [categorie, base, service = "Déjeuner"] of cfg.convives) {
          const n = Math.round(base * (0.9 + alea() * 0.2));
          if (service === "Déjeuner") repasMois[categorie] = (repasMois[categorie] ?? 0) + n;
          await db.frequentation.create({ data: { siteId: site.id, date, service, categorie, nbRepas: n } });
        }
      }
      const total = Object.values(repasMois).reduce((a, b) => a + b, 0);
      const familles: [string, number, string[]][] = [["Viandes et poissons", 0.34, ["SIQO", "BIO", "DURABLE", "NON", "NON"]], ["Fruits et légumes", 0.24, ["BIO", "BIO", "NON", "DURABLE"]], ["Produits laitiers et œufs", 0.16, ["BIO", "SIQO", "NON"]], ["Épicerie", 0.14, ["NON", "NON", "BIO"]], ["Pain et viennoiseries", 0.07, ["NON", "DURABLE"]], ["Surgelés", 0.05, ["NON"]]];
      for (const [famille, part, qualites] of familles) for (const [q, qualite] of qualites.entries()) {
        await db.depense.create({ data: { siteId: site.id, nature: "DENREES", date: versDate(`${m}-${String(5 + q * 6).padStart(2, "0")}`), fournisseur: `Fournisseur ${famille.split(" ")[0]}`, categorie: famille, egalim: qualite,
          montantHT: Math.round(total * cfg.panier * part / qualites.length * (0.92 + alea() * 0.16) * 100) / 100, tauxTva: 5.5 } });
      }
      for (const [categorie, montant] of cfg.frais) await db.depense.create({ data: { siteId: site.id, nature: "FRAIS", date: versDate(`${m}-15`), categorie, montantHT: Math.round(montant * (0.9 + alea() * 0.2)), tauxTva: categorie.startsWith("Assurances") || categorie.startsWith("Amortissements") ? 0 : 20 } });
      for (const [categorie, nb, montantTTC, taux] of cfg.ventes(repasMois)) await db.vente.create({ data: { siteId: site.id, date: versDate(`${m}-28`), categorie, nbRepas: nb, tauxTva: taux, montantHT: Math.round(montantTTC / (1 + taux / 100) * 100) / 100 } });
      await db.inventaire.create({ data: { siteId: site.id, mois: m, valeurHT: 3200 + k * 150 + Math.round(alea() * 400) } });
      if (k === 1) await db.variablePaie.create({ data: { siteId: site.id, mois: m, libelle: "Remplacement congé maladie", montantBrut: 950 } });
    }
    await db.inventaire.create({ data: { siteId: site.id, mois: "2026-08", valeurHT: 3000 } });
  };
  await remplir(scolaire, {
    jours: [1, 2, 4, 5], convives: [["Maternelle", 85], ["Élémentaire", 150], ["Adultes", 14], ["Maternelle", 60, "Goûter"], ["Élémentaire", 70, "Goûter"]], panier: 2.25,
    personnel: [["Sophie Laurent", "Responsable de restauration", 2450, 1, cadre], ["Marc Petit", "Cuisinier", 2050, 1, nonCadre], ["Julie Moreau", "Agent de restauration", 1850, 1, nonCadre], ["Nadia Kaci", "Agent de restauration", 1390, 0.75, nonCadre], ["Paul Henry", "Agent d'entretien", 930, 0.5, nonCadre]],
    frais: [["Énergie (électricité, gaz)", 1150], ["Eau", 260], ["Entretien et maintenance", 420], ["Produits d'entretien", 310], ["Petit matériel et vaisselle", 180], ["Assurances", 210], ["Amortissements", 650], ["Blanchisserie", 140]],
    ventes: (r) => [["Repas élèves / enfants", r["Maternelle"] + r["Élémentaire"], (r["Maternelle"] + r["Élémentaire"]) * 3.8, 5.5], ["Repas adultes", r["Adultes"], r["Adultes"] * 6.9, 5.5], ["Subventions et participations", null, 8500, 0]],
  });
  await remplir(rie, {
    jours: [1, 2, 3, 4, 5], convives: [["Personnel", 118], ["Extérieurs", 9], ["Personnel", 22, "Petit-déjeuner"]], panier: 2.85,
    personnel: [["Thomas Garnier", "Chef gérant", 2600, 1, cadre], ["Inès Robert", "Cuisinière", 2000, 1, nonCadre], ["Luc Bernard", "Plongeur", 1823.03, 1, nonCadre]],
    frais: [["Énergie (électricité, gaz)", 820], ["Eau", 160], ["Entretien et maintenance", 300], ["Produits d'entretien", 210], ["Loyers et charges locatives", 900], ["Assurances", 150], ["Amortissements", 480]],
    ventes: (r) => [["Repas personnel", r["Personnel"], r["Personnel"] * 4.9, 10], ["Repas extérieurs", r["Extérieurs"], r["Extérieurs"] * 9.5, 10], ["Subventions et participations", null, 5200, 0]],
  });
  for (const site of [scolaire, rie]) await db.budget.createMany({ data: [["VENTES", site === scolaire ? 270000 : 205000], ["DENREES", site === scolaire ? 100000 : 85000], ["PERSONNEL", site === scolaire ? 160000 : 115000], ["FRAIS", site === scolaire ? 40000 : 36000]].map(([poste, montant]) => ({ siteId: site.id, annee: 2026, poste: poste as string, montant: montant as number })) });

  // Compte du mois du restaurant scolaire : provisions de décembre, intérim et chiffres de décembre 2025
  await db.provision.createMany({ data: [
    { siteId: scolaire.id, categorie: "Frais de siège", libelle: "Montant mensuel convenu", montantHT: 900, moisDebut: "2026-09" },
    { siteId: scolaire.id, categorie: "Location de véhicules", fournisseur: "Auto Location (démo)", libelle: "Camionnette", montantHT: 390, moisDebut: "2026-09" },
    { siteId: scolaire.id, categorie: "Entretien et maintenance", fournisseur: "Froid Service (démo)", libelle: "Contrat de maintenance", montantHT: 145, moisDebut: "2026-09" },
    { siteId: scolaire.id, categorie: "Petit matériel et vaisselle", fournisseur: "Vaisselle Pro (démo)", libelle: "Assiettes commandées le 10", montantHT: 320, moisDebut: "2026-12", moisFin: "2026-12" },
  ] });
  // Intérim de décembre : une mission facturée avec une heure de trop, une autre en attente de facture
  await db.depense.create({ data: { siteId: scolaire.id, nature: "FRAIS", date: versDate("2026-12-14"), fournisseur: "Agence Renfort (démo)", numeroFacture: "AR-1207", categorie: "Intérim", montantHT: 440.3, tauxTva: 20,
    missions: { create: { siteId: scolaire.id, mois: "2026-12", nom: "Karim D.", poste: "Plongeur", agence: "Agence Renfort (démo)", motif: "Congés", debut: versDate("2026-12-07"), fin: versDate("2026-12-11"), heuresPrevues: 17.5, heuresFacturees: 18.5, tauxHT: 23.8 } } } });
  await db.missionInterim.create({ data: { siteId: scolaire.id, mois: "2026-12", nom: "Léa P.", poste: "Agente de restauration", agence: "Agence Renfort (démo)", motif: "Surcroît d'activité", debut: versDate("2026-12-14"), fin: versDate("2026-12-18"), heuresPrevues: 35, tauxHT: 24.1 } });
  const salariesDemo = await db.salarie.findMany({ where: { siteId: scolaire.id }, orderBy: { id: "asc" } });
  for (const [i, s] of salariesDemo.entries()) await db.heuresSalarie.create({ data: { siteId: scolaire.id, salarieId: s.id, mois: "2026-11", heures: Math.round((s.etp * 151.67 - (i === 1 ? 7 : 0)) * 100) / 100 } });
  await db.variablePaie.create({ data: { siteId: scolaire.id, salarieId: salariesDemo[1].id, mois: "2026-12", nature: "PRIME", libelle: "Prime de fin d'année", montantBrut: 300 } });
  await db.compteReference.createMany({ data: ([["JOURS", 11], ["REPAS", 4150], ["VENTES", 18200], ["DENREES", 6350], ["PERSONNEL", 12600], ["TRANSPORTS", 410], ["GENERAUX", 3380], ["FINANCIERS", 0], ["GESTION", 880]] as const).map(([poste, montant]) => ({ siteId: scolaire.id, mois: "2025-12", poste, montant })) });

  // Cessions de décembre : une acceptée, une à accepter, une du siège ; et la date limite des saisies de novembre et décembre
  await db.cession.createMany({ data: [
    { deSiteId: scolaire.id, versSiteId: rie.id, mois: "2026-12", nature: "DENREES", categorie: "Viandes et poissons", description: "Sauté de dinde, 12 kg", montantHT: 64.8, statut: "ACCEPTEE", repondueLe: new Date(), creePar: scolaire.nom },
    { deSiteId: rie.id, versSiteId: scolaire.id, mois: "2026-12", nature: "FRAIS", categorie: "Personnel prêté ou reçu", description: "Plongeur, 14 h", montantHT: 266, creePar: rie.nom },
    { versSiteId: scolaire.id, mois: "2026-12", nature: "FRAIS", categorie: "Télécoms et informatique", description: "Licences logicielles", montantHT: 120, creePar: "Siège" },
  ] });
  await db.dateCloture.createMany({ data: [{ mois: "2026-11", date: versDate("2026-12-31") }, { mois: "2026-12", date: versDate("2027-01-08") }] });

  // Facturation : le restaurant scolaire facture chaque mois les repas à la mairie d'après les effectifs (tarifs par service et convive)
  await db.siteGestion.update({ where: { id: scolaire.id }, data: { clientNom: "Mairie de Saint-Didier", clientAdresse: "Place de la Mairie, 69370 Saint-Didier", clientSiret: "216 902 000 00015" } });
  await db.siteGestion.update({ where: { id: rie.id }, data: { clientNom: "Martin SAS", clientAdresse: "4 avenue de l'Industrie, 69100 Villeurbanne" } });
  const tarifs: [number, string, string, number, number][] = [
    [scolaire.id, "Déjeuner", "Maternelle", 3.6, 5.5], [scolaire.id, "Déjeuner", "Élémentaire", 3.6, 5.5], [scolaire.id, "Déjeuner", "Adultes", 6.27, 10],
    [scolaire.id, "Goûter", "Maternelle", 0.85, 5.5], [scolaire.id, "Goûter", "Élémentaire", 0.85, 5.5],
    [rie.id, "Déjeuner", "Personnel", 4.45, 10], [rie.id, "Déjeuner", "Extérieurs", 8.64, 10], [rie.id, "Petit-déjeuner", "Personnel", 1.8, 10],
  ];
  await db.tarifRepas.createMany({ data: tarifs.map(([siteId, service, convive, prixHT, tauxTva]) => ({ siteId, service, convive, prixHT, tauxTva })) });
  // Les repas du scolaire sont facturés (septembre à novembre émis, décembre reste à faire) et non saisis en ventes
  await db.vente.deleteMany({ where: { siteId: scolaire.id, categorie: { startsWith: "Repas" } } });
  let numero = 0;
  const num = () => `FA-2026-${String(++numero).padStart(4, "0")}`;
  for (const m of ["2026-09", "2026-10", "2026-11"]) {
    const fin = versDate(`${m}-${joursDuMois(m)}`);
    const groupes = await db.frequentation.groupBy({ by: ["service", "categorie"], where: { siteId: scolaire.id, date: { gte: versDate(`${m}-01`), lte: fin } }, _sum: { nbRepas: true } });
    const lignes = tarifs.filter((t) => t[0] === scolaire.id).map(([, service, convive, prixHT, tauxTva], i) => ({ designation: `${service} · ${convive}`, quantite: groupes.find((g) => g.service === service && g.categorie === convive)?._sum.nbRepas ?? 0, unite: "repas", prixHT, tauxTva, ordre: i + 1 })).filter((l) => l.quantite > 0);
    await db.facture.create({ data: { siteId: scolaire.id, type: "REPAS", mois: m, numero: num(), statut: m === "2026-11" ? "EMISE" : "PAYEE", date: fin, echeance: new Date(fin.getTime() + 30 * 86400000), emiseLe: fin, payeeLe: m === "2026-11" ? null : new Date(fin.getTime() + 25 * 86400000),
      clientNom: "Mairie de Saint-Didier", clientAdresse: "Place de la Mairie, 69370 Saint-Didier", clientSiret: "216 902 000 00015", objet: `Repas servis en ${libelleMois(m).toLowerCase()} (d'après les effectifs saisis)`, lignes: { create: lignes } } });
  }
  // Une mise à disposition de personnel (émise) et une facture exceptionnelle (payée)
  await db.facture.create({ data: { siteId: scolaire.id, type: "MAD", numero: num(), statut: "EMISE", date: versDate("2026-11-30"), echeance: versDate("2026-12-30"), emiseLe: versDate("2026-11-30"),
    clientNom: "Mairie de Saint-Didier", clientAdresse: "Place de la Mairie, 69370 Saint-Didier", objet: "Mise à disposition de personnel – novembre 2026",
    lignes: { create: [{ designation: "Mise à disposition de Julie Moreau (Agent de restauration) – centre de loisirs", quantite: 24, unite: "h", prixHT: 18.42, tauxTva: 20, ordre: 1 }] } } });
  await db.facture.create({ data: { siteId: scolaire.id, type: "EXCEPTIONNELLE", numero: num(), statut: "PAYEE", date: versDate("2026-12-12"), echeance: versDate("2027-01-11"), emiseLe: versDate("2026-12-12"), payeeLe: versDate("2026-12-16"),
    clientNom: "Association des parents d'élèves", objet: "Goûter de Noël", lignes: { create: [{ designation: "Goûter de Noël (buffet)", quantite: 120, unite: "pers.", prixHT: 3.5, tauxTva: 10, ordre: 1 }] } } });

  // Envois des factures fournisseurs au siège par décade : septembre à novembre contrôlés ; décembre : 1re décade envoyée
  // (à corriger pour le restaurant d'entreprise), 2e décade pas encore envoyée
  for (const site of [scolaire, rie]) for (const m of [...moisDemo]) for (const decade of [1, 2, 3]) {
    if (m === "2026-12" && decade > 1) continue;
    const premier = decade === 1 ? 1 : decade === 2 ? 11 : 21, dernier = decade === 1 ? 10 : decade === 2 ? 20 : joursDuMois(m);
    const deps = await db.depense.findMany({ where: { siteId: site.id, date: { gte: versDate(`${m}-${String(premier).padStart(2, "0")}`), lte: versDate(`${m}-${String(dernier).padStart(2, "0")}`) } } });
    const corriger = m === "2026-12" && site === rie;
    const e = await db.envoiDecade.create({ data: { siteId: site.id, mois: m, decade, statut: m === "2026-12" ? (corriger ? "A_CORRIGER" : "ENVOYE") : "CONTROLE",
      envoyeLe: versDate(`${m}-${String(Math.min(dernier + 1, joursDuMois(m))).padStart(2, "0")}`), controleLe: m === "2026-12" ? null : versDate(`${m}-${String(Math.min(dernier + 2, joursDuMois(m))).padStart(2, "0")}`),
      commentaire: corriger ? "Il manque la facture du fournisseur de viandes du 5 décembre." : null,
      nbFactures: deps.length, totalHT: Math.round(deps.reduce((t, d) => t + d.montantHT, 0) * 100) / 100, totalTTC: Math.round(deps.reduce((t, d) => t + d.montantHT * (1 + d.tauxTva / 100), 0) * 100) / 100 } });
    await db.depense.updateMany({ where: { id: { in: deps.map((d) => d.id) } }, data: { envoiId: e.id } });
  }
  // Inventaire détaillé par produit (novembre, restaurant scolaire)
  const invNov = await db.inventaire.findUnique({ where: { siteId_mois: { siteId: scolaire.id, mois: "2026-11" } } });
  if (invNov) {
    const produitsInv: [string, string, string, number, number][] = [
      ["Steak haché charolais 15 %", "Viandes et poissons", "kg", 42, 11.8], ["Filet de colin MSC", "Viandes et poissons", "kg", 30, 12.4], ["Poulet fermier Label Rouge (cuisses)", "Viandes et poissons", "kg", 25, 7.9],
      ["Pommes de terre bio", "Fruits et légumes", "kg", 120, 1.15], ["Carottes bio", "Fruits et légumes", "kg", 60, 1.3], ["Pommes Golden", "Fruits et légumes", "kg", 80, 1.9],
      ["Yaourt nature bio (carton 48)", "Produits laitiers et œufs", "carton", 14, 14.6], ["Emmental râpé", "Produits laitiers et œufs", "kg", 18, 8.4], ["Œufs plein air (plateau 30)", "Produits laitiers et œufs", "pièce", 20, 6.9],
      ["Riz long", "Épicerie", "kg", 90, 1.6], ["Pâtes coquillettes", "Épicerie", "kg", 110, 1.35], ["Huile de colza", "Épicerie", "L", 40, 2.6], ["Farine T55", "Épicerie", "kg", 50, 0.95],
      ["Haricots verts extra-fins", "Surgelés", "kg", 70, 2.8], ["Pain de mie", "Pain et viennoiseries", "pièce", 30, 2.2],
    ];
    await db.ligneInventaire.createMany({ data: produitsInv.map(([produit, famille, unite, quantite, prixUnitaireHT], i) => ({ inventaireId: invNov.id, produit, famille, unite, quantite, prixUnitaireHT, ordre: i + 1 })) });
    await db.inventaire.update({ where: { id: invNov.id }, data: { valeurHT: Math.round(produitsInv.reduce((t, p) => t + p[3] * p[4], 0) * 100) / 100 } });
  }

  // Deuxième menu, attribué au code GES-0002 (restaurant d'entreprise) et modifiable par lui
  const carteRie = await db.carteMenu.create({ data: { nom: "Menu restaurant d'entreprise", description: "Menu propre au restaurant d'entreprise Martin", siteId: rie.id, ordre: 1 } });
  const menusPrincipaux = await db.menu.findMany({ where: { carteId: carte.id, repas: "MIDI" }, include: { plats: true }, orderBy: { date: "asc" }, take: 7 });
  for (const m of menusPrincipaux) await db.menu.create({ data: { carteId: carteRie.id, date: m.date, repas: "MIDI", publie: true, plats: { create: m.plats.map((x) => ({ recetteId: x.recetteId, composante: x.composante, ordre: x.ordre })) } } });

  // HACCP (cuisine centrale) : réceptions d'hier avec leurs lots, pour la traçabilité de la production
  const hier = ajouterJours(versDate(aujourdhuiISO()), -1);
  const utilises = await db.produit.findMany({ where: { ingredients: { some: {} } }, include: { fournisseur: true } });
  const parFournisseur = new Map<string, typeof utilises>();
  for (const pr of utilises) { const k = pr.fournisseur?.nom ?? "Fournisseur divers"; parFournisseur.set(k, [...(parFournisseur.get(k) ?? []), pr]); }
  let numLot = 1;
  for (const [nomF, prods] of parFournisseur) {
    const quantiteDe = (u: string) => (u === "g" || u === "ml" ? 200000 : 400);
    await db.haccpReception.create({ data: {
      espace: "cuisine", le: new Date(hier.getTime() + 7 * 3600000), fournisseurId: prods[0].fournisseurId, fournisseur: nomF, bonLivraison: `BL-${2400 + numLot}`, tCamion: 2.5,
      points: { "Propreté du camion": true, "Emballages intacts": true, "Étiquetage complet (DLC, lot, origine)": true, "Aspect et odeur des produits": true, "Estampille sanitaire présente": true },
      conforme: true, auteur: "Équipe cuisine",
      lots: { create: prods.flatMap((pr) => [0, 1].map((k) => ({
        espace: "cuisine", produitId: pr.id, produitNom: pr.nom, numeroLot: `L${String(numLot++).padStart(4, "0")}-${k ? "B" : "A"}`,
        dlc: ajouterJours(hier, k ? 12 : 4), quantite: quantiteDe(pr.uniteBase) / 2, restant: quantiteDe(pr.uniteBase) / 2, unite: pr.uniteBase, temperature: 2.8, origine: pr.origine,
      }))) },
    } });
  }
  // Modules Fiches et référentiels / Commandes fournisseurs : la cuisine centrale (GES-0003) et le restaurant scolaire (commandes du site)
  await db.siteGestion.update({ where: { code: "GES-0003" }, data: { modules: { push: ["referentiels", "fournisseurs"] } } });
  await db.siteGestion.update({ where: { id: scolaire.id }, data: { modules: { push: "fournisseurs" } } });
  const jour = (n: number) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); return new Date(d.getTime() + n * 86400000); };
  await db.commandeFournisseur.create({ data: { numero: "BC-2026-0001", fournisseurId: laitier.id, statut: "RECUE", origine: "BESOINS", dateLivraison: jour(-3), modeEnvoi: "PORTAIL", creePar: "Marc Lefèvre", creeLe: jour(-6), envoyeLe: jour(-6), envoyePar: "Marc Lefèvre", confirmeLe: jour(-5), referenceFournisseur: "LC-99812", recueLe: jour(-3), bonLivraison: "BL-55120",
    lignes: { create: [{ produitId: creme.id, quantite: 6, prixCond: 19.8, quantiteRecue: 6, prixRecu: 19, numeroLot: "CR2612A", conforme: true }, { produitId: yaourt.id, quantite: 10, prixCond: 11.5, quantiteRecue: 10, prixRecu: 11.5, numeroLot: "YN4410", conforme: true }] } } });
  await db.commandeFournisseur.create({ data: { numero: "BC-2026-0002", fournisseurId: epicerie.id, statut: "ENVOYEE", origine: "MANUELLE", dateLivraison: jour(2), modeEnvoi: "EDI", creePar: "Marc Lefèvre", envoyeLe: new Date(), envoyePar: "Marc Lefèvre",
    lignes: { create: [{ produitId: pates.id, quantite: 8, prixCond: 8.2 }, { produitId: fond.id, quantite: 4, prixCond: 11 }, { produitId: oeuf.id, quantite: 10, prixCond: 7.5 }, { produitId: vinaigrette.id, quantite: 6, prixCond: 9 }] } } });
  await db.commandeFournisseur.create({ data: { numero: "BC-2026-0003", fournisseurId: primeur.id, siteId: scolaire.id, statut: "BROUILLON", dateLivraison: jour(1), modeEnvoi: "EMAIL", creePar: "Mme Laurent",
    lignes: { create: [{ produitId: pomme.id, quantite: 3, prixCond: 12 }, { produitId: salade.id, quantite: 4, prixCond: 9 }] } } });
  await parametresHaccp("cuisine");
  for (const e of await db.haccpEquipement.findMany({ where: { espace: "cuisine" } }))
    await db.haccpReleve.create({ data: { equipementId: e.id, le: new Date(hier.getTime() + 8 * 3600000), valeur: e.tMax !== null ? e.tMax - 1 : 2, conforme: true, auteur: "Équipe cuisine" } });

  // Accès clients : adresses autorisées par établissement (direction@demo.fr a accès à deux sites)
  const acces: [string, number][] = [["ecole@demo.fr", ecole.id], ["ehpad@demo.fr", ehpad.id], ["entreprise@demo.fr", entreprise.id], ["direction@demo.fr", ecole.id], ["direction@demo.fr", ehpad.id]];
  await db.accesEtablissement.createMany({ data: acces.map(([email, etablissementId]) => ({ email, etablissementId })) });
  const liens = await db.etablissement.findMany({ select: { nom: true, lienAcces: true } });
  console.log("Données d'exemple créées.\nCuisine : admin@demo.fr / demo-admin-2026, cuisine@demo.fr / demo-cuisine-2026 (directeur de cuisine centrale), clientele@demo.fr / demo-clientele-2026 (chargée de clientèle)\nChauffeur : chauffeur@demo.fr / demo-chauffeur-2026\nDirecteur de secteur : directeur@demo.fr / demo-directeur-2026\nEspace gestion (/gestion/connexion) : GES-0001, GES-0002 ou GES-0003 (cuisine centrale) / demo-gestion-2026");
  // Horaires de réception (exemple)
  await db.etablissement.updateMany({ where: { nom: "EHPAD d'Arnas" }, data: { livrerApres: "15:00", livrerAvant: "18:30" } });
  // Une seule cuisine centrale (GES-0003) : stock, HACCP, tournées et bons de la cuisine lui sont rattachés
  await rattacherCuisineUnique(db);
  for (const l of liens) console.log(`Lien client ${l.nom} : /acces/${l.lienAcces}`);
}

main().finally(() => db.$disconnect());
