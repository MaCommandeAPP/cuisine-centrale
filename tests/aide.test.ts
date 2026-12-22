// Tchat d'aide : la bonne fiche pour chaque question, et des liens limités aux pages de la personne.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chercherFiches, fichesPour, pageDeFiche, pagesAide, repondre, suggestionsPour } from "../lib/aide";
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
    ["j'ai oublié de commander", "client", "commande-oubliee"],
    ["est ce que le plat contient du gluten", "client", "menus-client"],
    ["parler à un humain", "client", "parler-humain"],
    ["Mot de passe perdu", "equipe", "mot-de-passe-oublie"],
    ["creer un utilisateur", "equipe", "creer-compte"],
    ["un client n'arrive pas à se connecter", "equipe", "client-connexion"],
    ["comment faire un avoir", "equipe", "facturation"],
    ["température frigo", "equipe", "temperatures"],
    ["température de cuisson", "equipe", "seuils"],
    ["envoyer mes factures au siège", "equipe", "achats"],
    ["je me suis trompé dans une facture envoyée", "equipe", "corriger-facture"],
    ["fournisseur nouveau", "equipe", "fournisseurs"],
    ["combien de commandes aujourd'hui", "equipe", "commandes-recues"],
    ["je ne trouve pas le module haccp", "equipe", "page-absente"],
    ["bouchon sur la route", "chauffeur", "chauffeur-probleme"],
    ["il manque une caisse", "chauffeur", "chauffeur-probleme"],
    ["combien coûte le logiciel", "visiteur", "site-prix"],
    ["ça marche sur téléphone", "visiteur", "site-question-5"],
    ["je n'ai pas reçu le lien", "connexion", "client-connexion"],
    ["suspendre une société", "editeur", "editeur-modules"],
    // Fautes de frappe
    ["passer une comande", "client", "passer-commande"],
    ["livriason", "equipe", "livraisons"],
    ["ajouter un fourniseur", "equipe", "fournisseurs"],
  ];
  for (const [q, p, id] of attendu) assert.equal(chercherFiches(q, p)[0]?.id, id, q);
});

test("une question sans rapport ne reçoit pas une réponse au hasard", () => {
  for (const [q, p] of [["quelle est la météo à Lyon", "equipe"], ["raconte moi une blague", "equipe"], ["qui a gagné la coupe du monde", "visiteur"], ["???", "equipe"], ["", "equipe"]] as const) {
    assert.deepEqual(chercherFiches(q, p), [], q);
    const r = repondre(q, p, []);
    assert.match(r.texte, /pas trouvé/);
    assert.deepEqual(r.autres, suggestionsPour(p));
  }
});

test("les politesses ont leur réponse, sauf quand une question les suit", () => {
  assert.match(repondre("Bonjour !", "equipe", []).texte, /^Bonjour/);
  assert.match(repondre("merci beaucoup", "client", []).texte, /^Avec plaisir/);
  assert.match(repondre("Bonjour, comment passer une commande ?", "client", []).texte, /^\*\*Comment passer une commande/);
  assert.match(repondre("bonjour, quelle est la météo à Lyon", "equipe", []).texte, /pas trouvé/);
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
  for (const p of ["visiteur", "client", "chauffeur", "connexion"] as const)
    for (const f of FICHES_AIDE.filter((x) => !x.publics.includes(p))) assert.ok(!repondre(f.question, p, []).texte.includes(f.reponse), `${p} : ${f.id}`);
});

test("le lien mène à la page de la gestion ouverte, et n'existe pas sans accès", () => {
  const fiche = (id: string) => FICHES_AIDE.find((f) => f.id === id)!, pages = pagesAide(apps);
  assert.equal(pageDeFiche(fiche("achats"), pages)?.href, "/gestion/3/achats");
  assert.equal(pageDeFiche(fiche("haccp"), pages)?.href, "/haccp/3");
  assert.equal(pageDeFiche(fiche("analyse"), pages)?.href, "/gestion");
  assert.equal(pageDeFiche(fiche("production"), pages), null);
});

test("les titres de page ne montrent ni nom de site ni compteur", () => {
  const pages = pagesAide(apps);
  assert.ok(pages.some((p) => p.titre === "Cessions entre sites" && p.href === "/gestion/3/cessions"));
  assert.ok(!/Val de Saône|GES-|\(2\)/.test(JSON.stringify(pages)));
});

test("la page affichée guide les suggestions, et n'est pas proposée en lien", () => {
  const pages = pagesAide(apps), achats = pages.find((p) => p.href === "/gestion/3/achats")!;
  assert.ok(suggestionsPour("equipe", achats).includes(FICHES_AIDE.find((f) => f.id === "achats")!.question));
  assert.match(repondre("envoyer mes factures au siège", "equipe", pages).texte, /\(\/gestion\/3\/achats\)/);
  assert.doesNotMatch(repondre("envoyer mes factures au siège", "equipe", pages, achats).texte, /\]\(/);
});
