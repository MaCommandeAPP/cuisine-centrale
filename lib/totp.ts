// Code à 6 chiffres du téléphone (TOTP, RFC 6238), compris par Google Authenticator, Microsoft Authenticator, etc.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PERIODE = 30_000;

export function enBase32(octets: Buffer) {
  const bits = Array.from(octets, (o) => o.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{1,5}/g) ?? []).map((b) => ALPHABET[parseInt(b.padEnd(5, "0"), 2)]).join("");
}

function depuisBase32(texte: string) {
  const bits = Array.from(texte, (c) => ALPHABET.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((o) => parseInt(o, 2)));
}

export const nouveauSecret = () => enBase32(randomBytes(20));

export function codeDuPas(secret: string, pas: number) {
  const compteur = Buffer.alloc(8);
  compteur.writeBigUInt64BE(BigInt(pas));
  const h = createHmac("sha1", depuisBase32(secret)).update(compteur).digest();
  return String((h.readUInt32BE(h[h.length - 1] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Renvoie le pas de temps du code saisi (±30 s de décalage admis), ou null. Un pas déjà utilisé est refusé. */
export function pasDuCode(secret: string, saisie: string, dernierPas = 0, maintenant = Date.now()) {
  const code = Buffer.from(saisie.replace(/\s/g, ""));
  if (code.length !== 6) return null;
  const courant = Math.floor(maintenant / PERIODE);
  for (const pas of [courant - 1, courant, courant + 1]) {
    if (pas > dernierPas && timingSafeEqual(code, Buffer.from(codeDuPas(secret, pas)))) return pas;
  }
  return null;
}

/** Adresse lue par l'application du téléphone (QR code ou lien). */
export const adresseCode = (secret: string, compte: string, service: string) =>
  `otpauth://totp/${encodeURIComponent(service)}:${encodeURIComponent(compte)}?secret=${secret}&issuer=${encodeURIComponent(service)}`;
