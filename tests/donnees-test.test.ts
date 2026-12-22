// Données de test d'une société : menus et commandes cohérents avec la bibliothèque de fiches.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bibliothequeFiches, regimesDe } from "../lib/bibliotheque-recettes";
import { ajouterJours, versDate } from "../lib/dates";
import { CLIENTS, estOuvert, fichesUtilisees, joursFeries, lignesCommande, platsDuJour, type CleMenu } from "../lib/donnees-test-calcul";

const FICHES = new Map(bibliothequeFiches().map((f) => [f.nom, f]));
const ANNEE = Array.from({ length: 400 }, (_, i) => ajouterJours(versDate("2025-12-01"), i));

test("tous les plats existent dans la bibliothèque, avec la bonne composante", () => {
  for (const [nom, composante] of fichesUtilisees()) assert.equal(FICHES.get(nom)?.composante, composante, nom);
});

test("menus d'un an : jamais deux fois le même plat dans un repas, option Sans porc respectée", () => {
  for (const d of ANNEE) for (const [menu, repas] of [["scolaire", "MIDI"], ["creche", "MIDI"], ["ehpad", "MIDI"], ["ehpad", "SOIR"], ["entreprise", "MIDI"]] as [CleMenu, "MIDI" | "SOIR"][]) {
    const plats = platsDuJour(menu, d, repas);
    assert.equal(new Set(plats.map((p) => p.nom)).size, plats.length);
    const principal = plats.find((p) => p.composante === "Plat")!, sansPorc = regimesDe(FICHES.get(principal.nom)!).includes("Sans porc");
    assert.equal(plats.some((p) => p.option === "Sans porc"), !sansPorc, principal.nom);
    if (menu === "creche") assert.ok(sansPorc, principal.nom);
  }
});

test("commandes : effectif réparti sans perte entre les plats au choix, une seule ligne par plat, convive et texture", () => {
  const ecole = CLIENTS.find((c) => c.nom.startsWith("École Jules Ferry"))!, ehpad = CLIENTS.find((c) => c.nom.startsWith("EHPAD Les Tilleuls"))!;
  for (const c of [ecole, ehpad]) for (const d of ANNEE) {
    const lignes = lignesCommande(c, d, "MIDI", () => ["Normale", "Hachée", "Mixée"]);
    assert.ok(lignes.every((l) => l.quantite > 0));
    assert.equal(new Set(lignes.map((l) => `${l.plat}|${l.convive}|${l.texture}`)).size, lignes.length);
    const compo = (k: string, convive: string) => lignes.filter((l) => l.convive === convive && fichesUtilisees().get(l.plat) === k).reduce((s, l) => s + l.quantite, 0);
    for (const [convive] of c.effectifs) assert.equal(compo("Plat", convive), compo("Dessert", convive));
  }
});

test("calendrier : jours fériés, vacances scolaires et week-ends", () => {
  assert.ok(joursFeries(2026).has("2026-04-06") && joursFeries(2026).has("2026-05-14") && joursFeries(2026).has("2026-05-25"));
  const ouvert = (debut: string, jour: string) => estOuvert(CLIENTS.find((c) => c.nom.startsWith(debut))!, versDate(jour));
  assert.ok(ouvert("École", "2026-09-01") && ouvert("École", "2027-01-04"));
  assert.ok(!ouvert("École", "2026-09-02") && !ouvert("École", "2026-07-15") && !ouvert("École", "2026-12-21")); // mercredi, été, Noël
  assert.ok(!ouvert("Entreprise", "2026-05-14") && !ouvert("Crèche", "2026-08-10"));
  assert.ok(ANNEE.every((d) => estOuvert(CLIENTS.find((c) => c.type === "EHPAD")!, d)));
});
