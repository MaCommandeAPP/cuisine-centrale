// Logo de la société : stocké dans sa base (ligne commune des paramètres), servi par /logo.
import { cache } from "react";
import { db } from "./db";

export const TYPES_LOGO = ["image/png", "image/jpeg", "image/webp"];
export const TAILLE_MAX_LOGO = 1024 * 1024; // 1 Mo

/** Contrôle le fichier envoyé. Rien (null) si aucun fichier choisi, une erreur en texte s'il ne convient pas. */
export async function lireFichierLogo(f: FormData, champ = "logo"): Promise<{ logo: Uint8Array<ArrayBuffer>; logoType: string } | null | string> {
  const fichier = f.get(champ);
  if (!(fichier instanceof File) || fichier.size === 0) return null;
  if (!TYPES_LOGO.includes(fichier.type)) return "Le logo doit être une image PNG, JPEG ou WebP.";
  if (fichier.size > TAILLE_MAX_LOGO) return "Le logo est trop lourd (1 Mo au maximum).";
  return { logo: new Uint8Array(await fichier.arrayBuffer()), logoType: fichier.type };
}

/** Adresse du logo de la société (avec sa version, pour le cache du navigateur), ou null s'il n'y en a pas. */
export const adresseLogo = cache(async (): Promise<string | null> => {
  try {
    const p = await db.parametres.findUnique({ where: { id: 1 }, select: { logoMajLe: true } });
    return p?.logoMajLe ? `/logo?v=${p.logoMajLe.getTime()}` : null;
  } catch {
    return null; // base pas encore prête (premier lancement)
  }
});
