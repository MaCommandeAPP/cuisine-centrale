// Bibliothèque de fiches modèles : 1 000 fiches uniques, produits connus, grammages par convive.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bibliothequeFiches, regimesDe, coefficientConvive, chercherDansBibliotheque } from "../lib/bibliotheque-recettes";
import { PRODUITS_BIBLIO } from "../lib/bibliotheque-produits";
import { COMPOSANTES } from "../lib/constantes";

test("1 000 fiches aux noms uniques, sur des produits du catalogue de départ", () => {
  const f = bibliothequeFiches();
  assert.equal(f.length, 1000);
  assert.equal(new Set(f.map((x) => x.nom.toLowerCase())).size, 1000);
  const produits = new Set(PRODUITS_BIBLIO.map((p) => p.nom));
  for (const x of f) {
    assert.ok(COMPOSANTES.includes(x.composante), x.nom);
    assert.ok(x.ingredients.length > 0, x.nom);
    for (const [p, g] of x.ingredients) { assert.ok(produits.has(p), `${x.nom} : ${p}`); assert.ok(g > 0); }
  }
});

test("régimes déduits des produits", () => {
  const f = bibliothequeFiches();
  const porc = f.find((x) => x.nom === "Sauté de porc à la moutarde")!;
  assert.ok(!regimesDe(porc).includes("Sans porc"));
  assert.ok(!regimesDe(porc).includes("Végétarien"));
  assert.ok(regimesDe(f.find((x) => x.nom === "Curry de pois chiches")!).includes("Végétarien"));
});

test("coefficients de portion par convive", () => {
  assert.equal(coefficientConvive("Maternelle"), 0.6);
  assert.equal(coefficientConvive("Élémentaire"), 0.8);
  assert.equal(coefficientConvive("Adulte"), 1);
});

test("recherche d'une fiche proche", () => {
  assert.equal(chercherDansBibliotheque("porc moutarde")[0].nom, "Sauté de porc à la moutarde");
  assert.ok(chercherDansBibliotheque("tarte pommes").some((x) => x.nom === "Tarte aux pommes"));
});
