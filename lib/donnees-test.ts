// Données de test d'une société : une cuisine centrale fictive, ses 18 clients, 4 menus, un an de commandes et de gestion,
// ajoutés à côté de ce qui existe déjà. Rien n'est effacé ; seuls les produits sans prix en reçoivent un.
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { nouveauJeton } from "./acces";
import { grammageConvive, importerBibliotheque, installerFournisseurs } from "./bibliotheque";
import { bibliothequeFiches } from "./bibliotheque-recettes";
import { ajouterJours, aujourdhuiISO, heureLimiteCommande, versDate, versISO } from "./dates";
import { CLIENTS, CONVIVES, MENUS, SITE_TEST, TOURNEES, estOuvert, fichesUtilisees, lignesCommande, platsDuJour, prixTest, type CleMenu, type RepasTest } from "./donnees-test-calcul";
import { chargerGestion, creerSiteTest, retirerGestion, type RepasServi } from "./donnees-test-gestion";
import { repasDeCommande, SERVICE_DU_REPAS } from "./repas";

const NOMS_CLIENTS = CLIENTS.map((c) => c.nom);
const NOMS_MENUS = Object.values(MENUS).map((m) => m.nom);
const TEXTURES = ["Normale", "Hachée", "Mixée"];
const JOURS_MENUS = 42; // menus publiés d'avance
const JOURS_COMMANDES = 21; // commandes déjà passées d'avance ; au-delà, à vous de commander
const cle = (s: string) => s.toLowerCase().replace(/s$/, "");
/** Coupe une grande liste pour les insertions groupées. */
const lots = <T,>(l: T[], n: number) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n));

/** Référentiels : convives, grossistes, fiches et prix nécessaires aux menus. Ce qui existe est repris. */
async function preparerFiches() {
  const convives = new Map<string, number>(), nomConvive = new Map<string, string>(); // nom de test → id et nom dans la société
  const existants = await db.typeConvive.findMany({ orderBy: { ordre: "asc" } });
  let ordre = Math.max(0, ...existants.map((c) => c.ordre));
  for (const nom of CONVIVES) {
    const ex = existants.find((c) => cle(c.nom) === cle(nom));
    if (ex && !ex.actif) await db.typeConvive.update({ where: { id: ex.id }, data: { actif: true } });
    nomConvive.set(nom, ex?.nom ?? nom);
    convives.set(nom, ex?.id ?? (await db.typeConvive.create({ data: { nom, ordre: ++ordre } })).id);
  }

  await installerFournisseurs();
  const utilisees = fichesUtilisees();
  const deja = new Set((await db.recette.findMany({ select: { nom: true } })).map((r) => r.nom.toLowerCase()));
  await importerBibliotheque([...utilisees.keys()]);
  const nouvelles = [...utilisees.keys()].filter((n) => !deja.has(n.toLowerCase()));
  // Plats : textures hachée et mixée pour les EHPAD et les crèches (fiches créées ici seulement)
  await db.recette.updateMany({ where: { nom: { in: nouvelles.filter((n) => utilisees.get(n) === "Plat") } }, data: { textures: TEXTURES } });

  const recettes = await db.recette.findMany({ include: { ingredients: { include: { grammages: true, produit: true } } }, orderBy: { id: "asc" } });
  const parNom = new Map<string, (typeof recettes)[number]>();
  for (const r of recettes) if (!parNom.has(r.nom.toLowerCase())) parNom.set(r.nom.toLowerCase(), r);
  const recette = (nom: string) => parNom.get(nom.toLowerCase())!;

  // Fiches modèles déjà importées avant un nouveau type de convive : leurs grammages manquants
  const modeles = new Map(bibliothequeFiches().map((f) => [f.nom.toLowerCase(), new Map(f.ingredients)]));
  const manquants: Prisma.GrammageCreateManyInput[] = [];
  for (const nom of utilisees.keys()) for (const i of recette(nom).ingredients) {
    const gAdulte = modeles.get(nom.toLowerCase())?.get(i.produit.nom);
    if (gAdulte === undefined) continue;
    for (const [convive, typeConviveId] of convives) if (!i.grammages.some((g) => g.typeConviveId === typeConviveId))
      manquants.push({ ingredientId: i.id, typeConviveId, quantite: grammageConvive(gAdulte, i.produit.uniteBase, convive) });
  }
  if (manquants.length) await db.grammage.createMany({ data: manquants });

  // Prix d'essai, uniquement pour les produits de ces fiches qui n'en ont pas
  const produits = new Map([...utilisees.keys()].flatMap((n) => recette(n).ingredients.map((i) => [i.produitId, i.produit] as const)));
  for (const p of produits.values()) if (!p.prixCond) await db.produit.update({ where: { id: p.id }, data: { prixCond: prixTest(p) } });
  return { convives, nomConvive, recette };
}

async function charger() {
  const { convives, nomConvive, recette } = await preparerFiches();
  await db.parametres.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  const cuisineId = await creerSiteTest(SITE_TEST, [...nomConvive.values()]);

  const tournees: number[] = [];
  for (const t of TOURNEES) {
    const v = await db.vehicule.create({ data: { nom: t.vehicule, immatriculation: t.immatriculation, longueurUtile: 4.5, largeurUtile: 1.62, hauteurUtile: 1.72, chargeUtile: 1200, capacite: 130, cuisineId } });
    const c = await db.chauffeur.create({ data: { nom: t.chauffeur, permis: "B", vehiculeId: v.id, cuisineId } });
    tournees.push((await db.tournee.create({ data: { nom: t.nom, couleur: t.couleur, heureDepart: "13:30", chauffeurId: c.id, vehiculeId: v.id, cuisineId } })).id);
  }

  const cartes = new Map<CleMenu, number>();
  for (const [i, k] of (Object.keys(MENUS) as CleMenu[]).entries()) cartes.set(k, (await db.carteMenu.create({ data: { ...MENUS[k], ordre: 100 + i } })).id);

  const rangs = [0, 0, 0];
  const clients = new Map<string, number>();
  for (const c of CLIENTS) {
    const e = await db.etablissement.create({ data: {
      nom: c.nom, type: c.type, adresse: c.adresse, latitude: c.lat, longitude: c.lon, contact: c.contact, joursAvance: c.joursAvance, heureLimite: c.heureLimite,
      lienAcces: nouveauJeton(), carteId: cartes.get(c.menu)!, tourneeId: tournees[c.tournee], ordreTournee: ++rangs[c.tournee], cuisineId, siteId: cuisineId,
      convives: { create: c.effectifs.map(([nom]) => ({ typeConviveId: convives.get(nom)! })) },
      services: { create: c.jours.flatMap((jour) => c.repas.map((repas) => ({ jour, repas }))) },
    } });
    clients.set(c.nom, e.id);
  }

  // Du premier jour du même mois l'an dernier à aujourd'hui, puis les semaines à venir
  const aujourdhui = versDate(aujourdhuiISO()), maintenant = new Date();
  const debut = new Date(Date.UTC(aujourdhui.getUTCFullYear() - 1, aujourdhui.getUTCMonth(), 1));
  const jours: Date[] = [];
  for (let d = debut; d <= ajouterJours(aujourdhui, JOURS_MENUS); d = ajouterJours(d, 1)) jours.push(d);

  const menusDuJour = (d: Date): { k: CleMenu; repas: RepasTest }[] => (Object.keys(MENUS) as CleMenu[]).flatMap((k): { k: CleMenu; repas: RepasTest }[] =>
    k === "ehpad" ? [{ k, repas: "MIDI" }, { k, repas: "SOIR" }] : d.getUTCDay() % 6 ? [{ k, repas: "MIDI" }] : []);
  const aCreer = jours.flatMap((date) => menusDuJour(date).map((m) => ({ ...m, date })));
  const crees = await db.menu.createManyAndReturn({ data: aCreer.map((m) => ({ carteId: cartes.get(m.k)!, date: m.date, repas: m.repas, publie: true })) });
  const idMenu = new Map(crees.map((m) => [`${m.carteId}|${versISO(m.date)}|${m.repas}`, m.id]));
  const plats = aCreer.flatMap((m) => platsDuJour(m.k, m.date, m.repas).map((p, ordre) => ({
    menuId: idMenu.get(`${cartes.get(m.k)}|${versISO(m.date)}|${m.repas}`)!, recetteId: recette(p.nom).id, composante: p.composante, ordre, option: p.option ?? null,
  })));
  for (const l of lots(plats, 5000)) await db.platMenu.createMany({ data: l });

  const texturesDe = (nom: string) => recette(nom).textures;
  const composantes = fichesUtilisees(), servis: RepasServi[] = [];
  let nbCommandes = 0;
  const finCommandes = ajouterJours(aujourdhui, JOURS_COMMANDES);
  for (const semaine of lots(jours.filter((d) => d <= finCommandes), 14)) {
    const commandes = semaine.flatMap((date) => CLIENTS.filter((c) => estOuvert(c, date)).flatMap((c) => c.repas.map((repas) => {
      // Passée quelques heures avant la limite (jamais dans le futur)
      const limite = heureLimiteCommande(date, c.joursAvance, c.heureLimite);
      const envoyeeLe = new Date(Math.min(limite.getTime() - (3 + (date.getUTCDate() % 5) * 4) * 3600000, maintenant.getTime()));
      const passee = date <= aujourdhui;
      return {
        lignes: lignesCommande(c, date, repas, texturesDe),
        data: { etablissementId: clients.get(c.nom)!, date, repas, statut: passee ? "LIVREE" as const : "ENVOYEE" as const, envoyeeLe, creeLe: envoyeeLe, majLe: envoyeeLe, verrouilleeLe: passee ? limite : null },
      };
    })));
    if (!commandes.length) continue;
    const ids = new Map((await db.commande.createManyAndReturn({ data: commandes.map((c) => c.data) })).map((c) => [`${c.etablissementId}|${versISO(c.date)}|${c.repas}`, c.id]));
    const lignes = commandes.flatMap((c) => c.lignes.map((l) => ({
      commandeId: ids.get(`${c.data.etablissementId}|${versISO(c.data.date)}|${c.data.repas}`)!, recetteId: recette(l.plat).id, typeConviveId: convives.get(l.convive)!, texture: l.texture, quantite: l.quantite, option: l.option,
    })));
    for (const l of lots(lignes, 4000)) await db.ligneCommande.createMany({ data: l });
    nbCommandes += commandes.length;
    // Repas servis jusqu'à aujourd'hui : effectifs et factures de la gestion
    for (const { data, lignes: l } of commandes) if (data.date <= aujourdhui)
      for (const [convive, nb] of repasDeCommande(l.map((x) => ({ ...x, recetteId: recette(x.plat).id, recette: { composante: composantes.get(x.plat)! }, typeConvive: { nom: nomConvive.get(x.convive)! } }))))
        servis.push({ etablissementId: data.etablissementId, date: data.date, service: SERVICE_DU_REPAS[data.repas], convive, nb });
  }
  const gestion = await chargerGestion(cuisineId, debut, servis, nomConvive);
  return { ...gestion, clients: clients.size, menus: crees.length, commandes: nbCommandes, du: versISO(debut), au: versISO(finCommandes), menusJusquau: versISO(jours.at(-1)!) };
}

export const donneesTestPresentes = async () => (await db.etablissement.count({ where: { nom: { in: NOMS_CLIENTS } } })) + (await db.siteGestion.count({ where: { code: SITE_TEST.code } })) > 0;

/** Ajoute les données de test. En cas d'échec, ce qui avait été ajouté est retiré. */
export async function chargerDonneesTest() {
  if (await donneesTestPresentes()) throw new Error("Les données de test sont déjà dans cette société. Pour les recharger, retirez-les d'abord (--retirer).");
  try { return await charger(); } catch (e) { await retirerDonneesTest(); throw e; }
}

/**
 * Retire la cuisine centrale de test (salariés, achats, factures, HACCP…), ses clients avec leurs commandes, les menus et les tournées.
 * Gardés : fiches recettes, produits, prix, fournisseurs et types de convives (réutilisables).
 */
export async function retirerDonneesTest() {
  const etablissement = { nom: { in: NOMS_CLIENTS } };
  const [commandes, clients, menus] = await db.$transaction([
    db.commande.deleteMany({ where: { etablissement } }),
    db.etablissement.deleteMany({ where: etablissement }),
    db.carteMenu.deleteMany({ where: { nom: { in: NOMS_MENUS } } }),
    db.tournee.deleteMany({ where: { nom: { in: TOURNEES.map((t) => t.nom) } } }),
    db.chauffeur.deleteMany({ where: { nom: { in: TOURNEES.map((t) => t.chauffeur) } } }),
    db.vehicule.deleteMany({ where: { immatriculation: { in: TOURNEES.map((t) => t.immatriculation) } } }),
  ]);
  await retirerGestion(SITE_TEST.code);
  return { clients: clients.count, commandes: commandes.count, menus: menus.count };
}
