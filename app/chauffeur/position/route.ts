import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { utilisateurConnecte } from "@/lib/auth";

// Position du camion envoyée par le téléphone du chauffeur pendant la tournée (suivi en direct à la cuisine)
export async function POST(req: Request) {
  const u = await utilisateurConnecte();
  if (!u || !["CHAUFFEUR", "ADMIN", "CUISINE"].includes(u.role)) return NextResponse.json({ ok: false }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { tourneeJourId?: number; lat?: number; lon?: number } | null;
  if (!b || !Number.isInteger(b.tourneeJourId) || typeof b.lat !== "number" || typeof b.lon !== "number" || Math.abs(b.lat) > 90 || Math.abs(b.lon) > 180)
    return NextResponse.json({ ok: false }, { status: 400 });
  const tj = await db.tourneeJour.findUnique({ where: { id: b.tourneeJourId }, include: { chauffeur: true } });
  if (!tj || tj.statut !== "EN_COURS" || (u.role === "CHAUFFEUR" && tj.chauffeur?.utilisateurId !== u.id)) return NextResponse.json({ ok: false }, { status: 403 });
  await db.tourneeJour.update({ where: { id: tj.id }, data: { positionLat: b.lat, positionLon: b.lon, positionLe: new Date() } });
  return NextResponse.json({ ok: true });
}
