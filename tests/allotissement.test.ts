// Allotissement : implantation des étagères dans le local et répartition des clients sans chevauchement.
import { test } from "node:test";
import assert from "node:assert/strict";
import { implanterEtageres, repartir, caissesPour, type ConfigLocal, type ClientAllot } from "../lib/allotissement-calcul";

const LOCAL: ConfigLocal = {
  longueur: 12, largeur: 8, hauteur: 3, ouvertures: [{ type: "PORTE_SECTIONNELLE", mur: "S", position: 1, largeur: 3 }],
  etagereLongueur: 1.8, etagereProfondeur: 0.6, etagereNiveaux: 5, etagereHauteur: 2, largeurAllee: 1.2, caisseLongueur: 0.6,
};

test("nombre de caisses", () => {
  assert.equal(caissesPour(0, 20), 1);
  assert.equal(caissesPour(40, 20), 2);
  assert.equal(caissesPour(41, 20), 3);
});

test("les étagères tiennent dans le local et ne se chevauchent pas", () => {
  const { etageres } = implanterEtageres(LOCAL);
  assert.ok(etageres.length > 0);
  const rect = (e: (typeof etageres)[number]) => (e.orientation === "H" ? { x0: e.x, y0: e.y, x1: e.x + e.longueur, y1: e.y + e.profondeur } : { x0: e.x, y0: e.y, x1: e.x + e.profondeur, y1: e.y + e.longueur });
  for (const e of etageres) {
    const r = rect(e);
    assert.ok(r.x0 >= -1e-6 && r.y0 >= -1e-6 && r.x1 <= LOCAL.longueur + 1e-6 && r.y1 <= LOCAL.largeur + 1e-6, `étagère ${e.numero} hors du local`);
  }
  for (let i = 0; i < etageres.length; i++) for (let j = i + 1; j < etageres.length; j++) {
    const a = rect(etageres[i]), b = rect(etageres[j]);
    assert.ok(a.x1 <= b.x0 + 1e-6 || b.x1 <= a.x0 + 1e-6 || a.y1 <= b.y0 + 1e-6 || b.y1 <= a.y0 + 1e-6, `étagères ${etageres[i].numero} et ${etageres[j].numero} se chevauchent`);
  }
});

test("chaque client reçoit ses caisses, sans partager une case", () => {
  const { etageres } = implanterEtageres(LOCAL);
  const clients: ClientAllot[] = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, nom: `Client ${i + 1}`, caisses: 1 + (i % 4), tourneeId: (i % 3) + 1, ordreTournee: i }));
  const tournees = [1, 2, 3].map((id) => ({ id, nom: `T${id}`, heureArrivee: `0${5 + id}:00` }));
  for (const parTournee of [false, true]) {
    const r = repartir(etageres, clients, tournees, parTournee);
    const occupees = new Set<string>();
    for (const c of clients) {
      const p = r.places.get(c.id);
      assert.ok(p, `${c.nom} non placé`);
      assert.equal(p!.cellules.reduce((s, x) => s + x.nb, 0), c.caisses, `${c.nom} : nombre de caisses`);
      for (const ce of p!.cellules) for (let k = 0; k < ce.nb; k++) {
        const cle = `${ce.etagere ?? p!.etagere}-${ce.niveau}-${ce.debut + k}`;
        assert.ok(!occupees.has(cle), `case ${cle} occupée deux fois`);
        occupees.add(cle);
      }
    }
  }
});
