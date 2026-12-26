import { ESPACES_INSTALLABLES, estEspaceInstallable, manifeste } from "@/lib/installation";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(ESPACES_INSTALLABLES).map((espace) => ({ espace }));

// Manifeste d'installation d'un espace (public : le navigateur le demande sans session)
export async function GET(_: Request, { params }: { params: Promise<{ espace: string }> }) {
  const { espace } = await params;
  if (!estEspaceInstallable(espace)) return new Response("Page introuvable", { status: 404 });
  return new Response(JSON.stringify(manifeste(espace)), { headers: { "Content-Type": "application/manifest+json; charset=utf-8" } });
}
