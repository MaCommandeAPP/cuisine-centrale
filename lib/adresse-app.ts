import { headers } from "next/headers";
import { networkInterfaces } from "node:os";
import { db } from "./db";

// Adresse de l'application telle qu'un téléphone du réseau peut l'ouvrir.
// « localhost » ne fonctionne que sur l'ordinateur lui-même : on le remplace par l'adresse de l'ordinateur sur le réseau local.
export async function adresseApplication() {
  const prm = await db.parametres.findUnique({ where: { id: 1 }, select: { adressePublique: true } });
  if (prm?.adressePublique) return { url: prm.adressePublique.replace(/\/+$/, ""), locale: false, reglee: true };
  const h = await headers();
  const hote = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const [nom, port] = hote.split(":");
  if (["localhost", "127.0.0.1", "[::1]"].includes(nom)) {
    const ip = Object.values(networkInterfaces()).flat().find((i) => i && i.family === "IPv4" && !i.internal)?.address;
    if (ip) return { url: `http://${ip}${port ? `:${port}` : ""}`, locale: true, reglee: false };
  }
  return { url: `${proto}://${hote}`, locale: false, reglee: false };
}
