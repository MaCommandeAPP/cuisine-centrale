// Code à 6 chiffres de l'espace éditeur : valeurs de référence de la RFC 6238, tolérance et code déjà utilisé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { codeDuPas, enBase32, pasDuCode } from "../lib/totp";

const secret = enBase32(Buffer.from("12345678901234567890"));

test("les codes sont ceux de la norme", () => {
  assert.equal(codeDuPas(secret, Math.floor(59 / 30)), "287082");
  assert.equal(codeDuPas(secret, Math.floor(1111111109 / 30)), "081804");
  assert.equal(codeDuPas(secret, Math.floor(2000000000 / 30)), "279037");
});

test("un code récent est accepté une seule fois, un code ancien jamais", () => {
  const maintenant = 1111111109_000, pas = Math.floor(maintenant / 30_000);
  assert.equal(pasDuCode(secret, "081 804", 0, maintenant), pas);
  assert.equal(pasDuCode(secret, "081804", 0, maintenant + 30_000), pas);
  assert.equal(pasDuCode(secret, "081804", pas, maintenant), null);
  assert.equal(pasDuCode(secret, "081804", 0, maintenant + 90_000), null);
  assert.equal(pasDuCode(secret, "abc", 0, maintenant), null);
});
