// Tableaux sur téléphone et tablette : fiches, défilement ou tableau inchangé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { choisirAffichage, colonnes } from "../lib/tableaux-mobiles";

const t = { ecran: 390, depasse: true, impose: false, fusionne: false, chiffres: false, saisie: false };

test("un tableau qui tient dans l'écran n'est pas modifié", () => {
  assert.equal(choisirAffichage({ ...t, depasse: false }), null);
  assert.equal(choisirAffichage({ ...t, depasse: false, impose: true, ecran: 1440 }), null);
});

test("téléphone : fiches, sauf grilles de chiffres et cellules fusionnées", () => {
  assert.equal(choisirAffichage(t), "fiches");
  assert.equal(choisirAffichage({ ...t, chiffres: true }), "defile");
  assert.equal(choisirAffichage({ ...t, fusionne: true }), "defile");
  assert.equal(choisirAffichage({ ...t, impose: true }), "defile");
});

test("tablette et ordinateur : défilement", () => {
  assert.equal(choisirAffichage({ ...t, ecran: 700 }), "fiches");
  assert.equal(choisirAffichage({ ...t, ecran: 820 }), "defile");
  assert.equal(choisirAffichage({ ...t, ecran: 1440, saisie: true }), "defile");
});

test("tablette : les lignes à remplir passent en fiches", () => {
  assert.equal(choisirAffichage({ ...t, ecran: 820, saisie: true }), "fiches");
  assert.equal(choisirAffichage({ ...t, ecran: 820, saisie: true, impose: true }), "defile");
});

test("un titre fusionné vaut pour toutes ses colonnes", () => {
  assert.deepEqual(colonnes([{ texte: "Plat", largeur: 1 }, { texte: "Convives", largeur: 2 }]), ["Plat", "Convives", "Convives"]);
});
