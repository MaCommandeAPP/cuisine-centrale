// Apps de l'accueil : app et page de menu retrouvées d'après l'adresse affichée.
import { test } from "node:test";
import assert from "node:assert/strict";
import { appsTelephone, appsVisibles, chercherApps, estAccueil, ongletsVisibles, sousOnglets, trouverPage, type AppModule, type EspaceApps } from "../lib/apps";
import { fondValide } from "../lib/fond-accueil";

const page = (href: string, plus = {}) => ({ href, titre: href, icone: "accueil", ...plus });
const app = (cle: string, pages: AppModule["pages"], plus = {}): AppModule => ({ cle, titre: cle, icone: "accueil", detail: "", pages, ...plus });
const apps = [
  app("production", [page("/"), page("/commandes"), page("/production"), page("/conditionnement"), page("/production/historique")], { principale: true }),
  app("conditionnement", [page("/conditionnement/contenants"), page("/conditionnement/formats", { chemins: ["/conditionnement/regles"] })]),
  app("clients", [page("/admin/etablissements"), page("/client", { nouvelOnglet: true })], { principale: true }),
  app("haccp", [page("/haccp/3"), page("/haccp/3/receptions")]),
  app("compte", [page("/compte")], { sansTuile: true }),
];
const ici = (chemin: string) => { const t = trouverPage(apps, chemin); return t && `${t.app.cle} ${t.page.href}`; };

test("la page la plus précise l'emporte", () => {
  assert.equal(ici("/production"), "production /production");
  assert.equal(ici("/production/historique/12"), "production /production/historique");
  assert.equal(ici("/conditionnement"), "production /conditionnement");
  assert.equal(ici("/conditionnement/contenants"), "conditionnement /conditionnement/contenants");
  assert.equal(ici("/conditionnement/regles"), "conditionnement /conditionnement/formats");
  assert.equal(ici("/haccp/3/receptions"), "haccp /haccp/3/receptions");
});

test("une fiche ouverte reste dans l'app de sa liste", () => {
  assert.equal(ici("/admin/etablissements/8"), "clients /admin/etablissements");
  assert.equal(ici("/commandes/4/2026-12-23/MIDI"), "production /commandes");
});

test("« / » ne vaut que pour elle-même, et les liens vers un autre site ne comptent pas", () => {
  assert.equal(ici("/"), "production /");
  assert.equal(ici("/inconnue"), null);
  assert.equal(ici("/client"), null);
  assert.equal(ici("/haccp/30"), null);
});

test("tuiles de l'accueil et barre du téléphone", () => {
  const e: EspaceApps = { contexte: "", accueil: "/x", nom: "", sousTitre: "", sigle: "", logo: null, estProfil: true, apps };
  assert.deepEqual(appsVisibles(e).map((a) => a.cle), ["production", "conditionnement", "clients", "haccp"]);
  assert.deepEqual(appsTelephone(e).map((a) => a.cle), ["production", "conditionnement", "clients"]);
  assert.deepEqual(appsTelephone(e, 2).map((a) => a.cle), ["production", "clients"]);
});

test("sous-onglets : un par groupe de pages, avec sa première page", () => {
  const gestion = app("gestion", [page("/g/compte", { onglet: "Compte" }), page("/g/compte/n-1", { onglet: "Compte" }), page("/g/budget", { onglet: "Pilotage" })]);
  assert.deepEqual(sousOnglets(gestion), [{ titre: "Compte", href: "/g/compte" }, { titre: "Pilotage", href: "/g/budget" }]);
  assert.deepEqual(sousOnglets(app("un", [page("/a", { onglet: "Seul" })])), []);
  assert.deepEqual(sousOnglets(apps[0]), []);
});

test("recherche de l'accueil : sans accents, par nom d'abord, puis par page", () => {
  const liste = [
    app("commandes", [page("/a", { titre: "Prévisionnel" })], { titre: "Commandes fournisseurs" }),
    app("cuisine", [page("/b", { titre: "Commandes reçues" })], { titre: "Production" }),
  ];
  const cles = (q: string) => chercherApps(liste, q).map((a) => a.cle);
  assert.deepEqual(cles("  "), ["commandes", "cuisine"]);
  assert.deepEqual(cles("previsionnel"), ["commandes"]);
  assert.deepEqual(chercherApps([...liste].reverse(), "commandes").map((a) => a.cle), ["commandes", "cuisine"]);
  assert.deepEqual(cles("zzz"), []);
});

test("fond d'écran : une valeur inconnue revient au fond par défaut", () => {
  assert.equal(fondValide("potager"), "potager");
  assert.equal(fondValide("url(x)"), "saone");
  assert.equal(fondValide(undefined), "saone");
});

test("onglets de pages : ce qui ne tient pas passe sous « Plus », jamais l'onglet actif", () => {
  const l = [100, 100, 100, 100];
  assert.deepEqual(ongletsVisibles(l, 400, 50, 0), [0, 1, 2, 3]);
  assert.deepEqual(ongletsVisibles(l, 399, 50, 0), [0, 1, 2]);
  assert.deepEqual(ongletsVisibles(l, 260, 50, 3), [0, 3]);
  assert.deepEqual(ongletsVisibles([60, 60, 200], 270, 50, 2), [2]);
  assert.deepEqual(ongletsVisibles(l, 80, 50, 2), [2]);
});

test("un espace sans accueil reste toujours dans son app", () => {
  const e = { accueil: "/editeur" } as EspaceApps;
  assert.equal(estAccueil(e, "/editeur"), true);
  assert.equal(estAccueil({ ...e, sansAccueil: true }, "/editeur"), false);
});
