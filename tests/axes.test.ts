import { test } from "node:test";
import assert from "node:assert/strict";
import { axesAmelioration, type Cuisine, type DonneesAxes, type MoisAnalyse } from "../lib/axes-calcul";

const mois = (m: string, x: Partial<MoisAnalyse> = {}): MoisAnalyse => ({ mois: m, repas: 1000, denrees: 2000, personnel: 1500, interim: 0, familles: new Map([["Épicerie", 800], ["Surgelés", 1200]]), frais: new Map([["Eau", 300]]), ...x });
const donnees = (x: Partial<DonneesAxes> = {}): DonneesAxes => ({
  base: mois("2026-11"), nomMois: "novembre 2026", avant: [mois("2026-08", { repas: 0, denrees: 0, personnel: 1500 }), mois("2026-09"), mois("2026-10")], enCours: null,
  ca: 5000, resultat: 1200, repasN1: null, coutDenreeCible: null, ventes: [], sansPrix: [], cuisine: null, transports: 0, heuresSup: 0, fraisPort: 0, stock: null, jours: 20, impayes: [], budget: [], ...x,
});
const cles = (x?: Partial<DonneesAxes>) => axesAmelioration(donnees(x)).map((a) => [a.cle, a.gain === null ? null : Math.round(a.gain)]);

test("axes : sans écart, il reste la révision des prix ; un mois sans repas ne fausse pas la moyenne", () => {
  assert.deepEqual(cles(), [["prix", 50]]);
});

test("axes : denrées, personnel et frais en hausse, classés par gain", () => {
  const base = mois("2026-11", { denrees: 2300, personnel: 2000, familles: new Map([["Épicerie", 800], ["Surgelés", 1500]]), frais: new Map([["Eau", 450], ["Télécom", 900]]) });
  assert.deepEqual(cles({ base }), [["personnel", 500], ["denrees", 300], ["frais", 150]]);
  assert.match(axesAmelioration(donnees({ base }))[1].constat, /2,30 €.*2,00 €.*Surgelés/);
});

test("axes : le mois en cours remplace le dernier mois fini pour les denrées, et l'objectif du site passe avant la moyenne", () => {
  assert.deepEqual(cles({ enCours: mois("2026-12", { repas: 500, denrees: 1100 }) })[0], ["denrees", 200]);
  assert.deepEqual(cles({ coutDenreeCible: 1.9 })[0], ["denrees", 100]);
});

test("axes : une facture trimestrielle ne se compare qu'aux mois où elle tombe", () => {
  const avec = (m: string, eau: number) => mois(m, { frais: eau ? new Map([["Eau", eau]]) : new Map() });
  assert.deepEqual(cles({ base: avec("2026-11", 900), avant: [avec("2026-05", 900), avec("2026-08", 900), avec("2026-09", 0), avec("2026-10", 0)] }), [["prix", 50]]);
});

test("axes : prix manquants et résultat négatif d'abord, puis clients sous la moyenne et repas perdus", () => {
  const ventes = [{ client: "Crèche A", designation: "Déjeuner · Adulte", quantite: 500, prixHT: 4 }, { client: "Crèche B", designation: "Déjeuner · Adulte", quantite: 500, prixHT: 6 }];
  assert.deepEqual(cles({ sansPrix: ["Crèche C"], resultat: -400, ventes, repasN1: 1200 }), [["tarifs", null], ["equilibre", null], ["volume", 600], ["prix", 500]]);
});

const client = (nom: string, denrees: number, ca: number, livraisons = 10) => ({ nom, repas: 200, livraisons, denrees, ca });
const cuisine = (x: Partial<Cuisine> = {}): Cuisine => ({
  repas: 1000, theorique: 1950, couverture: 1, produitsSansPrix: [], hausses: [],
  plats: ["A", "B", "C"].map((nom) => ({ nom, composante: "Plat", convive: "Adulte", quantite: 100, cout: 1 })),
  clients: ["Un", "Deux", "Trois"].map((nom) => client(nom, 400, 1000)), ...x,
});

test("axes cuisine : rien à signaler quand recettes, clients et livraisons sont dans la moyenne", () => {
  assert.deepEqual(cles({ cuisine: cuisine(), transports: 300 }), [["prix", 50]]);
});

test("axes cuisine : écart recettes-achats, plat cher et hausse de prix", () => {
  const plats = [...cuisine().plats, { nom: "Gigot", composante: "Plat", convive: "Adulte", quantite: 100, cout: 3 }];
  const hausses = [{ nom: "Beurre", conditionnement: "carton", avant: 10, apres: 12, surcout: 80 }, { nom: "Riz", conditionnement: "sac", avant: 10, apres: 10.1, surcout: 900 }];
  // Gigot : 3 € contre 1,50 € en moyenne sur 100 portions, une fois sur deux
  assert.deepEqual(cles({ cuisine: cuisine({ theorique: 1600, plats, hausses }) }), [["pertes", 400], ["hausses", 80], ["plats", 75]]);
});

test("axes cuisine : client peu rentable et livraison à perte ; muets si trop de recettes sans prix", () => {
  const clients = [client("Un", 400, 1000), client("Deux", 400, 1000), client("Trois", 400, 500)];
  // Moyenne 48 % : « Trois » devrait payer 833 € ; chaque passage coûte 20 € et il en reste 10 € par livraison
  assert.deepEqual(cles({ cuisine: cuisine({ clients }), transports: 600 }), [["rentabilite", 333], ["livraisons", 100], ["prix", 50]]);
  assert.deepEqual(cles({ cuisine: cuisine({ clients, couverture: 0.5, theorique: 900 }), transports: 600 }), [["produits", null], ["prix", 50]]);
});

test("axes : heures, port, stock, impayés et budget, sans gain compté deux fois", () => {
  const r = cles({ heuresSup: 300, fraisPort: 60, stock: 1500, impayes: [{ client: "Mairie", numero: "FA-1", echeance: "01/11/2026", ttc: 500 }], budget: [{ poste: "Denrées", prevu: 1800, reel: 2000 }, { poste: "Frais", prevu: null, reel: 900 }] });
  assert.deepEqual(r, [["port", 60], ["heures", null], ["stock", null], ["impayes", null], ["budget", null]]);
});
