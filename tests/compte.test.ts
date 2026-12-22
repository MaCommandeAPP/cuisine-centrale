// Compte du mois : provisions, colonnes N-1 / FDM / Compte, import N-1, type des pièces jointes, intérim sans charges.
import { test } from "node:test";
import assert from "node:assert/strict";
import { construireCompte, lireReference, provisionActive, provisionCouvre, typePiece, type Mouvements } from "../lib/compte-calcul";
import { paieDuMois } from "../lib/gestion";

test("provision : ce mois seulement, chaque mois, avec un dernier mois, soldée", () => {
  const p = (moisDebut: string, moisFin: string | null, ...soldes: string[]) => ({ moisDebut, moisFin, soldes: soldes.map((mois) => ({ mois })) });
  assert.equal(provisionActive(p("2026-12", "2026-12"), "2026-12"), true);
  assert.equal(provisionActive(p("2026-12", "2026-12"), "2027-01"), false);
  assert.equal(provisionActive(p("2026-12", null), "2027-05"), true);
  assert.equal(provisionActive(p("2026-12", null), "2026-11"), false);
  assert.equal(provisionActive(p("2026-12", "2027-02"), "2027-03"), false);
  const soldee = p("2026-11", null, "2026-12");
  assert.equal(provisionCouvre(soldee, "2026-12"), true);
  assert.equal(provisionActive(soldee, "2026-12"), false);
  assert.equal(provisionActive(soldee, "2027-01"), true);
});

const mvt = (x: Partial<Mouvements["postes"]>, vide = false): Mouvements => ({
  jours: vide ? 0 : 20, repas: vide ? 0 : 1000, vide, postes: { VENTES: [], DENREES: [], PERSONNEL: [], TRANSPORTS: [], GENERAUX: [], FINANCIERS: [], GESTION: [], ...x },
});
const poste = (c: ReturnType<typeof construireCompte>, code: string) => c.postes.find((p) => p.code === code)!;

test("compte : totaux par colonne, une ligne sans pièce contrôlée reste vide", () => {
  const c = construireCompte(mvt({
    VENTES: [{ libelle: "Ventes", fdm: 5000, compte: null }],
    DENREES: [{ libelle: "Achats", fdm: -2000, compte: -1500 }],
    GENERAUX: [{ libelle: "Eau", fdm: -100, compte: -100 }, { libelle: "Énergie", fdm: -400, compte: null }],
  }), mvt({}, true), new Map());
  assert.deepEqual(c.depenses, { n1: null, fdm: -2500, compte: -1600 });
  assert.equal(c.resultat.fdm, 2500);
  assert.equal(poste(c, "GENERAUX").compte, -100);
  assert.equal(poste(c, "TRANSPORTS").compte, null);
  assert.deepEqual(c.repas, { n1: null, fdm: 1000 });
});

test("N-1 : le chiffre saisi l'emporte, sinon les données de l'an dernier", () => {
  const avant = mvt({ VENTES: [{ libelle: "Ventes", fdm: 4000, compte: null }], GENERAUX: [{ libelle: "Eau", fdm: -90, compte: null }] });
  const c = construireCompte(mvt({}), avant, new Map([["GENERAUX", 300], ["REPAS", 900]]));
  assert.equal(poste(c, "GENERAUX").n1, -300);
  assert.equal(poste(c, "GENERAUX").lignes.length, 0);
  assert.equal(poste(c, "VENTES").n1, 4000);
  assert.equal(c.resultat.n1, 3700);
  assert.equal(c.repas.n1, 900);
  assert.equal(c.jours.n1, 20);
});

test("import N-1 : montants français, charges négatives, erreurs signalées", () => {
  const r = lireReference([["Montants HT", "2025-01", "2025-02"], ["denrees", "-1 234,50 €", ""], ["Frais généraux", "0", "80"], ["Repas", "x"], ["Autre chose", "3"]]);
  assert.deepEqual(r.valeurs, [{ poste: "DENREES", mois: 1, montant: 1234.5 }, { poste: "GENERAUX", mois: 1, montant: 0 }, { poste: "GENERAUX", mois: 2, montant: 80 }]);
  assert.equal(r.erreurs.length, 2);
});

test("pièce jointe : reconnue par son contenu", () => {
  const o = (s: string) => new TextEncoder().encode(s);
  assert.equal(typePiece(o("%PDF-1.7")), "application/pdf");
  assert.equal(typePiece(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(typePiece(o("<html>")), null);
  assert.equal(typePiece(new Uint8Array()), null);
});

test("intérim : compté au montant de l'agence, sans charges patronales", () => {
  const salarie = { id: 1, salaireBrut: 2000, etp: 1, entreeLe: new Date("2025-01-01"), sortieLe: null, profil: { lignes: [{ tauxPatronal: 40, actif: true }] } };
  const v = (interim: boolean) => [{ salarieId: null, mois: "2026-12", montantBrut: 1000, interim }];
  const calcul = (interim: boolean) => paieDuMois([salarie] as never, v(interim), "2026-12");
  const sans = paieDuMois([salarie] as never, [], "2026-12");
  assert.equal(calcul(true).interim, 1000);
  assert.equal(calcul(true).cout, sans.cout + 1000);
  assert.equal(calcul(true).brut, sans.brut);
  assert.ok(calcul(false).cout > sans.cout + 1000);
});
