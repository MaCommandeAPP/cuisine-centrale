import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function Icone() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0f766e", color: "white", fontSize: 180 * 0.42, fontWeight: 700, borderRadius: 180 * 0.2 }}>CC</div>,
    size,
  );
}
