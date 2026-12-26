// Installation sur l'écran d'accueil : un manifeste complet par espace, chacun rouvrant le sien.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ESPACES_INSTALLABLES, estEspaceInstallable, manifeste, metadataInstallation, type EspaceInstallable } from "../lib/installation";

const ESPACES = Object.keys(ESPACES_INSTALLABLES) as EspaceInstallable[];

test("chaque espace a un manifeste installable", () => {
  for (const e of ESPACES) {
    const m = manifeste(e);
    assert.equal(m.display, "standalone");
    assert.ok(m.short_name && m.short_name.length <= 12, `${e} : nom coupé sous l'icône`);
    // Tailles exigées par Chrome, et une icône à découper pour Android
    for (const taille of ["192x192", "512x512"]) assert.ok(m.icons?.some((i) => i.sizes === taille && i.purpose === "any"), `${e} : ${taille}`);
    assert.ok(m.icons?.some((i) => i.purpose === "maskable"), e);
    assert.equal(metadataInstallation(e).manifest, `/installation/${e}`);
  }
});

test("deux espaces ne se remplacent pas sur le même téléphone", () => {
  assert.equal(new Set(ESPACES.map((e) => manifeste(e).id)).size, ESPACES.length);
  assert.equal(new Set(ESPACES.map((e) => manifeste(e).start_url)).size, ESPACES.length);
});

test("un espace inconnu est refusé", () => {
  assert.equal(estEspaceInstallable("client"), true);
  for (const e of ["", "admin", "toString", "icone"]) assert.equal(estEspaceInstallable(e), false, e);
});
