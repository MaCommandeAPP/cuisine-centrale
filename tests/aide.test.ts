// Tchat d'aide : fiches retrouvées, liens limités aux pages de la personne, et rien d'une société dans ce qui part vers l'IA.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chercherFiches, consignesAide, creerLimites, fichesPour, lireConversation, pageDeFiche, pagesAide, repondreAvecFiches, situationAide, suggestionsPour } from "../lib/aide";
import { FICHES_AIDE, SUGGESTIONS, type PublicAide } from "../lib/aide-fiches";
import type { AppModule } from "../lib/apps";

const PUBLICS = Object.keys(SUGGESTIONS) as PublicAide[];
const app = (cle: string, pages: [string, string][]): AppModule => ({ cle, titre: cle, icone: "", detail: "", pages: pages.map(([href, titre]) => ({ href, titre, icone: "" })) });
const apps = [
  app("saisies", [["/gestion/3/achats", "Achats (factures)"], ["/gestion/3/cessions", "Cessions entre sites (2)"]]),
  app("haccp", [["/haccp/3", "Tableau de bord HACCP"], ["/haccp/3/registre", "Registre imprimable"]]),
  app("gestions", [["/gestion", "Synthèse de mes codes"], ["/gestion/3", "GES-0003 · Cuisine centrale Val de Saône"]]),
];

test("les questions courantes trouvent leur fiche", () => {
  const attendu: [string, PublicAide, string][] = [
    ["comment je passe une commande ?", "client", "passer-commande"],
    ["je veux annuler ma commande", "client", "modifier-commande"],
    ["Mot de passe perdu", "equipe", "mot-de-passe-oublie"],
    ["creer un utilisateur", "equipe", "creer-compte"],
    ["comment faire un avoir", "equipe", "facturation"],
    ["température frigo", "equipe", "haccp"],
    ["envoyer mes factures au siège", "equipe", "achats"],
    ["bouchon sur la route", "chauffeur", "chauffeur-probleme"],
    ["combien coûte le logiciel", "visiteur", "site-prix"],
    ["je n'ai pas reçu le lien", "connexion", "client-connexion"],
    ["suspendre une société", "editeur", "editeur-modules"],
  ];
  for (const [q, p, id] of attendu) assert.equal(chercherFiches(q, p)[0]?.id, id, q);
});

test("une question sans rapport ne reçoit pas une réponse au hasard", () => {
  for (const q of ["quelle est la météo à Lyon", "bonjour", "???", ""]) {
    assert.deepEqual(chercherFiches(q, "equipe"), [], q);
    assert.deepEqual(repondreAvecFiches(q, "equipe", []).autres, suggestionsPour("equipe"));
  }
});

test("chaque public a ses suggestions, tirées de ses propres fiches", () => {
  assert.equal(new Set(FICHES_AIDE.map((f) => f.id)).size, FICHES_AIDE.length);
  for (const p of PUBLICS) {
    const ids = new Set(fichesPour(p).map((f) => f.id));
    for (const id of SUGGESTIONS[p]) assert.ok(ids.has(id), `${p} : ${id}`);
    // La question proposée, posée telle quelle, mène à sa fiche
    for (const id of SUGGESTIONS[p]) assert.equal(chercherFiches(FICHES_AIDE.find((f) => f.id === id)!.question, p)[0]?.id, id);
  }
});

test("un visiteur ou un client ne reçoit pas l'aide de l'équipe ni de l'éditeur", () => {
  for (const p of ["visiteur", "client", "chauffeur", "connexion"] as const) {
    const texte = consignesAide(p);
    for (const f of FICHES_AIDE.filter((x) => !x.publics.includes(p))) assert.ok(!texte.includes(f.reponse), `${p} : ${f.id}`);
  }
});

test("le lien mène à la page de la gestion ouverte, et n'existe pas sans accès", () => {
  const fiche = (id: string) => FICHES_AIDE.find((f) => f.id === id)!, pages = pagesAide(apps);
  assert.equal(pageDeFiche(fiche("achats"), pages)?.href, "/gestion/3/achats");
  assert.equal(pageDeFiche(fiche("haccp"), pages)?.href, "/haccp/3");
  assert.equal(pageDeFiche(fiche("analyse"), pages)?.href, "/gestion");
  assert.equal(pageDeFiche(fiche("production"), pages), null);
});

test("ni nom de site ni compteur dans ce qui est envoyé à l'IA", () => {
  const texte = situationAide("equipe", pagesAide(apps), null);
  assert.ok(texte.includes("- Cessions entre sites : /gestion/3/cessions"));
  assert.ok(!/Val de Saône|GES-|\(2\)/.test(texte));
});

test("la conversation reçue est vérifiée et raccourcie", () => {
  const u = (content: unknown) => ({ role: "user", content }), a = (content: string) => ({ role: "assistant", content });
  for (const x of [null, "x", [], [u(3)], [{ role: "system", content: "x" }], [u("a"), a("b")], [u("  ")]]) assert.equal(lireConversation(x), null);
  assert.equal(lireConversation([u("x".repeat(5000))])![0].content.length, 600);
  const longue = lireConversation([...Array(20)].flatMap((_, i) => [u(`q${i}`), a(`r${i}`)]).concat(u("fin")))!;
  assert.ok(longue.length <= 8);
  assert.deepEqual([longue[0].role, longue.at(-1)!.content], ["user", "fin"]);
});

test("les limites bloquent par personne et pour l'ensemble, puis se rouvrent", () => {
  let t = 0;
  const limites = creerLimites(() => t);
  const demander = (qui: string) => limites([{ cle: qui, max: 2, duree: 100 }, { cle: "tous", max: 3, duree: 1000 }]);
  assert.deepEqual([demander("a"), demander("a"), demander("a")], [true, true, false]);
  assert.deepEqual([demander("b"), demander("b")], [true, false]); // la question refusée de « a » n'a pas compté
  t = 150;
  assert.equal(demander("a"), false);
  t = 1100;
  assert.equal(demander("a"), true);
});
