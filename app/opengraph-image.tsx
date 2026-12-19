import { ImageResponse } from "next/og";
export const alt = "ReelMind AI — Imagine It. Create It. Reel It.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function OgImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "radial-gradient(circle at 15% 10%,#6d28d9 0%,#1b1033 45%,#090711 100%)", color: "#fff" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <div style={{ width: 96, height: 96, borderRadius: 28, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#8b5cf6,#db2777)", fontSize: 62, fontWeight: 900 }}>R</div>
        <div style={{ marginLeft: 28, fontSize: 64, fontWeight: 900 }}>ReelMind AI</div>
      </div>
      <div style={{ marginTop: 48, fontSize: 92, fontWeight: 900, lineHeight: 1.05, display: "flex", flexDirection: "column" }}>
        <span>Imagine it. Create it.</span>
        <span style={{ color: "#f472b6" }}>Reel it.</span>
      </div>
      <div style={{ marginTop: 36, fontSize: 32, color: "#c9c3dc" }}>500 backgrounds · animated captions · auto song lyrics · free</div>
    </div>,
    size,
  );
}
