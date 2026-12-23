import { test } from "node:test";
import assert from "node:assert/strict";
import { axesAmelioration, type DonneesAxes, type MoisAnalyse } from "../lib/axes-calcul";

const mois = (m: string, x: Partial<MoisAnalyse> = {}): MoisAnalyse => ({ mois: m, repas: 1000, denrees: 2000, personnel: 1500, interim: 0, familles: new Map([["Épicerie", 800], ["Surgelés", 1200]]), frais: new Map([["Eau", 300]]), ...x });
const donnees = (x: Partial<DonneesAxes> = {}): DonneesAxes => ({
  base: mois("2026-11"), nomMois: "novembre 2026", avant: [mois("2026-08", { repas: 0, denrees: 0, personnel: 1500 }), mois("2026-09"), mois("2026-10")], enCours: null,
  ca: 5000, resultat: 1200, repasN1: null, coutDenreeCible: null, ventes: [], sansPrix: [], ...x,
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
