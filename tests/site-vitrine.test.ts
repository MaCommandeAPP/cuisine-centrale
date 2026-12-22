// Site du logiciel : saisie de la société par le client et présentation des modules vendus.
import { test } from "node:test";
import assert from "node:assert/strict";
process.env.DOMAINE_PRINCIPAL = "macommande.fr";
import { lireSaisieSociete } from "../lib/hote";
import { adresseSociete } from "../lib/societes";
import { MODULE_CUISINE, MODULES_GESTION } from "../lib/modules";
import { SOLUTIONS } from "../lib/site-vitrine";

test("la société se retrouve par son identifiant, son nom ou son adresse", () => {
  const dupont = { type: "sous-domaine", identifiant: "dupont" };
  for (const saisie of ["dupont", " Dupont ", "dupont.macommande.fr", "https://dupont.macommande.fr/connexion"]) assert.deepEqual(lireSaisieSociete(saisie), dupont, saisie);
  assert.deepEqual(lireSaisieSociete("Restauration Dupont & Fils"), { type: "sous-domaine", identifiant: "restauration-dupont-fils" });
  assert.deepEqual(lireSaisieSociete("commandes.dupont.fr"), { type: "domaine", domaine: "commandes.dupont.fr" });
});

test("ni le site, ni l'espace éditeur, ni une saisie vide ne désignent une société", () => {
  for (const saisie of ["", "  ", "&&", "editeur", "editeur.macommande.fr", "macommande.fr", "www.macommande.fr"]) assert.equal(lireSaisieSociete(saisie), null, saisie);
});

test("l'adresse d'une société est la même depuis le site, avec ou sans www, et l'espace éditeur", () => {
  for (const hote of ["macommande.fr", "www.macommande.fr", "editeur.macommande.fr"]) assert.equal(adresseSociete({ identifiant: "dupont", domaine: null }, hote), "https://dupont.macommande.fr");
});

test("chaque module vendu est présenté une fois dans les solutions du site", () => {
  assert.deepEqual(SOLUTIONS.flatMap((x) => x.modules).sort(), [MODULE_CUISINE, ...MODULES_GESTION].map((m) => m.cle).sort());
});
