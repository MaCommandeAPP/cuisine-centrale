// Accueil du siège : périodes, comparaisons, totaux, filtre des sites et suivi des saisies.
import { test } from "node:test";
import assert from "node:assert/strict";
import { avancement, blocsMasques, bornesComparaison, bornesPeriode, ecartAvec, messageRelance, sitesDuFiltre, totaliser, totaliserBudget, type AnalyseLue, type Saisie } from "../lib/siege-calcul";

const analyse = (x: Partial<AnalyseLue>): AnalyseLue => ({ repas: 0, ventesHT: 0, denrees: 0, personnel: 0, fraisHT: 0, etp: 0, egalim: { total: 0, durable: 0, bio: 0 }, budget: { VENTES: null, DENREES: null, PERSONNEL: null, FRAIS: null }, ...x });

test("la période va du début du mois, du trimestre ou de l'année jusqu'au mois choisi", () => {
  assert.deepEqual(bornesPeriode("2026-11", "mois"), { debut: "2026-11", fin: "2026-11" });
  assert.deepEqual(bornesPeriode("2026-11", "trimestre"), { debut: "2026-10", fin: "2026-11" });
  assert.deepEqual(bornesPeriode("2026-01", "trimestre"), { debut: "2026-01", fin: "2026-01" });
  assert.deepEqual(bornesPeriode("2026-11", "annee"), { debut: "2026-01", fin: "2026-11" });
});

test("la comparaison garde la même durée", () => {
  assert.deepEqual(bornesComparaison({ debut: "2026-01", fin: "2026-01" }, "avant", "mois"), { debut: "2025-12", fin: "2025-12" });
  assert.deepEqual(bornesComparaison({ debut: "2026-10", fin: "2026-11" }, "avant", "trimestre"), { debut: "2026-08", fin: "2026-09" });
  assert.deepEqual(bornesComparaison({ debut: "2026-01", fin: "2026-11" }, "n1", "annee"), { debut: "2025-01", fin: "2025-11" });
  assert.deepEqual(bornesComparaison({ debut: "2026-01", fin: "2026-11" }, "avant", "annee"), { debut: "2025-01", fin: "2025-11" });
  assert.equal(bornesComparaison({ debut: "2026-01", fin: "2026-01" }, "budget", "mois"), null);
});

test("les moyennes se calculent sur les totaux, pas site par site", () => {
  const t = totaliser([
    analyse({ repas: 100, ventesHT: 1000, denrees: 200, personnel: 300, fraisHT: 100, egalim: { total: 200, durable: 100, bio: 20 } }),
    analyse({ repas: 300, ventesHT: 1000, denrees: 900, personnel: 400, fraisHT: 100, egalim: { total: 800, durable: 100, bio: 80 } }),
  ]);
  assert.deepEqual([t.repas, t.resultat, t.coutRepas, t.denreesRepas, t.partPersonnel, t.egalim, t.bio], [400, 0, 5, 2.75, 35, 20, 10]);
  assert.equal(totaliser([]).coutRepas, null);
});

test("un poste sans budget sur l'un des sites n'a pas de total", () => {
  const complet = { VENTES: 1000, DENREES: 300, PERSONNEL: 400, FRAIS: 100 };
  assert.equal(totaliserBudget([analyse({ budget: complet }), analyse({ budget: complet })]).resultat, 400);
  const b = totaliserBudget([analyse({ budget: complet }), analyse({ budget: { ...complet, FRAIS: null } })]);
  assert.deepEqual([b.ca, b.frais, b.resultat], [2000, null, null]);
  assert.equal(totaliserBudget([]).ca, null);
});

test("écart : sens, référence négative ou absente", () => {
  assert.deepEqual(ecartAvec(110, 100, "pourcent", "hausse"), { valeur: 10, ton: "bon" });
  assert.deepEqual(ecartAvec(110, 100, "pourcent", "baisse"), { valeur: 10, ton: "mauvais" });
  assert.deepEqual(ecartAvec(-50, -100, "ecart", "hausse"), { valeur: 50, ton: "bon" });
  assert.deepEqual(ecartAvec(100.01, 100, "pourcent", "hausse"), { valeur: 0, ton: "neutre" });
  assert.equal(ecartAvec(10, 0, "pourcent", "hausse"), null);
  assert.equal(ecartAvec(10, null, "ecart", "hausse"), null);
});

test("filtre des sites ; un filtre qui ne trouve rien montre tous les sites", () => {
  const sites = [{ id: 1, type: "EHPAD", directeurId: 7 }, { id: 2, type: "Crèche", directeurId: null }, { id: 3, type: "Crèche", directeurId: 7 }];
  const ids = (f?: string) => sitesDuFiltre(sites, f).map((s) => s.id);
  assert.deepEqual([ids(), ids("s:2"), ids("t:Crèche"), ids("d:7"), ids("d:0"), ids("s:99"), ids("n'importe quoi")], [[1, 2, 3], [2], [2, 3], [1, 3], [2], [1, 2, 3], [1, 2, 3]]);
});

test("avancement et relance d'un site", () => {
  const c = (etat: Saisie["etat"]): Saisie => ({ etat, texte: "", page: "" });
  assert.equal(avancement([c("fait"), c("manque"), c("partiel"), c("fait"), c("attente"), c("sans")]), 50);
  assert.equal(avancement([c("sans"), c("attente")]), null);
  assert.equal(messageRelance({ nom: "École", responsable: null }, "novembre 2026", [], null), null);
  const m = messageRelance({ nom: "École", responsable: "Mme Laurent" }, "novembre 2026", ["Inventaire : non saisi"], "05/12/2026")!;
  assert.match(m, /^Bonjour Mme Laurent,/); assert.match(m, /- Inventaire : non saisi/); assert.match(m, /05\/12\/2026/);
});

test("blocs masqués : les noms inconnus sont ignorés", () => assert.deepEqual(blocsMasques("taches.autre.sites"), ["taches", "sites"]));
