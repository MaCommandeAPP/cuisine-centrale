import { ImageResponse } from "next/og";
import { SigneLogiciel } from "@/components/LogoLogiciel";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";

export default function Icone() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#2563d9", borderRadius: 192 * 0.2 }}><SigneLogiciel taille={size.width} /></div>,
    size,
  );
}
