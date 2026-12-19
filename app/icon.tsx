import { ImageResponse } from "next/og";
export const size = { width: 512, height: 512 };
export const contentType = "image/png";
export default function Icon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#8b5cf6,#db2777)", borderRadius: 120, color: "#fff", fontSize: 330, fontWeight: 900 }}>R</div>,
    size,
  );
}
