import { ImageResponse } from "next/og";

export const size = { width: 192, height: 192 };
export const contentType = "image/png";

export default function Icone() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0f766e", color: "white", fontSize: 192 * 0.42, fontWeight: 700, borderRadius: 192 * 0.2 }}>CC</div>,
    size,
  );
}
