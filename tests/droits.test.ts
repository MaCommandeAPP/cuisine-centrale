// Droits des comptes de l'équipe : niveaux, modules d'une gestion, fonctions proposées, et garde des actions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { aDroitCuisine, changerNiveau, DROITS_GESTION, droitsValides, FONCTIONS, libelleDroit, lireDroits, modulesOuverts, niveau, pagesEnLecture, roleDesDroits, voitResultats } from "../lib/droits";
import { TOUS_MODULES } from "../lib/modules";

test("un module : aucun accès, consultation ou modification", () => {
  const d = changerNiveau(["haccp"], "production", "lire");
  assert.deepEqual(d, ["haccp", "production:lire"]);
  assert.equal(niveau(d, "production"), "lire");
  assert.deepEqual(lireDroits(d), { droits: ["haccp", "production"], lecture: ["production"] });
  assert.deepEqual(changerNiveau(d, "production", "modifier"), ["haccp", "production"]);
  assert.deepEqual(changerNiveau(d, "production", "aucun"), ["haccp"]);
});

test("gestion : sans limite tous les modules, sinon seulement ceux choisis", () => {
  const code = ["achats", "personnel", "haccp"];
  assert.deepEqual(modulesOuverts(code, null), [...code, "stocks"]);
  assert.deepEqual(modulesOuverts(code, ["production"]), [...code, "stocks"]); // comptes d'avant : rien ne change
  const d = ["g:limite", "g:stocks", "g:achats:lire", "g:ventes"];
  assert.deepEqual(modulesOuverts(code, d), ["achats", "haccp", "stocks"]); // ventes : pas ouvert sur ce code
  assert.deepEqual(modulesOuverts(code, d, true), ["haccp", "stocks"]);
  assert.equal(voitResultats(d), false);
  assert.equal(voitResultats([...d, "g:frais:lire"]), true);
  assert.equal(voitResultats(["production"]), true);
});

test("droits enregistrés : inconnus écartés, un seul niveau, cohérents avec le rôle", () => {
  assert.deepEqual(droitsValides(["production", "production:lire", "inconnu", "siege_cloture:lire"]), ["production"]);
  assert.deepEqual(droitsValides(["direction", "menus", "siege_cloture", "g:limite", "g:achats"]), ["direction", "menus"]);
  assert.deepEqual(droitsValides(["admin", "haccp"]), ["admin"]);
  assert.deepEqual(droitsValides(["haccp", "g:achats"]), ["haccp"]);
});

test("fonctions : droits connus, et le contrôleur de gestion consulte sans modifier ni voir la cuisine", () => {
  for (const f of FONCTIONS) { for (const d of f.droits) assert.ok(libelleDroit(d), `${f.cle} : ${d}`); assert.deepEqual([...droitsValides(f.droits)].sort(), [...f.droits].sort(), f.cle); }
  for (const d of DROITS_GESTION) assert.ok(TOUS_MODULES.includes(d.module), d.cle);
  const c = FONCTIONS.find((f) => f.cle === "controleur_gestion")!.droits;
  assert.equal(roleDesDroits(c), "CUISINE");
  assert.equal(aDroitCuisine(c), false);
  assert.equal(modulesOuverts(TOUS_MODULES, c, true).some((m) => DROITS_GESTION.some((d) => d.cle === m)), false);
  assert.ok(modulesOuverts(TOUS_MODULES, c).includes("personnel"));
  const prod = FONCTIONS.find((f) => f.cle === "chef_production")!.droits;
  assert.equal(voitResultats(prod), false);
  assert.equal(modulesOuverts(TOUS_MODULES, prod).includes("personnel"), false);
});

test("pages en consultation seule", () => {
  const { droits, lecture } = lireDroits(["production:lire", "haccp", "g:limite", "g:frais:lire"]);
  const p = pagesEnLecture(droits, lecture);
  assert.ok(p.includes("/production") && p.includes("/admin/menus") && p.includes("/gestion/*/compte"));
  assert.ok(!p.includes("/haccp"));
});

test("aucune action serveur ne se contente du droit de consulter", () => {
  for (const f of readdirSync("lib").filter((x) => x.endsWith(".ts"))) {
    const t = readFileSync(`lib/${f}`, "utf8");
    if (!/^"use server"/.test(t)) continue;
    assert.doesNotMatch(t, /\bexigerDroit\(|\bexigerSiteGestion\(|\bexigerCompte\([^\n]*\|\| 0\);|\bpeut\(/, `${f} : utiliser modifierDroit, modifierGestion, exigerCompte(…, true) ou peutModifier`);
  }
});
