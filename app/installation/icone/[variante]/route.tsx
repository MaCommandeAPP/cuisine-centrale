import { ImageResponse } from "next/og";
import { SigneLogiciel } from "@/components/LogoLogiciel";
import { ICONES_INSTALLATION } from "@/lib/installation";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(ICONES_INSTALLATION).map((variante) => ({ variante }));

// Icônes de l'application installée
export async function GET(_: Request, { params }: { params: Promise<{ variante: string }> }) {
  const { variante } = await params;
  if (!Object.hasOwn(ICONES_INSTALLATION, variante)) return new Response("Page introuvable", { status: 404 });
  const { taille, masque } = ICONES_INSTALLATION[variante as keyof typeof ICONES_INSTALLATION];
  // Masque : fond plein et signe réduit, pour rester dans la zone qu'Android ne coupe jamais (80 % du centre)
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#2563d9", borderRadius: masque ? 0 : taille * 0.2 }}>
      <SigneLogiciel taille={masque ? taille * 0.85 : taille} />
    </div>,
    { width: taille, height: taille },
  );
}
