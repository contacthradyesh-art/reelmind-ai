/* Extra scenery that sits inside the narrow portrait frame (|x| < 3.8), in layers behind the characters. */
import * as THREE from "three";
import { at, part } from "./char3d";

const B = (g: THREE.Group, w: number, h: number, d: number, c: string, x: number, y: number, z: number) => g.add(at(part(new THREE.BoxGeometry(w, h, d), c, 0.015), x, y, z));
const C = (g: THREE.Group, rt: number, rb: number, h: number, c: string, x: number, y: number, z: number) => g.add(at(part(new THREE.CylinderGeometry(rt, rb, h, 14), c, 0.012), x, y, z));
const S = (g: THREE.Group, r: number, c: string, x: number, y: number, z: number) => g.add(at(part(new THREE.SphereGeometry(r, 14, 10), c, 0.012), x, y, z));
const COL = ["#d9534f", "#3c6fb0", "#e8b630", "#4aa66a", "#8e5bd0", "#e8793a"];

function shelf(g: THREE.Group, x: number, y: number, z: number, w: number) {
  B(g, w, 0.12, 0.7, "#7a4a2a", x, y, z);
  for (let i = 0, px = x - w / 2 + 0.2; px < x + w / 2 - 0.15; i++, px += 0.26) B(g, 0.2, 0.6 + (i % 3) * 0.14, 0.45, COL[(i * 5) % 6], px, y + 0.38 + (i % 3) * 0.07, z);
}
function plant(g: THREE.Group, x: number, z: number, s = 1) {
  C(g, 0.42 * s, 0.3 * s, 0.7 * s, "#b5651d", x, 0.35 * s, z);
  for (let i = 0; i < 7; i++) S(g, 0.34 * s, i % 2 ? "#2f9e56" : "#4fbf6a", x + Math.sin(i * 2.1) * 0.35 * s, (0.9 + i * 0.17) * s, z + Math.cos(i * 2.1) * 0.3 * s);
}
function frame(g: THREE.Group, x: number, y: number, w: number, h: number, c: string, z = -6.82) {
  B(g, w + 0.2, h + 0.2, 0.08, "#5a3820", x, y, z); B(g, w, h, 0.06, "#f6f1e4", x, y, z + 0.05); B(g, w * 0.7, h * 0.55, 0.04, c, x, y - h * 0.08, z + 0.1); S(g, Math.min(w, h) * 0.12, "#ffd23f", x + w * 0.2, y + h * 0.2, z + 0.12);
}
const lamp = (g: THREE.Group, x: number, z: number, c: string) => { C(g, 0.025, 0.025, 4, "#3a3f55", x, 9, z); C(g, 0.15, 0.62, 0.5, c, x, 6.9, z); S(g, 0.2, "#fff3b0", x, 6.65, z); };
const bunting = (g: THREE.Group, y: number, z: number) => { for (let i = -9; i <= 9; i++) { const f = part(new THREE.ConeGeometry(0.22, 0.5, 3), COL[(i + 9) % 6], 0.008); f.rotation.x = Math.PI; g.add(at(f, i * 0.45, y - Math.cos(i * 0.35) * 0.35, z)); } };
const skirting = (g: THREE.Group, c: string) => { B(g, 30, 0.35, 0.12, c, 0, 0.18, -6.9); B(g, 30, 0.14, 0.12, c, 0, 8.9, -6.9); };

export function dress(g: THREE.Group, id: string, night: boolean) {
  if (["library", "office", "village", "fort"].includes(id)) return;
  if (id === "classroom") {
    skirting(g, "#8a5a36"); bunting(g, 8.4, -6.6); frame(g, -2.7, 6.9, 1.5, 1.2, "#4aa66a"); frame(g, 0, 7, 2.2, 1.3, "#3c6fb0"); frame(g, 2.7, 6.9, 1.5, 1.2, "#e8793a");
    B(g, 2.2, 0.14, 1.1, "#a8703b", 2.6, 1.6, -4.4); B(g, 2, 1.5, 0.9, "#8a5a36", 2.6, 0.75, -4.4); S(g, 0.42, "#3c8fd9", 2.2, 2.2, -4.4); for (let i = 0; i < 3; i++) B(g, 0.8, 0.16, 0.6, COL[i], 3.1, 1.75 + i * 0.17, -4.4);
    plant(g, -3.3, -5, 1.3); lamp(g, -2.2, -3, "#5a9c88"); lamp(g, 2.2, -3, "#5a9c88");
    for (let i = -8; i <= 8; i++) B(g, 0.03, 0.01, 14, "#9a7048", i * 0.9, 0.015, 0);
  } else if (id === "room") {
    skirting(g, "#fff4e0"); for (let k = 0; k < 3; k++) shelf(g, -3, 1.3 + k * 1.2, -6.4, 1.7);
    B(g, 3.4, 0.7, 1.3, "#d9734f", 0.6, 0.6, -5); B(g, 3.4, 1.2, 0.4, "#d9734f", 0.6, 1.3, -5.6); for (const x of [-1.25, 2.45]) B(g, 0.35, 1.1, 1.3, "#b85c3c", x, 0.75, -5); B(g, 0.8, 0.6, 0.25, "#ffd23f", -0.4, 1.3, -5.1); B(g, 0.8, 0.6, 0.25, "#4aa6a0", 1.6, 1.3, -5.1);
    plant(g, 3.3, -5.2, 1.5); frame(g, -1.6, 7.1, 1.3, 1.1, "#8e5bd0"); frame(g, 0.2, 7.4, 1.5, 1.2, "#4aa66a"); frame(g, 2, 7.1, 1.3, 1.1, "#d9534f");
    for (const x of [-3.5, 3.5]) for (let i = 0; i < 4; i++) C(g, 0.17, 0.17, 4.2, "#c8566a", x + Math.sign(x) * -i * 0.02 + (i - 1.5) * 0.22, 4.4, -6.5);
    lamp(g, 0, -3.5, "#ffb066");
  } else if (id === "lab") {
    skirting(g, "#7a8aa0"); for (const y of [6.5, 7.7]) { B(g, 8, 0.1, 0.6, "#8a97ab", 0, y, -6.55); for (let i = -8; i <= 8; i++) { C(g, 0.08, 0.17, 0.45, "#dff5ff", i * 0.45, y + 0.3, -6.55); C(g, 0.17, 0.17, 0.16, COL[(i + 8) % 6], i * 0.45, y + 0.13, -6.5); } }
    for (let i = 0; i < 16; i++) { const a = i * 0.6, y = 0.6 + i * 0.24; S(g, 0.15, "#ff4fa3", 3 + Math.cos(a) * 0.55, y, -4 + Math.sin(a) * 0.55); S(g, 0.15, "#2ee6ff", 3 - Math.cos(a) * 0.55, y, -4 - Math.sin(a) * 0.55); }
    B(g, 0.8, 0.15, 0.6, "#2b3145", -2.6, 1.88, -4.8); C(g, 0.09, 0.09, 0.9, "#2b3145", -2.75, 2.35, -4.8); C(g, 0.17, 0.12, 0.7, "#e9eef4", -2.5, 2.7, -4.8);
    lamp(g, -2.2, -3, "#4aa3e0"); lamp(g, 2.2, -3, "#4aa3e0");
  } else if (id === "street") {
    [["#e8793a", -3.4], ["#4aa66a", 0], ["#8e5bd0", 3.4]].forEach(([c, x], i) => { const X = x as number; B(g, 3.2, 3.4, 1, "#f1dfc0", X, 1.7, -11.8); B(g, 2.2, 1.6, 0.1, night ? "#ffd98a" : "#8fd3ff", X - 0.3, 1.3, -11.2); B(g, 0.6, 2, 0.1, "#5a3820", X + 1.15, 1, -11.2);
      for (let k = 0; k < 7; k++) B(g, 0.45, 0.14, 1, k % 2 ? "#ffffff" : (c as string), X - 1.35 + k * 0.45, 2.55, -10.9); B(g, 2.6, 0.6, 0.12, c as string, X, 3.05, -11.2); for (let k = 0; k < 5; k++) S(g, 0.09, "#fff3b0", X - 0.8 + k * 0.4, 3.05, -11.1 + (i % 2) * 0.01); });
    bunting(g, 6, -9); plant(g, -3, -8.5, 1.1); plant(g, 3.4, -8.5, 1.1);
  } else if (id === "park") {
    for (let i = -14; i <= 14; i++) B(g, 0.18, 1.1, 0.12, "#e9d3a6", i * 0.55, 0.55, -8.5); B(g, 16, 0.14, 0.08, "#c9a978", 0, 0.8, -8.45);
    for (const [x, z] of [[-3.6, -6], [3.8, -7]]) { C(g, 0.22, 0.32, 3, "#7a4b2b", x, 1.5, z); for (let k = 0; k < 8; k++) S(g, 0.75, k % 2 ? "#2f9e56" : "#4fbf6a", x + Math.sin(k * 2.3) * 0.8, 3.6 + (k % 3) * 0.55, z + Math.cos(k * 2.3) * 0.5); }
    for (let i = 0; i < 40; i++) { const x = (i % 2 ? 1 : -1) * (2 + (i % 7) * 0.3), z = -1 - (i % 10) * 0.7; C(g, 0.02, 0.02, 0.3, "#2f9e56", x, 0.15, z); S(g, 0.1, COL[i % 6], x, 0.34, z); }
    plant(g, -2.4, -7.4, 1.2); plant(g, 2.2, -7.6, 1);
  } else {
    B(g, 6, 3.2, 0.2, "#1c1650", 0, 4.6, -7.4); B(g, 5.6, 2.8, 0.1, "#33277a", 0, 4.6, -7.25); for (let i = 0; i < 9; i++) B(g, 0.35, 0.4 + ((i * 3) % 5) * 0.35, 0.1, COL[i % 6], -2 + i * 0.5, 3.6 + (((i * 3) % 5) * 0.35) / 2, -7.1);
    B(g, 9, 0.18, 0.18, "#8a86b0", 0, 8, -5); for (let i = -3; i <= 3; i++) { C(g, 0.18, 0.34, 0.6, "#2b2750", i * 1.1, 7.55, -5); S(g, 0.2, COL[(i + 3) % 6], i * 1.1, 7.2, -5); }
    for (const x of [-3.2, 3.2]) { B(g, 1.1, 2.4, 0.9, "#1c1630", x, 1.2, -4.5); for (const y of [0.8, 1.8]) S(g, 0.34, "#4b4478", x, y, -4.1); }
  }
}
