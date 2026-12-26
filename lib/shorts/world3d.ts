import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { dress } from "./dressing";
import { animate, at, getRig, grp, part, toon, type Pose3D, type PoseState } from "./char3d";
import { DIMS } from "./canvas";
import type { Character, Mood, Prop3D, Scene } from "./types";

/* =====================================================================
   3D world: procedural toon sets (rooms, street, park…), props, day/evening/
   night lighting, real camera moves, and characters that walk around inside
   the set. Everything is rendered by ONE three.js scene, so camera moves give
   true parallax. The result is drawn into the 2D video canvas.
   ===================================================================== */

export type SetId = "stage" | "classroom" | "room" | "lab" | "street" | "park" | "library" | "office" | "village" | "fort";
const OUTDOOR = ["street", "park", "village", "fort"];
export const SETS: { id: SetId; label: string; icon: string; sky: string }[] = [
  { id: "stage", label: "Studio", icon: "🎤", sky: "#5b3fa8" },
  { id: "classroom", label: "Classroom", icon: "🏫", sky: "#6aa38f" },
  { id: "room", label: "Living room", icon: "🛋", sky: "#d98b5f" },
  { id: "lab", label: "Science lab", icon: "🧪", sky: "#4aa3c9" },
  { id: "street", label: "City street", icon: "🏙", sky: "#6f86c9" },
  { id: "park", label: "Park", icon: "🌳", sky: "#58b368" },
  { id: "library", label: "Library", icon: "📚", sky: "#8a5a36" },
  { id: "office", label: "Office", icon: "💼", sky: "#5f7f9f" },
  { id: "village", label: "Gaon", icon: "🛖", sky: "#8fd3ff" },
  { id: "fort", label: "Qila", icon: "🏰", sky: "#d9a066" },
];
export const PROP_KINDS: { id: string; label: string; icon: string }[] = [
  { id: "table", label: "Table", icon: "🪵" }, { id: "chair", label: "Chair", icon: "🪑" }, { id: "plant", label: "Plant", icon: "🪴" },
  { id: "lamp", label: "Lamp", icon: "💡" }, { id: "globe", label: "Globe", icon: "🌍" }, { id: "trophy", label: "Trophy", icon: "🏆" },
  { id: "balloons", label: "Balloons", icon: "🎈" }, { id: "books", label: "Books", icon: "📚" }, { id: "tree", label: "Tree", icon: "🌲" },
  { id: "sign", label: "Sign board", icon: "🪧" }, { id: "crate", label: "Crate", icon: "📦" },
];
export type Light3D = "day" | "evening" | "night";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);

/* ---------------- renderer ---------------- */
type World = { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; amb: THREE.AmbientLight; key: THREE.DirectionalLight; rim: THREE.DirectionalLight; W: number; H: number };
let world: World | null | undefined;
function getWorld(): World | null {
  if (world !== undefined) return world;
  try {
    if (typeof document === "undefined") { world = null; return world; }
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: false });
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
    scene.environmentIntensity = 0.45;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 120);
    const amb = new THREE.AmbientLight(0xffffff, 1.2); scene.add(amb);
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-4, 8, 8); scene.add(key);
    const rim = new THREE.DirectionalLight(0xb9a4ff, 1.2); rim.position.set(5, 4, -6); scene.add(rim);
    world = { renderer, scene, camera, amb, key, rim, W: 0, H: 0 };
  } catch { world = null; }
  return world;
}
export const is3DWorldSupported = () => getWorld() !== null;

const skyCache = new Map<string, THREE.CanvasTexture>();
function skyTexture(light: Light3D): THREE.CanvasTexture {
  const hit = skyCache.get(light); if (hit) return hit;
  const c = document.createElement("canvas"); c.width = 8; c.height = 256; const x = c.getContext("2d")!;
  const stops = light === "day" ? ["#4ea8ff", "#9fd8ff", "#e6f6ff"] : light === "evening" ? ["#3a2f7d", "#c8587c", "#ffb27a"] : ["#050a1f", "#0f1b4a", "#26357a"];
  const g = x.createLinearGradient(0, 0, 0, 256); stops.forEach((s, i) => g.addColorStop(i / 2, s)); x.fillStyle = g; x.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; skyCache.set(light, t); return t;
}

/* ---------------- helpers to build things ---------------- */
const mats = new Map<string, THREE.MeshBasicMaterial>();
const glow = (hex: string) => { let m = mats.get(hex); if (!m) { m = new THREE.MeshBasicMaterial({ color: hex, toneMapped: false }); mats.set(hex, m); } return m; };
const box = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, ol = 0.02) => at(part(new THREE.BoxGeometry(w, h, d), color, ol), x, y, z);
const cyl = (rt: number, rb: number, h: number, color: string, x = 0, y = 0, z = 0, ol = 0.02, seg = 20) => at(part(new THREE.CylinderGeometry(rt, rb, h, seg), color, ol), x, y, z);
const sph = (r: number, color: string, x = 0, y = 0, z = 0, ol = 0.02) => at(part(new THREE.SphereGeometry(r, 18, 14), color, ol), x, y, z);
const flat = (w: number, h: number, color: string, x: number, y: number, z: number, rx = 0, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon(color)); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); return m; };
const lit = (w: number, h: number, color: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(color)); m.position.set(x, y, z); return m; };

function textTex(lines: string[], w: number, h: number, bg: string, fg: string, font: string): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d")!;
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = font; x.textAlign = "center"; x.textBaseline = "middle";
  lines.forEach((l, i) => x.fillText(l, w / 2, (h * (i + 1)) / (lines.length + 1)));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function windowsTex(cols: number, rows: number, base: string, lightsOn: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = cols * 32; c.height = rows * 40; const x = c.getContext("2d")!;
  x.fillStyle = base; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const on = lightsOn && ((i * 7 + j * 3) % 5 < 3); x.fillStyle = on ? "#ffd98a" : "#7fb5de"; x.fillRect(i * 32 + 7, j * 40 + 8, 18, 24); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const texBox = (w: number, h: number, d: number, tex: THREE.Texture, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(x, y, z); return m;
};

/** A room shell: floor, back wall, side walls, ceiling. */
function shell(g: THREE.Group, floor: string, wall: string, side: string, ceiling: string, width = 16, depth = 14, height = 13) {
  g.add(flat(width * 2, depth * 2, floor, 0, 0, 0, -Math.PI / 2));
  g.add(flat(width * 2, height, wall, 0, height / 2, -depth / 2));
  g.add(flat(depth + 14, height, side, -width, height / 2, 0, 0, Math.PI / 2));
  g.add(flat(depth + 14, height, side, width, height / 2, 0, 0, -Math.PI / 2));
  g.add(flat(width * 2, depth + 14, ceiling, 0, height, 0, Math.PI / 2));
}

/* ---------------- sets ---------------- */
function buildSet(id: SetId, light: Light3D): THREE.Group {
  const g = new THREE.Group(); const night = light === "night";
  const skyWin = night ? "#1b2a6b" : light === "evening" ? "#ff9a6b" : "#8fd3ff";
  const books = ["#d9534f", "#3c6fb0", "#e8b630", "#4aa66a"];
  if (id === "library") {
    shell(g, "#8a5f3c", "#e6d3b3", "#d8c29c", "#f3e6cf");
    for (const x of [-9, -4.5, 4.5, 9]) { g.add(box(3.8, 6.4, 0.5, "#6b4226", x, 3.2, -6.7)); for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) g.add(box(0.3, 1.0 + ((k + r) % 3) * 0.12, 0.3, books[(k * 3 + r) % 4], x - 1.6 + k * 0.4, 0.9 + r * 1.5, -6.35)); }
    g.add(lit(3, 3.6, skyWin, 0, 4.4, -6.93));
    g.add(cyl(3.6, 3.6, 0.05, "#9c3f4f", 0, 0.04, 0, 0, 48));
    g.add(box(2.6, 0.14, 1.2, "#8a5a36", 0, 1.3, -5)); for (const x of [-1.1, 1.1]) g.add(box(0.14, 1.3, 1, "#6b4226", x, 0.65, -5));
    for (let i = 0; i < 4; i++) g.add(box(0.9 - i * 0.1, 0.16, 0.6, books[i], -0.5, 1.46 + i * 0.16, -5));
    g.add(sph(0.38, "#3c8fd9", 0.7, 1.75, -5));
    g.add(box(2.4, 0.12, 0.2, "#6b4226", 0, 6.35, -6.8)); g.add(box(0.1, 3.6, 0.2, "#6b4226", 0, 4.4, -6.85));
    for (const x of [-2.4, 2.4]) g.add(lit(0.45, 0.55, "#ffe2a0", x, 5.4, -6.8));
    return g;
  }
  if (id === "office") {
    shell(g, "#8d99a8", "#dfe6ee", "#cbd5e1", "#eef2f7");
    g.add(lit(12, 4, skyWin, 0, 4.6, -6.93)); for (let i = -3; i <= 3; i++) g.add(box(0.12, 4.2, 0.2, "#64748b", i * 2, 4.6, -6.85, 0.01));
    for (const x of [-3.2, 3.2]) { g.add(box(3.2, 0.14, 1.4, "#b88a5a", x, 1.5, -4.6)); for (const d of [-1.4, 1.4]) g.add(box(0.12, 1.5, 1.2, "#475569", x + d, 0.75, -4.6)); g.add(box(1.5, 0.9, 0.1, "#1e293b", x, 2.3, -4.8)); }
    for (let i = 0; i < 9; i++) { const h = 0.7 + ((i * 5) % 7) * 0.3; g.add(lit(0.9, h, "#5f7f9f", -5.2 + i * 1.3, 2.6 + h / 2, -6.91)); }
    g.add(box(3.4, 0.9, 0.12, "#1e3a5f", 0, 7.2, -6.8)); g.add(lit(2.8, 0.14, "#7df3ff", 0, 7.2, -6.7));
    for (const x of [-3.3, 3.3]) { g.add(cyl(0.45, 0.32, 0.7, "#b5651d", x, 0.35, -6)); g.add(sph(0.65, "#3fa35a", x, 1.25, -6)); }
    return g;
  }
  if (id === "village") {
    g.add(flat(80, 60, "#c9a46a", 0, 0, 0, -Math.PI / 2));
    for (const [x, z] of [[-8, -8], [0, -12], [8, -8]]) { g.add(box(4.4, 3, 2.6, "#d99a6c", x, 1.5, z)); const roof = cyl(0.1, 3.7, 2.2, "#b7832f", x, 4.1, z, 0.02, 4); roof.rotation.y = Math.PI / 4; g.add(roof); g.add(box(1, 1.9, 0.1, "#6b4226", x, 0.95, z + 1.35)); }
    for (const x of [-13, -4, 5, 13]) { g.add(cyl(0.3, 0.45, 3.4, "#7a4a2a", x, 1.7, -10)); g.add(sph(1.8, "#3f9d52", x, 4.6, -10)); }
    g.add(cyl(1.1, 1.1, 0.9, "#a8603f", 3.4, 0.45, -6)); for (const x of [2.4, 4.4]) g.add(box(0.14, 2.6, 0.14, "#6b4226", x, 1.3, -6)); g.add(box(2.3, 0.14, 0.14, "#6b4226", 3.4, 2.6, -6));
    for (const x of [-3.6, -3, -2.4]) g.add(sph(0.36, "#b5562b", x, 0.36, -5.4));
    g.add(sph(0.9, "#ffd23f", -3.4, 8.2, -14));
    for (let i = -8; i <= 8; i++) g.add(box(0.14, 0.9, 0.14, "#8a5a36", i * 0.7, 0.45, -7.2)); g.add(box(11.4, 0.1, 0.1, "#8a5a36", 0, 0.7, -7.2));
    for (const x of [-8, 0, 8]) g.add(box(0.8, 0.8, 0.1, "#4a2a18", x + 1.4, 1.8, x ? -6.65 : -10.65));
    return g;
  }
  if (id === "fort") {
    g.add(flat(80, 60, "#d8b98a", 0, 0, 0, -Math.PI / 2));
    g.add(box(34, 4.2, 1.2, "#c1784a", 0, 2.1, -10));
    for (let i = -10; i <= 10; i++) g.add(box(0.9, 0.8, 1.2, "#c1784a", i * 1.6, 4.6, -10));
    for (const x of [-9, 9]) { g.add(cyl(2, 2.3, 7, "#b26a3f", x, 3.5, -9.6)); g.add(sph(2.1, "#e0a45c", x, 7, -9.6)); }
    g.add(box(3.4, 3.2, 0.2, "#4a2a18", 0, 1.6, -9.3)); g.add(cyl(0.08, 0.08, 3, "#5a3820", 0, 6.2, -10)); g.add(box(1.6, 0.9, 0.08, "#ff8a1f", 0.85, 7.2, -10));
    for (let r = 0; r < 4; r++) for (let i = -8; i <= 8; i++) { const x = i * 1.8 + (r % 2) * 0.9; if (Math.abs(x) > 2.4 || r > 2) g.add(box(1.5, 0.08, 0.05, "#9c5a34", x, 0.7 + r, -9.36)); }
    const arch = cyl(1.7, 1.7, 0.2, "#4a2a18", 0, 3.2, -9.3, 0, 32); arch.rotation.x = Math.PI / 2; g.add(arch);
    for (const x of [-3, 3]) { g.add(box(1.1, 2.2, 0.08, "#8f1d2c", x, 2.6, -9.3)); g.add(sph(0.22, "#ffd23f", x, 2.8, -9.2)); }
    for (let i = -5; i <= 5; i++) g.add(box(1.3, 0.04, 1.3, "#c39a6b", i % 2 ? 0.7 : -0.7, 0.03, i * 1.4 - 2));
    return g;
  }
  if (id === "stage") {
    g.add(flat(60, 60, "#2a2058", 0, 0, 0, -Math.PI / 2));
    g.add(flat(60, 30, "#4b3a96", 0, 10, -9));
    const plat = cyl(5.6, 5.8, 0.25, "#7c5cff", 0, 0.12, 0, 0.03, 48); g.add(plat);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(6.4 + i * 1.5, 0.07, 8, 64), glow(["#2ee6ff", "#ff4fa3", "#ffd23f"][i])); r.rotation.x = Math.PI / 2; r.position.y = 0.2; g.add(r); }
    for (let i = -3; i <= 3; i++) g.add(lit(0.25, 9, ["#2ee6ff", "#ff4fa3", "#a78bfa"][Math.abs(i) % 3], i * 2.1, 5.4, -8.9));
    return g;
  }
  if (id === "classroom") {
    shell(g, "#b88a5a", "#efe8cf", "#e2dcc2", "#f4efe0");
    g.add(box(30, 2.6, 0.1, "#5a9c88", 0, 1.3, -6.9, 0));
    const board = texBox(7.4, 3.1, 0.16, textTex(["Aaj ka topic", "✏️  ———  📚"], 512, 220, "#234a3a", "#f3f6ef", "bold 46px Poppins, sans-serif"), 0, 4.2, -6.85); g.add(board);
    g.add(box(7.7, 3.4, 0.12, "#7a4a2a", 0, 4.2, -6.92, 0.01));
    for (const x of [-6.5, 6.5]) { g.add(lit(2.2, 3, skyWin, x, 4.4, -6.93)); g.add(box(2.5, 0.12, 0.2, "#d8d2bd", x, 2.85, -6.8, 0.01)); g.add(box(0.1, 3.1, 0.2, "#d8d2bd", x, 4.4, -6.8, 0.01)); }
    const clock = cyl(0.55, 0.55, 0.1, "#ffffff", 6.5, 6.6, -6.85, 0.02); clock.rotation.x = Math.PI / 2; g.add(clock);
    for (let r = 0; r < 2; r++) for (let c = -3; c <= 3; c++) { const x = c * 2.6, z = -3.2 - r * 2.2; g.add(box(1.7, 0.1, 1.0, "#c89a64", x, 1.5, z)); g.add(box(0.1, 1.5, 0.1, "#6b6f80", x - 0.7, 0.75, z)); g.add(box(0.1, 1.5, 0.1, "#6b6f80", x + 0.7, 0.75, z)); g.add(box(0.8, 0.1, 0.8, "#3c6fb0", x, 1.0, z + 0.9)); g.add(box(0.8, 0.8, 0.1, "#3c6fb0", x, 1.45, z + 1.3)); }
    g.add(box(2.6, 5.2, 1.0, "#8a5a36", 12.5, 2.6, -4.2)); for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) g.add(box(0.28, 0.9, 0.7, ["#d9534f", "#3c6fb0", "#e8b630", "#4aa66a"][(i + k) % 4], 12.5 - 0.9 + k * 0.36, 1.0 + i * 1.2, -3.8, 0.008));
    for (let i = -2; i <= 2; i++) g.add(lit(2.4, 0.3, "#fffbe8", i * 4.6, 7.9, -2));
    return g;
  }
  if (id === "room") {
    shell(g, "#9a6b4a", "#e9c9a2", "#dcb98f", "#f5e8d4");
    g.add(cyl(4.2, 4.2, 0.06, "#b4527a", 0, 0.04, 0.5, 0, 48));
    g.add(lit(5.4, 3.6, skyWin, 0, 4.4, -6.93)); g.add(box(5.9, 0.14, 0.2, "#fff4e0", 0, 2.55, -6.8, 0.01)); g.add(box(5.9, 0.14, 0.2, "#fff4e0", 0, 6.25, -6.8, 0.01)); g.add(box(0.14, 3.8, 0.2, "#fff4e0", -2.95, 4.4, -6.8, 0.01)); g.add(box(0.14, 3.8, 0.2, "#fff4e0", 2.95, 4.4, -6.8, 0.01)); g.add(box(0.1, 3.7, 0.2, "#fff4e0", 0, 4.4, -6.8, 0.01));
    g.add(box(5.6, 1.1, 2.1, "#3d6fb5", -8.2, 0.7, -5.2)); g.add(box(5.6, 1.9, 0.7, "#3d6fb5", -8.2, 1.6, -6.2)); g.add(box(0.7, 1.4, 2.1, "#34609c", -10.8, 1.1, -5.2)); g.add(box(0.7, 1.4, 2.1, "#34609c", -5.6, 1.1, -5.2));
    g.add(box(1.5, 0.12, 1.5, "#7a4a2a", 7.6, 1.5, -5.4)); g.add(box(0.14, 1.5, 0.14, "#5a3820", 7.6, 0.75, -5.4)); g.add(cyl(0.7, 0.45, 0.8, "#ffe9a8", 7.6, 2.3, -5.4, 0.02)); g.add(sph(0.5, "#ffd23f", 7.6, 2.3, -5.4));
    g.add(box(1.6, 2.2, 0.1, "#5a3820", -2.4, 5.9, -6.9, 0.01)); g.add(lit(1.4, 2.0, "#ff8a1f", -2.4, 5.9, -6.84)); g.add(box(1.8, 1.3, 0.1, "#5a3820", 4.3, 6.1, -6.9, 0.01)); g.add(lit(1.6, 1.1, "#2ee6ff", 4.3, 6.1, -6.84));
    g.add(cyl(0.55, 0.4, 0.8, "#b5651d", 10.2, 0.4, -5.8)); for (let i = 0; i < 5; i++) { const l = sph(0.55, "#3fa35a", 10.2 + Math.sin(i * 2) * 0.5, 1.5 + i * 0.3, -5.8 + Math.cos(i * 2) * 0.5); l.scale.set(0.7, 1.3, 0.4); g.add(l); }
    return g;
  }
  if (id === "lab") {
    shell(g, "#d9dee6", "#cfe6ee", "#bcd7e0", "#eef4f7");
    g.add(box(30, 0.14, 14, "#c0c9d4", 0, 0.02, 0, 0).clone());
    for (let i = -4; i <= 4; i++) g.add(box(1.2, 0.02, 14, i % 2 ? "#b9c3cf" : "#e8edf3", i * 1.6, 0.03, 0, 0));
    g.add(box(18, 1.6, 2.2, "#7a8aa0", 0, 0.8, -5.4)); g.add(box(18.3, 0.18, 2.5, "#e9eef4", 0, 1.7, -5.4));
    const flaskColors = ["#ff4fa3", "#39ff88", "#2ee6ff", "#ffd23f", "#a855f7"];
    for (let i = 0; i < 9; i++) { const x = -7.2 + i * 1.8; const col = flaskColors[i % 5]; g.add(cyl(0.12, 0.34, 0.7, "#dff5ff", x, 2.15, -5.4, 0.015, 14)); g.add(cyl(0.34, 0.34, 0.25, col, x, 2.0, -5.4, 0.005, 14)); if (i % 2) g.add(sph(0.34, col, x, 2.05, -5.0, 0.012)); }
    g.add(texBox(5.2, 2.8, 0.2, textTex(["E = mc²", "H₂O  CO₂  O₂"], 512, 256, "#0d2a5a", "#7df3ff", "bold 54px Poppins, sans-serif"), 0, 5.2, -6.85));
    for (const x of [-9, 9]) { g.add(box(3.4, 4.6, 1.0, "#8a97ab", x, 2.3, -6.2)); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) g.add(cyl(0.2, 0.2, 0.7, flaskColors[(r + k) % 5], x - 1.2 + k * 0.8, 0.9 + r * 1.1, -5.6, 0.01, 12)); }
    for (let i = -2; i <= 2; i++) g.add(lit(2.6, 0.3, "#f2fbff", i * 4, 7.9, -2));
    return g;
  }
  if (id === "street") {
    g.add(flat(80, 70, "#3b3f50", 0, 0, -4, -Math.PI / 2));
    g.add(flat(80, 4.5, "#9aa0ad", 0, 0.02, -13, -Math.PI / 2)); g.add(flat(80, 4, "#9aa0ad", 0, 0.02, 9, -Math.PI / 2));
    for (let i = -8; i <= 8; i++) g.add(flat(1.4, 0.2, "#f2f2f2", i * 3.2, 0.03, -3, -Math.PI / 2));
    const bcol = ["#d96b6b", "#6b8fd9", "#e0b25a", "#6bc2a1", "#b57bd9", "#e08a5a"];
    for (let i = -6; i <= 6; i++) { const h = 7 + ((i * 37) % 5 + 5) % 5 * 1.7, w = 3.2, x = i * 3.7; const tex = windowsTex(3, Math.round(h / 1.4), bcol[(i + 6) % 6], night || light === "evening"); g.add(texBox(w, h, 3, tex, x, h / 2, -16)); g.add(box(w + 0.2, 0.3, 3.2, "#2f3347", x, h + 0.1, -16, 0.01)); }
    for (let i = 0; i < 4; i++) { const h = 6 + (i % 3) * 2, tex = windowsTex(2, Math.round(h / 1.4), bcol[(i + 2) % 6], night); g.add(texBox(3, h, 3, tex, -13 - i * 0.6, h / 2, 6 - i * 4)); g.add(texBox(3, h + 1, 3, windowsTex(2, Math.round((h + 1) / 1.4), bcol[(i + 4) % 6], night), 13 + i * 0.6, (h + 1) / 2, 6 - i * 4)); }
    for (const x of [-6.5, 6.5]) { g.add(cyl(0.1, 0.12, 4.6, "#505668", x, 2.3, -10.5)); g.add(box(1.1, 0.2, 0.4, "#505668", x + 0.4, 4.6, -10.5)); g.add(lit(0.8, 0.12, night || light === "evening" ? "#ffe9a8" : "#e8eef5", x + 0.55, 4.48, -10.5)); }
    for (const x of [-4, 3.6, 9]) { g.add(cyl(0.18, 0.22, 1.8, "#6b4429", x, 0.9, -10.8)); g.add(sph(1.1, "#3fa35a", x, 2.8, -10.8)); g.add(sph(0.8, "#4fbf6a", x + 0.5, 3.4, -10.6)); }
    g.add(box(2.7, 0.8, 1.3, "#e04f4f", 5.4, 0.7, -7.2)); g.add(box(1.5, 0.7, 1.2, "#e04f4f", 5.2, 1.35, -7.2)); g.add(lit(1.3, 0.5, "#bfe8ff", 5.2, 1.4, -6.58));
    for (const wx of [4.5, 6.3]) { const wh = cyl(0.34, 0.34, 0.3, "#1c1c24", wx, 0.34, -6.5, 0.01, 16); wh.rotation.x = Math.PI / 2; g.add(wh); }
    return g;
  }
  // park
  g.add(flat(80, 70, "#58b368", 0, 0, -4, -Math.PI / 2));
  g.add(flat(5, 60, "#d9c28f", 0, 0.03, -2, -Math.PI / 2));
  for (let i = -3; i <= 3; i++) { const h = sph(7 + Math.abs(i), "#6cc57e", i * 11, -2, -24, 0); h.scale.set(1.4, 0.9, 0.5); g.add(h); }
  const tc = ["#2f9e56", "#3fb265", "#278a49"];
  for (const [x, z, s] of [[-8, -9, 1.2], [8.5, -10, 1.4], [-13, -3, 1.1], [13, -2, 1.3], [-5, -14, 1.5], [4, -15, 1.3], [0, -18, 1.8]] as [number, number, number][]) { g.add(cyl(0.22 * s, 0.3 * s, 2.2 * s, "#7a4b2b", x, 1.1 * s, z)); g.add(sph(1.5 * s, tc[(Math.abs(x) | 0) % 3], x, 3.3 * s, z)); g.add(sph(1.1 * s, tc[(Math.abs(z) | 0) % 3], x + 0.6 * s, 4.1 * s, z + 0.2)); }
  g.add(box(2.8, 0.15, 0.8, "#a8703b", -6.5, 0.9, -4.5)); g.add(box(2.8, 0.7, 0.12, "#a8703b", -6.5, 1.35, -4.9)); g.add(box(0.14, 0.9, 0.7, "#4a4f63", -7.7, 0.45, -4.5)); g.add(box(0.14, 0.9, 0.7, "#4a4f63", -5.3, 0.45, -4.5));
  const pond = cyl(2.6, 2.6, 0.06, "#4aa3e0", 8, 0.05, -5, 0, 40); pond.scale.z = 0.7; g.add(pond);
  for (let i = 0; i < 18; i++) g.add(sph(0.13, ["#ff4fa3", "#ffd23f", "#ffffff", "#a855f7"][i % 4], -11 + (i * 1.3) % 22, 0.15, -2 - (i * 1.7) % 8, 0));
  if (!night) { const sun = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 18), glow(light === "evening" ? "#ffb066" : "#fff3b0")); sun.position.set(-15, 14, -40); g.add(sun); }
  else { const moon = new THREE.Mesh(new THREE.SphereGeometry(2, 24, 18), glow("#f4f1d0")); moon.position.set(14, 15, -40); g.add(moon); }
  for (let i = 0; i < 6; i++) { const cl = grp(); for (let k = 0; k < 4; k++) cl.add(sph(1.3 - Math.abs(k - 1.5) * 0.25, night ? "#4a5590" : "#ffffff", k * 1.2, Math.sin(k) * 0.3, 0, 0)); cl.position.set(-26 + i * 10, 11 + (i % 3) * 2, -32); g.add(cl); }
  return g;
}

/* ---------------- props ---------------- */
function buildProp(kind: string): THREE.Group {
  const g = new THREE.Group();
  switch (kind) {
    case "table": g.add(box(2.4, 0.14, 1.3, "#c89a64", 0, 1.35, 0)); for (const [x, z] of [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) g.add(box(0.14, 1.3, 0.14, "#8a5a36", x, 0.65, z)); break;
    case "chair": g.add(box(0.9, 0.1, 0.9, "#3c6fb0", 0, 0.95, 0)); g.add(box(0.9, 0.9, 0.1, "#3c6fb0", 0, 1.45, -0.4)); for (const [x, z] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) g.add(box(0.1, 0.95, 0.1, "#5a3820", x, 0.47, z)); break;
    case "plant": g.add(cyl(0.5, 0.36, 0.7, "#b5651d", 0, 0.35, 0)); for (let i = 0; i < 6; i++) { const l = sph(0.5, "#3fa35a", Math.sin(i * 1.7) * 0.4, 1.2 + i * 0.22, Math.cos(i * 1.7) * 0.4); l.scale.set(0.6, 1.4, 0.4); l.rotation.z = Math.sin(i) * 0.4; g.add(l); } break;
    case "lamp": g.add(cyl(0.3, 0.36, 0.1, "#3a3f55", 0, 0.05, 0)); g.add(cyl(0.05, 0.05, 2.6, "#3a3f55", 0, 1.35, 0)); g.add(cyl(0.2, 0.7, 0.8, "#ffe9a8", 0, 2.8, 0)); g.add(sph(0.35, "#fff3b0", 0, 2.7, 0)); break;
    case "globe": g.add(cyl(0.45, 0.55, 0.15, "#5a3820", 0, 0.08, 0)); g.add(cyl(0.06, 0.06, 1.0, "#5a3820", 0, 0.6, 0)); g.add(sph(0.85, "#3c8fd9", 0, 1.55, 0)); g.add(sph(0.5, "#4aa66a", 0.35, 1.7, 0.45, 0.01)); g.add(sph(0.35, "#4aa66a", -0.5, 1.4, 0.4, 0.01)); break;
    case "trophy": g.add(box(1.2, 0.6, 1.2, "#7c5cff", 0, 0.3, 0)); g.add(cyl(0.12, 0.2, 0.7, "#ffcf3a", 0, 0.95, 0)); g.add(cyl(0.55, 0.2, 0.8, "#ffcf3a", 0, 1.6, 0)); g.add(sph(0.2, "#ffcf3a", -0.55, 1.65, 0)); g.add(sph(0.2, "#ffcf3a", 0.55, 1.65, 0)); break;
    case "balloons": { const cols = ["#ff4fa3", "#ffd23f", "#2ee6ff", "#a855f7", "#39ff88"]; for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.42, y = 3.2 + (i % 2) * 0.5; const b = sph(0.5, cols[i], x, y, Math.sin(i) * 0.2); b.scale.set(0.9, 1.15, 0.9); g.add(b); const s = cyl(0.01, 0.01, y - 0.6, "#dddddd", x * 0.5, (y - 0.6) / 2, 0, 0, 4); g.add(s); } g.add(box(0.8, 0.3, 0.8, "#7c5cff", 0, 0.15, 0)); break; }
    case "books": for (let i = 0; i < 5; i++) g.add(box(1.3 - i * 0.07, 0.24, 0.9, ["#d9534f", "#3c6fb0", "#e8b630", "#4aa66a", "#a855f7"][i], (i % 2) * 0.08, 0.12 + i * 0.25, 0)); break;
    case "tree": g.add(cyl(0.3, 0.4, 2.6, "#7a4b2b", 0, 1.3, 0)); g.add(sph(1.8, "#2f9e56", 0, 3.7, 0)); g.add(sph(1.3, "#3fb265", 0.9, 4.6, 0.3)); break;
    case "sign": g.add(cyl(0.08, 0.08, 2.2, "#6b4429", 0, 1.1, 0)); g.add(texBox(2.2, 1.3, 0.14, textTex(["QUIZ", "TIME!"], 256, 160, "#ffd23f", "#2a1b4a", "bold 56px Poppins, sans-serif"), 0, 2.5, 0)); break;
    default: g.add(box(1.3, 1.3, 1.3, "#c89a64", 0, 0.65, 0)); g.add(box(1.35, 0.12, 0.2, "#8a5a36", 0, 0.65, 0.66, 0.01)); g.add(box(0.2, 1.35, 0.2, "#8a5a36", 0, 0.65, 0.66, 0.01)); break;
  }
  return g;
}

const setCache = new Map<string, THREE.Group>(); const propCache = new Map<string, THREE.Group>();
const shadows = (o: THREE.Object3D) => o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } });
/** Swaps the flat cartoon shading of sets and props for physically based materials, with grain on floors. */
const pbr = new Map<string, THREE.MeshStandardMaterial>();
let grain: THREE.CanvasTexture | null = null;
function grainTex() {
  if (grain) return grain;
  const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d")!;
  x.fillStyle = "#fff"; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(0,0,0,${0.02 + ((i * 7) % 5) * 0.02})`; x.fillRect(i * 32, 0, 32, 512); x.fillStyle = "rgba(0,0,0,0.25)"; x.fillRect(i * 32, 0, 1, 512); x.fillRect(i * 32, (i * 197) % 512, 32, 1); }
  grain = new THREE.CanvasTexture(c); grain.colorSpace = THREE.SRGBColorSpace; grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(3, 3); grain.anisotropy = 8;
  return grain;
}
function realistic(root: THREE.Object3D, wood = false) {
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material)) return;
    const old = m.material as THREE.MeshToonMaterial;
    if ((old as THREE.Material).side === THREE.BackSide) { m.visible = false; return; } // cartoon outline shell
    if (!old.isMeshToonMaterial) return;
    const floor = m.geometry.type === "PlaneGeometry" && m.position.y < 0.05 && Math.abs(m.rotation.x + Math.PI / 2) < 0.01 && (m.geometry as THREE.PlaneGeometry).parameters.width > 10;
    const key = `${old.color.getHexString()}|${old.map?.uuid ?? ""}|${floor}|${wood}`;
    let n = pbr.get(key);
    if (!n) { n = new THREE.MeshStandardMaterial({ color: old.color, map: old.map ?? (floor && wood ? grainTex() : null), roughness: floor ? 0.5 : 0.8, metalness: 0.02 }); pbr.set(key, n); }
    m.material = n;
  });
}
const getSet = (id: SetId, l: Light3D) => { const k = `${id}|${l}`; let g = setCache.get(k); if (!g) { g = buildSet(id, l); dress(g, id, l === "night"); realistic(g, id === "classroom" || id === "room" || id === "library"); shadows(g); setCache.set(k, g); } return g; };

/* ---------------- lighting ---------------- */
function applyLight(W: World, l: Light3D, indoor: boolean) {
  W.scene.background = skyTexture(l);
  W.scene.fog = indoor ? null : new THREE.Fog(l === "day" ? 0xcfe9ff : l === "evening" ? 0xc8708a : 0x121c48, 25, 80);
  W.scene.environmentIntensity = l === "night" ? 0.2 : 0.45;
  if (l === "day") { W.amb.color.set(0xffffff); W.amb.intensity = indoor ? 0.8 : 0.7; W.key.color.set(0xfff4e0); W.key.intensity = 2.2; W.rim.color.set(0xb9a4ff); W.rim.intensity = 1.0; }
  else if (l === "evening") { W.amb.color.set(0xffd2b8); W.amb.intensity = 0.6; W.key.color.set(0xff9d5c); W.key.intensity = 2.0; W.rim.color.set(0xff7ab0); W.rim.intensity = 1.5; }
  else { W.amb.color.set(0x8fa0ff); W.amb.intensity = indoor ? 0.55 : 0.35; W.key.color.set(0x9db4ff); W.key.intensity = 1.2; W.rim.color.set(0x5f7bff); W.rim.intensity = 1.4; }
}

/** Phones get a smaller shadow map so preview and export stay smooth. */
const lowPower = () => typeof navigator !== "undefined" && (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4);

/** Cinematic finish: a warm or cool tint plus a soft vignette over the 3D frame. */
function grade(ctx: CanvasRenderingContext2D, l: Light3D) {
  const { w, h } = DIMS;
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = l === "night" ? "rgba(60,90,200,0.25)" : "rgba(255,170,90,0.22)";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
  const v = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.45, w / 2, h * 0.48, Math.max(w, h) * 0.72);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(8,4,20,0.45)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/* ---------------- main entry ---------------- */
export type WorldArgs = {
  scene: Scene; t: number; local: number; speaker?: Character; listener?: Character;
  mouth: number; talking: boolean; mood: Mood; entry: number; baseY: number; lowCaption: boolean;
};

const camLook = new THREE.Vector3();
/** Draws the whole 3D scene (set, props, characters) over the full video frame. Returns false if WebGL is unavailable. */
export function drawWorld(ctx: CanvasRenderingContext2D, a: WorldArgs): boolean {
  const W = getWorld(); if (!W) return false;
  const sc = a.scene, setId = (sc.set3d as SetId) || "stage", light = sc.light3d ?? "day";
  const q = Math.max(ctx.getTransform().a, 0.667), pw = Math.round(DIMS.w * q), ph = Math.round(DIMS.h * q);
  if (W.W !== pw || W.H !== ph) { W.renderer.setSize(pw, ph, false); W.W = pw; W.H = ph; }
  const portrait = DIMS.h > DIMS.w, indoor = !OUTDOOR.includes(setId);
  applyLight(W, light, indoor);

  // scene graph: set + props + characters
  const added: THREE.Object3D[] = [];
  const add = (o: THREE.Object3D) => { W.scene.add(o); added.push(o); };
  if (!W.renderer.shadowMap.enabled) {
    W.renderer.shadowMap.enabled = true; W.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    W.key.castShadow = true; const sm = lowPower() ? 1024 : 2048; W.key.shadow.mapSize.set(sm, sm); W.key.shadow.radius = 4; W.key.shadow.bias = -0.001; W.key.shadow.normalBias = 0.04;
    Object.assign(W.key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.5, far: 60 }); W.key.shadow.camera.updateProjectionMatrix();
  }
  add(getSet(setId, light));
  for (const pr of sc.props3d ?? []) {
    const key = `${sc.id}:${pr.id}:${pr.kind}`; let g = propCache.get(key); if (!g) { g = buildProp(pr.kind); realistic(g); propCache.set(key, g); }
    g.position.set(pr.x, 0, pr.z); g.rotation.y = (pr.rot * Math.PI) / 180; g.scale.setScalar(pr.s); add(g);
  }
  const pair = !!a.speaker && !!a.listener && a.speaker.id !== a.listener.id;
  const sx = pair ? (portrait ? -1.25 : -2.1) : 0, lx = portrait ? 1.3 : 2.2;
  const dur = Math.max(0.5, sc.duration), mv = sc.move3d ?? "stay";
  // speaker movement along the set
  let spX = sx, spZ = 0, spPose = ((sc.pose3d ?? a.speaker?.defaultPose ?? "idle") as Pose3D), spYaw = (pair ? 22 : 0) + (sc.angle3d ?? 0), walking = false;
  if (mv === "walk-in") { const k = clamp(a.local / (dur * 0.38)); spX = lerp(sx - 6.5, sx, easeOut(k)); walking = k < 1; }
  else if (mv === "walk-across") { const k = clamp(a.local / dur); spX = lerp(sx - 3.2, sx + 3.2, k); walking = true; }
  else if (mv === "walk-out") { const k = clamp((a.local - dur * 0.55) / (dur * 0.45)); spX = lerp(sx, sx + 7, k * k); walking = k > 0 && k < 1; }
  else if (mv === "approach") { const k = clamp(a.local / (dur * 0.4)); spZ = lerp(-3.4, 0.4, easeOut(k)); walking = k < 1; }
  if (walking) { spPose = mv === "approach" ? "walking" : "walking"; spYaw = mv === "approach" ? 0 : 82; }
  const cast: { c: Character; x: number; z: number; yaw: number; pose: Pose3D; mood: Mood; talking: boolean; mouth: number; look: number; off: number }[] = [];
  if (a.speaker?.renderMode === "3d") cast.push({ c: a.speaker, x: spX, z: spZ, yaw: spYaw, pose: spPose, mood: a.mood, talking: a.talking && !walking, mouth: a.mouth, look: pair ? 0.7 : 0, off: 0 });
  if (a.listener?.renderMode === "3d" && pair) cast.push({ c: a.listener, x: lx, z: 0, yaw: -22 + (sc.angle3d ?? 0), pose: ((sc.listenerPose3d ?? a.listener.defaultPose ?? "idle") as Pose3D), mood: sc.mood === "sad" ? "sad" : "calm", talking: false, mouth: 0, look: -0.7, off: 1.3 });
  for (const c of cast) {
    const rig = getRig(c.c); rig.root.position.set(c.x, 0, c.z); rig.root.rotation.set(0, (c.yaw * Math.PI) / 180, 0);
    animate(rig, { t: a.t + c.off, pose: c.pose, mood: c.mood, talking: c.talking, mouth: c.mouth, look: c.look, yaw: 0 } as PoseState);
    add(rig.root);
  }

  // camera
  const shot = sc.shot3d ?? "medium", sm = shot === "close" ? 0.6 : shot === "wide" ? 1.4 : 1;
  const p = clamp(a.local / dur), cam = sc.camera;
  const dist = (portrait ? 13.5 : 10.8) * sm * (cam === "push" ? lerp(1.12, 0.84, p) : cam === "pull" ? lerp(0.82, 1.1, p) : 1);
  const focusY = shot === "close" ? 2.0 : 1.55;
  const az = cam === "orbit" ? ((lerp(-20, 20, p) * Math.PI) / 180) : 0, tx = cam === "pan" ? lerp(-1.3, 1.3, p) : 0;
  const cy = cam === "crane" ? lerp(1.0, 3.6, p) : focusY + 0.25;
  W.camera.fov = portrait ? 40 : 32; W.camera.aspect = pw / ph;
  W.camera.position.set(tx + Math.sin(az) * dist, cy, Math.cos(az) * dist); camLook.set(tx, focusY, 0); W.camera.lookAt(camLook);
  // keep the characters' feet just above the caption bar
  W.camera.clearViewOffset(); W.camera.updateProjectionMatrix(); W.camera.updateMatrixWorld(true);
  const feet = new THREE.Vector3(0, 0, 0).project(W.camera), feetPx = ((1 - feet.y) / 2) * ph, wantPx = ((a.baseY - (shot === "close" ? 0 : 30)) / DIMS.h) * ph;
  const shift = feetPx - wantPx; if (Math.abs(shift) > 0.5 && shot !== "close") W.camera.setViewOffset(pw, ph, 0, shift, pw, ph);
  W.camera.updateProjectionMatrix();

  for (const o of added.slice(1)) shadows(o); // characters and props cast onto the set
  try { W.renderer.render(W.scene, W.camera); } finally { for (const o of added) W.scene.remove(o); }
  ctx.drawImage(W.renderer.domElement, 0, 0, DIMS.w, DIMS.h);
  grade(ctx, light);
  return true;
}

/** Small preview of a set (for the picker). */
export function drawSetThumb(ctx: CanvasRenderingContext2D, set: SetId, light: Light3D, w: number, h: number): boolean {
  const W = getWorld(); if (!W) return false;
  const pw = 360, ph = 480; if (W.W !== pw || W.H !== ph) { W.renderer.setSize(pw, ph, false); W.W = pw; W.H = ph; }
  const indoor = !OUTDOOR.includes(set); applyLight(W, light, indoor);
  const g = getSet(set, light); W.scene.add(g);
  W.camera.clearViewOffset(); W.camera.fov = 40; W.camera.aspect = pw / ph; W.camera.position.set(0, 3.2, 14); W.camera.lookAt(0, 2.2, 0); W.camera.updateProjectionMatrix();
  try { W.renderer.render(W.scene, W.camera); } finally { W.scene.remove(g); }
  ctx.drawImage(W.renderer.domElement, 0, 0, w, h); return true;
}
export type { Prop3D };

/** Picks a fitting set for a topic (used by the one-click video builder). */
export function pickSetForTopic(topic: string): SetId {
  const t = topic.toLowerCase();
  if (/exam|study|padh|school|class|teacher|itihas|history|vidyarthi|syllabus|pariksha|gk\b/.test(t)) return "classroom";
  if (/science|vigyan|lab|chemistry|physics|experiment|space|brain|dimaag|sapne|dream|body/.test(t)) return "lab";
  if (/family|parivar|ghar|home|maa|papa|love|pyaar|dost|friend|emotion|sad|zindagi/.test(t)) return "room";
  if (/itihas|history|maurya|gupta|mughal|king|raja|empire|qila|fort|इतिहास|राजा|साम्राज्य/.test(t)) return "fort";
  if (/village|gaon|farm|kisan|गाँव|गांव|किसान/.test(t)) return "village";
  if (/business|paisa|money|job|naukri|city|sheher|startup|market|road|travel|safar/.test(t)) return "street";
  if (/nature|motivat|josh|himmat|sunrise|subah|health|yoga|walk|prakriti|jungle|garden/.test(t)) return "park";
  return "stage";
}

/** Gives every scene the same set, varied camera moves and transitions, and a walk-in for the opening scene. */
export function autoDirect(scenes: Scene[], set: SetId, light: Light3D): Scene[] {
  const cams: Scene["camera"][] = ["push", "pan", "pull", "orbit", "push", "crane"];
  const trs: NonNullable<Scene["transition"]>[] = ["fade", "slide", "zoom", "wipe", "fade", "flash"];
  const shots: NonNullable<Scene["shot3d"]>[] = ["medium", "medium", "close", "wide", "medium", "close"];
  return scenes.map((s, i) => ({ ...s, set3d: set, light3d: light, camera: cams[i % cams.length], shot3d: shots[i % shots.length], transition: i === 0 ? "none" : trs[i % trs.length], move3d: i === 0 ? "walk-in" : "stay" }));
}
