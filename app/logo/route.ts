import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Logo de la société (public : il s'affiche aussi sur la page de connexion)
export async function GET() {
  const p = await db.parametres.findUnique({ where: { id: 1 }, select: { logo: true, logoType: true } }).catch(() => null);
  if (!p?.logo || !p.logoType) return new Response("Aucun logo", { status: 404 });
  return new Response(new Uint8Array(p.logo), {
    headers: {
      "Content-Type": p.logoType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
