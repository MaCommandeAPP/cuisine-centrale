import { ImageResponse } from "next/og";
import { SigneLogiciel } from "@/components/LogoLogiciel";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Coins droits : le téléphone les arrondit lui-même
export default function Icone() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#2563d9" }}><SigneLogiciel taille={size.width} /></div>,
    size,
  );
}
