import * as THREE from "three";
import { imported } from "./model3d";
import type { Character, Mood } from "./types";

/* =====================================================================
   Real 3D characters: a procedural toon-shaded rig built with three.js.
   Every 2D character (look, hair, outfit, accessory) also gets a 3D body.
   The 3D view is rendered by one shared offscreen WebGL renderer and drawn
   into the 2D video canvas, so preview and export need no other changes.
   ===================================================================== */

export type Pose3D = NonNullable<Character["defaultPose"]>;
export const POSES_3D: { id: Pose3D; label: string; icon: string }[] = [
  { id: "idle", label: "Idle", icon: "🧍" }, { id: "explaining", label: "Explain", icon: "🗣" }, { id: "expressive", label: "Expressive", icon: "🙌" },
  { id: "thinking", label: "Thinking", icon: "🤔" }, { id: "shocked", label: "Shocked", icon: "😱" }, { id: "hands-hips", label: "Hands on hips", icon: "🦸" },
  { id: "waving", label: "Wave", icon: "👋" }, { id: "walking", label: "Walk", icon: "🚶" }, { id: "running", label: "Run", icon: "🏃" },
  { id: "jumping", label: "Jump", icon: "🤸" }, { id: "dancing", label: "Dance", icon: "💃" }, { id: "sitting", label: "Sit", icon: "🪑" },
];

export type Model3D = { height: number; head: number; build: number; eye: string; shoe: string; pants: string };
export const DEFAULT_MODEL3D: Model3D = { height: 1, head: 1, build: 1, eye: "#2b1d14", shoe: "#1c1630", pants: "auto" };
export const modelOf = (c: Character): Model3D => ({ ...DEFAULT_MODEL3D, ...(c.model3d ?? {}) } as Model3D);

export type PoseState = { t: number; pose: Pose3D; mood: Mood; talking: boolean; mouth: number; look: number; yaw: number; pitch?: number };

const OUT = 0x140c24;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mixHex = (hex: string, to: string, k: number) => new THREE.Color(hex).lerp(new THREE.Color(to), k);
export const shadeHex = (hex: string, k: number) => `#${(k >= 0 ? mixHex(hex, "#ffffff", k) : mixHex(hex, "#000000", -k)).getHexString()}`;

/* ---------------- shared stage ---------------- */
type Stage = { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; W: number; H: number };
let stage: Stage | null | undefined;
export const STAGE_W = 600, STAGE_H = 900;
/** Fraction of the render height where the character's feet touch the ground. */
export const FEET_AT = 0.915;

function getStage(): Stage | null {
  if (stage !== undefined) return stage;
  try {
    if (typeof document === "undefined") { stage = null; return stage; }
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true });
    renderer.setPixelRatio(1); renderer.setSize(STAGE_W, STAGE_H, false); renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(25, STAGE_W / STAGE_H, 1, 40);
    camera.position.set(0, 1.62, 9.2); camera.lookAt(0, 1.6, 0);
    scene.add(new THREE.AmbientLight(0xffffff, 1.25));
    const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-3, 5, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(0xb9a4ff, 1.6); rim.position.set(4, 3, -5); scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffd6c9, 0.7); fill.position.set(4, 1, 4); scene.add(fill);
    stage = { renderer, scene, camera, W: STAGE_W, H: STAGE_H };
  } catch { stage = null; }
  return stage;
}
export const is3DSupported = () => getStage() !== null;

/* ---------------- materials ---------------- */
let gradient: THREE.DataTexture | null = null;
function gradMap() {
  if (!gradient) { const d = new Uint8Array([70, 150, 225, 255]); gradient = new THREE.DataTexture(d, d.length, 1, THREE.RedFormat); gradient.minFilter = gradient.magFilter = THREE.NearestFilter; gradient.needsUpdate = true; }
  return gradient;
}
export const toon = (c: string | THREE.Color) => new THREE.MeshToonMaterial({ color: c, gradientMap: gradMap() });
const outlineMat = new THREE.MeshBasicMaterial({ color: OUT, side: THREE.BackSide });

export function part(geo: THREE.BufferGeometry, color: string | THREE.Color, outline = 0.026): THREE.Mesh {
  const m = new THREE.Mesh(geo, toon(color));
  if (outline > 0) {
    geo.computeBoundingBox(); const sz = new THREE.Vector3(); geo.boundingBox!.getSize(sz);
    const o = new THREE.Mesh(geo, outlineMat);
    o.scale.set(1 + (2 * outline) / Math.max(0.05, sz.x), 1 + (2 * outline) / Math.max(0.05, sz.y), 1 + (2 * outline) / Math.max(0.05, sz.z));
    m.add(o);
  }
  return m;
}
export const at = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => { o.position.set(x, y, z); return o; };
export const grp = (name?: string) => { const g = new THREE.Group(); if (name) g.name = name; return g; };

/* ---------------- face (canvas texture on the head) ---------------- */
const FACE_PX = 512;
type FaceCtl = { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; draw: (st: PoseState) => void };

function makeFace(skin: string, hair: string, eye: string, mask: boolean): FaceCtl {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = FACE_PX;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const skinDark = shadeHex(skin, -0.22);
  const draw = (st: PoseState) => {
    const { t, mood } = st; ctx.clearRect(0, 0, FACE_PX, FACE_PX); ctx.lineCap = "round"; ctx.lineJoin = "round";
    const phase = (t * 0.9) % 3.6, blink = phase > 3.4 ? Math.sin(((phase - 3.4) / 0.2) * Math.PI) : 0;
    // blush
    const bl = mood === "happy" ? 0.5 : mood === "surprised" ? 0.18 : 0.26;
    for (const sx of [-1, 1]) { const g = ctx.createRadialGradient(256 + sx * 150, 322, 4, 256 + sx * 150, 322, 52); g.addColorStop(0, `rgba(255,96,120,${bl})`); g.addColorStop(1, "rgba(255,96,120,0)"); ctx.fillStyle = g; ctx.fillRect(256 + sx * 150 - 56, 266, 112, 112); }
    const lidBase = mood === "sad" ? 0.2 : mood === "angry" ? 0.26 : mood === "calm" ? 0.05 : mood === "happy" ? 0.04 : -0.08;
    for (const side of [-1, 1]) {
      const cx = 256 + side * 112, cy = 242, rx = mood === "surprised" ? 56 : 51, ry = mood === "surprised" ? 70 : 62;
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
      const lx = cx + st.look * 16, ly = cy + 4 + (mood === "sad" ? 8 : 0);
      ctx.fillStyle = eye; ctx.beginPath(); ctx.ellipse(lx, ly, mood === "surprised" ? 26 : 32, mood === "surprised" ? 34 : 40, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0a0610"; ctx.beginPath(); ctx.ellipse(lx, ly + 2, mood === "surprised" ? 11 : 16, mood === "surprised" ? 15 : 21, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(lx - 11, ly - 14, 9, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(lx + 9, ly + 12, 4.5, 0, Math.PI * 2); ctx.fill();
      // eyelids (skin coloured) for blink + mood
      const L = clamp(Math.max(blink, lidBase)), inner = -side;
      const slantIn = mood === "angry" ? 26 : mood === "sad" ? -4 : 0, slantOut = mood === "angry" ? -8 : mood === "sad" ? 24 : 0;
      const top = cy - ry - 6, drop = L * ry * 2;
      const yl = top + drop + (inner < 0 ? slantIn : slantOut), yr = top + drop + (inner < 0 ? slantOut : slantIn);
      ctx.fillStyle = skin; ctx.beginPath(); ctx.moveTo(cx - rx - 8, top - 10); ctx.lineTo(cx + rx + 8, top - 10); ctx.lineTo(cx + rx + 8, yr); ctx.lineTo(cx - rx - 8, yl); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "#2a1520"; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      if (L > 0.02) { ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(cx - rx, yl); ctx.lineTo(cx + rx, yr); ctx.stroke(); }
      // brows
      const bi = mood === "happy" ? 132 : mood === "sad" ? 128 : mood === "angry" ? 164 : mood === "surprised" ? 112 : 148;
      const bo = mood === "happy" ? 122 : mood === "sad" ? 160 : mood === "angry" ? 128 : mood === "surprised" ? 114 : 146;
      ctx.strokeStyle = hair; ctx.lineWidth = 17;
      ctx.beginPath(); ctx.moveTo(cx - side * 34, bi); ctx.quadraticCurveTo(cx, Math.min(bi, bo) - (mood === "angry" || mood === "sad" ? 2 : 14), cx + side * 46, bo); ctx.stroke();
    }
    // nose
    ctx.strokeStyle = skinDark; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(246, 318); ctx.quadraticCurveTo(256, 330, 268, 318); ctx.stroke();
    // mouth
    if (!mask) {
      const cx = 256, cy = 392, open = clamp(st.mouth);
      const smile = mood === "happy" ? 0.85 : mood === "calm" ? 0.28 : mood === "sad" ? -0.55 : mood === "angry" ? -0.28 : 0.05;
      const w = 52 + (mood === "happy" ? 18 : 0) + open * 12;
      if (open < 0.07 && mood !== "surprised") {
        ctx.strokeStyle = "#7a2236"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(cx - w, cy - smile * 8); ctx.quadraticCurveTo(cx, cy + smile * 40, cx + w, cy - smile * 8); ctx.stroke();
      } else {
        const h = (mood === "surprised" ? 34 : 10) + open * 64;
        ctx.fillStyle = "#5a1626"; ctx.strokeStyle = "#3a0c18"; ctx.lineWidth = 7;
        ctx.beginPath();
        if (mood === "surprised") { ctx.ellipse(cx, cy + 10, 30 + open * 8, h * 0.62, 0, 0, Math.PI * 2); }
        else { ctx.moveTo(cx - w, cy - smile * 8); ctx.quadraticCurveTo(cx, cy - smile * 8 - 12 + smile * 8, cx + w, cy - smile * 8); ctx.quadraticCurveTo(cx, cy + h * 1.9 + smile * 10, cx - w, cy - smile * 8); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        if (mood !== "surprised") {
          ctx.save(); ctx.clip();
          if (open > 0.25 || mood === "happy") { ctx.fillStyle = "#fff"; ctx.fillRect(cx - w, cy - smile * 8 - 4, w * 2, 15 + open * 8); }
          ctx.fillStyle = "#ff7d8e"; ctx.beginPath(); ctx.ellipse(cx, cy + h * 1.15, w * 0.55, 15 + open * 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      }
    }
    if (mood === "sad") { const ty = 300 + ((t * 70) % 70); ctx.fillStyle = "rgba(120,200,255,.9)"; ctx.beginPath(); ctx.ellipse(256 + 142, ty, 9, 14, 0, 0, Math.PI * 2); ctx.fill(); }
    tex.needsUpdate = true;
  };
  return { canvas, tex, draw };
}

/* ---------------- rig ---------------- */
type Joints = {
  hips: THREE.Group; spine: THREE.Group; neck: THREE.Group; head: THREE.Group;
  shL: THREE.Group; shR: THREE.Group; elL: THREE.Group; elR: THREE.Group;
  hipL: THREE.Group; hipR: THREE.Group; knL: THREE.Group; knR: THREE.Group; hairBack?: THREE.Object3D; chair: THREE.Group;
};
export type Rig = { root: THREE.Group; j: Joints; face: FaceCtl; sig: string; dispose: () => void; ext?: (st: PoseState) => void };

const sigOf = (c: Character) => JSON.stringify([c.look, modelOf(c), c.kind]);

function buildRig(c: Character): Rig {
  const L = c.look, m = modelOf(c);
  const skin = L.skin, hairC = L.hair, outfit = L.outfit, accent = L.accent;
  const style = L.outfitStyle ?? "tee";
  const pantsC = m.pants === "auto" ? (style === "traditional" ? "#efe9dc" : style === "uniform" ? "#2c3550" : shadeHex(outfit, -0.55)) : m.pants;
  const B = m.build;
  const root = grp("root"), flip = grp("flip"); root.add(flip);
  const hips = at(grp("hips"), 0, 0.98, 0); flip.add(hips);
  const geos: THREE.BufferGeometry[] = [];
  const G = <T extends THREE.BufferGeometry>(g: T) => { geos.push(g); return g; };

  // hips + legs
  const pelvis = at(part(G(new THREE.SphereGeometry(0.3, 24, 16)), pantsC), 0, -0.02, 0); pelvis.scale.set(1.12 * B, 0.72, 0.86 * B); hips.add(pelvis);
  const mkLeg = (s: number) => {
    const hip = at(grp(), s * 0.17 * B, -0.06, 0); hips.add(hip);
    const th = at(part(G(new THREE.CapsuleGeometry(0.165 * B, 0.36, 6, 14)), pantsC), 0, -0.26, 0); hip.add(th);
    const kn = at(grp(), 0, -0.5, 0); hip.add(kn);
    const bareShin = style === "dress";
    kn.add(at(part(G(new THREE.CapsuleGeometry(0.14 * B, 0.34, 6, 14)), bareShin ? skin : pantsC), 0, -0.25, 0));
    const ank = at(grp(), 0, -0.52, 0); kn.add(ank);
    const shoe = part(G(new THREE.SphereGeometry(0.19, 18, 14)), m.shoe); shoe.scale.set(0.95 * B, 0.62, 1.55); at(shoe, 0, 0.0, 0.09); ank.add(shoe);
    return { hip, kn };
  };
  const lg = [mkLeg(-1), mkLeg(1)];

  // spine + torso
  const spine = at(grp(), 0, 0.1, 0); hips.add(spine);
  const torsoGeo = style === "traditional" ? G(new THREE.CapsuleGeometry(0.33, 0.52, 8, 18)) : G(new THREE.CapsuleGeometry(0.33, 0.5, 8, 18));
  const torso = at(part(torsoGeo, outfit), 0, 0.36, 0); torso.scale.set(1.04 * B, 1, 0.82 * B); spine.add(torso);
  const neck = at(grp(), 0, 0.82, 0); spine.add(neck);
  neck.add(at(part(G(new THREE.CylinderGeometry(0.1, 0.115, 0.2, 14)), skin, 0.02), 0, 0.04, 0));

  // outfit details
  if (style === "traditional") {
    const skirt = part(G(new THREE.CylinderGeometry(0.34 * B, 0.5 * B, 0.78, 22, 1, true)), outfit, 0.02); skirt.position.set(0, -0.12, 0); (skirt.material as THREE.Material).side = THREE.DoubleSide; skirt.scale.z = 0.86; spine.add(skirt);
    const collar = at(part(G(new THREE.TorusGeometry(0.14, 0.03, 8, 20)), accent, 0.01), 0, 0.72, 0.1); collar.rotation.x = Math.PI / 2.4; spine.add(collar);
    for (let i = 0; i < 4; i++) spine.add(at(part(G(new THREE.SphereGeometry(0.035, 10, 8)), accent, 0.01), 0, 0.58 - i * 0.14, 0.3 * B));
  } else if (style === "dress") {
    const sk = part(G(new THREE.CylinderGeometry(0.32 * B, 0.78 * B, 0.78, 26, 1, true)), outfit, 0.02); sk.position.set(0, -0.1, 0); (sk.material as THREE.Material).side = THREE.DoubleSide; sk.scale.z = 0.9; spine.add(sk);
    const belt = at(part(G(new THREE.TorusGeometry(0.31 * B, 0.035, 8, 26)), accent, 0.01), 0, 0.2, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.86, 1); spine.add(belt);
  } else if (style === "uniform") {
    const tie = at(part(G(new THREE.ConeGeometry(0.06, 0.34, 4)), accent, 0.01), 0, 0.5, 0.29 * B); tie.rotation.x = Math.PI; spine.add(tie);
    spine.add(at(part(G(new THREE.BoxGeometry(0.13, 0.1, 0.03)), accent, 0.01), -0.17 * B, 0.52, 0.28 * B));
    const belt = at(part(G(new THREE.TorusGeometry(0.31 * B, 0.03, 8, 26)), "#1a1a22", 0.008), 0, 0.12, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(1.04, 0.84, 1); spine.add(belt);
  } else if (style === "jacket") {
    spine.add(at(part(G(new THREE.BoxGeometry(0.035, 0.7, 0.03)), accent, 0.008), 0, 0.38, 0.28 * B));
    const col = at(part(G(new THREE.TorusGeometry(0.15, 0.04, 8, 20)), shadeHex(outfit, -0.2), 0.01), 0, 0.74, 0); col.rotation.x = Math.PI / 2; spine.add(col);
  } else if (style === "armor") {
    const plate = at(part(G(new THREE.CapsuleGeometry(0.27, 0.26, 6, 14)), accent, 0.02), 0, 0.5, 0.06 * B); plate.scale.set(1.1 * B, 1, 0.9); spine.add(plate);
    const belt = at(part(G(new THREE.TorusGeometry(0.32 * B, 0.05, 8, 26)), "#3a2f1c", 0.01), 0, 0.12, 0); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.84, 1); spine.add(belt);
  } else if (style === "tee") {
    const col = at(part(G(new THREE.TorusGeometry(0.13, 0.025, 8, 20)), shadeHex(outfit, -0.18), 0.008), 0, 0.76, 0.02); col.rotation.x = Math.PI / 2; spine.add(col);
  }

  // arms
  const longSleeve = style !== "tee" && style !== "dress";
  const mkArm = (s: number) => {
    const sh = at(grp(), s * 0.4 * B, 0.66, 0); spine.add(sh);
    sh.add(at(part(G(new THREE.SphereGeometry(0.13 * B, 14, 12)), style === "armor" ? accent : outfit, 0.02), 0, 0, 0));
    sh.add(at(part(G(new THREE.CapsuleGeometry(0.1 * B, 0.3, 6, 12)), longSleeve ? outfit : style === "tee" ? skin : skin), 0, -0.22, 0));
    if (style === "tee" || style === "dress") sh.add(at(part(G(new THREE.CylinderGeometry(0.115 * B, 0.125 * B, style === "dress" ? 0.12 : 0.22, 14)), outfit, 0.014), 0, -0.12, 0));
    const el = at(grp(), 0, -0.44, 0); sh.add(el);
    el.add(at(part(G(new THREE.CapsuleGeometry(0.085 * B, 0.26, 6, 12)), longSleeve ? outfit : skin), 0, -0.19, 0));
    const wr = at(grp(), 0, -0.4, 0); el.add(wr);
    wr.add(at(part(G(new THREE.SphereGeometry(0.115, 14, 12)), skin, 0.018), 0, -0.07, 0));
    if (style === "armor") el.add(at(part(G(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 12)), accent, 0.012), 0, -0.3, 0));
    return { sh, el };
  };
  const arms = [mkArm(-1), mkArm(1)];
  if (style === "armor") for (const s of [-1, 1]) { const pd = at(part(G(new THREE.SphereGeometry(0.2, 14, 10)), accent, 0.02), s * 0.42 * B, 0.74, 0); pd.scale.set(1, 0.7, 1); spine.add(pd); }

  // head
  const head = at(grp(), 0, 0.2, 0); neck.add(head); head.scale.setScalar(m.head);
  const headC = grp(); headC.position.y = 0.46; head.add(headC);
  const skull = part(G(new THREE.SphereGeometry(0.56, 40, 30)), skin, 0.03); skull.scale.set(1, 1.03, 0.98); headC.add(skull);
  for (const s of [-1, 1]) { const ear = part(G(new THREE.SphereGeometry(0.1, 12, 10)), skin, 0.014); ear.scale.set(0.5, 1, 0.8); at(ear, s * 0.55, -0.03, 0); headC.add(ear); }
  headC.add(at(part(G(new THREE.SphereGeometry(0.055, 12, 10)), shadeHex(skin, -0.05), 0.01), 0, -0.08, 0.56));

  // face decal
  const mask = L.accessory === "mask";
  const face = makeFace(skin, hairC, m.eye, mask);
  const fpatch = G(new THREE.SphereGeometry(0.566, 48, 36, Math.PI / 2 - 0.75, 1.5, Math.PI / 2 - 0.62, 1.35));
  const fm = new THREE.Mesh(fpatch, new THREE.MeshBasicMaterial({ map: face.tex, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  fm.scale.set(1, 1.03, 0.98); fm.renderOrder = 2; headC.add(fm);

  // hair
  let hairBack: THREE.Object3D | undefined;
  const hairMat = toon(hairC);
  const hmesh = (geo: THREE.BufferGeometry, ol = 0.02) => { const h = new THREE.Mesh(geo, hairMat); const o = new THREE.Mesh(geo, outlineMat); geo.computeBoundingBox(); const sz = new THREE.Vector3(); geo.boundingBox!.getSize(sz); o.scale.set(1 + (2 * ol) / Math.max(0.05, sz.x), 1 + (2 * ol) / Math.max(0.05, sz.y), 1 + (2 * ol) / Math.max(0.05, sz.z)); h.add(o); return h; };
  const hs = L.hairStyle;
  if (hs === "cap") {
    const dome = part(G(new THREE.SphereGeometry(0.6, 32, 20, 0, Math.PI * 2, 0, 1.38)), accent, 0.025); dome.position.set(0, 0.03, -0.02); dome.rotation.x = -0.12; headC.add(dome);
    const brim = part(G(new THREE.CylinderGeometry(0.5, 0.5, 0.045, 28, 1, false, -Math.PI * 0.5, Math.PI)), accent, 0.02); brim.position.set(0, 0.16, 0.5); brim.rotation.x = 0.1; brim.scale.set(1, 1, 0.8); headC.add(brim);
    const back = hmesh(G(new THREE.SphereGeometry(0.5, 20, 14, 0, Math.PI * 2, 1.2, 1.2))); back.position.set(0, 0.04, -0.05); back.scale.set(1.04, 1, 1); headC.add(back);
  } else {
    const capG = G(new THREE.SphereGeometry(0.585, 40, 28, 0, Math.PI * 2, 0, hs === "long" ? 1.55 : 1.3));
    const capM = hmesh(capG); capM.position.set(0, 0.03, -0.035); capM.rotation.x = -0.34; headC.add(capM);
    for (let i = -3; i <= 3; i++) { const fr = hmesh(G(new THREE.SphereGeometry(0.15, 12, 10)), 0.014); fr.scale.set(0.95, 1.2, 0.55); fr.position.set(i * 0.165, 0.25 - Math.abs(i) * 0.018, 0.5 - Math.abs(i) * 0.075); fr.rotation.z = -i * 0.08; headC.add(fr); }
    if (hs === "messy") for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, cone = hmesh(G(new THREE.ConeGeometry(0.13, 0.34, 8)), 0.014); cone.position.set(Math.sin(a) * 0.34, 0.5 + Math.cos(a * 2) * 0.04, Math.cos(a) * 0.3 - 0.04); cone.rotation.set(Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9); headC.add(cone); }
    if (hs === "bun") { const bun = hmesh(G(new THREE.SphereGeometry(0.2, 18, 14))); bun.position.set(0, 0.7, -0.12); headC.add(bun); }
    if (hs === "long") {
      const back = hmesh(G(new THREE.CapsuleGeometry(0.46, 0.85, 8, 18)), 0.025); back.position.set(0, -0.55, -0.2); back.scale.set(1.1, 1, 0.55); headC.add(back); hairBack = back;
      for (const s of [-1, 1]) { const lock = hmesh(G(new THREE.CapsuleGeometry(0.1, 0.62, 6, 12)), 0.016); lock.position.set(s * 0.5, -0.32, 0.22); lock.rotation.z = s * 0.06; headC.add(lock); }
    }
    if (hs === "short" || hs === "messy") { const nape = hmesh(G(new THREE.SphereGeometry(0.5, 20, 14, 0, Math.PI * 2, 1.3, 0.9))); nape.position.set(0, 0.02, -0.08); headC.add(nape); }
  }

  // accessories
  const acc = L.accessory ?? "none";
  if (L.glasses) {
    for (const s of [-1, 1]) { const r = at(part(G(new THREE.TorusGeometry(0.16, 0.022, 8, 24)), "#1b1730", 0.005), s * 0.2, 0.025, 0.575); headC.add(r); }
    headC.add(at(part(G(new THREE.BoxGeometry(0.1, 0.022, 0.022)), "#1b1730", 0.004), 0, 0.045, 0.58));
    for (const s of [-1, 1]) { const arm = at(part(G(new THREE.BoxGeometry(0.02, 0.02, 0.5)), "#1b1730", 0.004), s * 0.37, 0.04, 0.33); arm.rotation.y = -s * 0.12; headC.add(arm); }
  }
  if (acc === "headband") { const hb = at(part(G(new THREE.TorusGeometry(0.55, 0.045, 10, 36)), accent, 0.012), 0, 0.2, -0.02); hb.rotation.x = Math.PI / 2 - 0.22; headC.add(hb); }
  if (acc === "earrings") for (const s of [-1, 1]) headC.add(at(part(G(new THREE.SphereGeometry(0.055, 12, 10)), "#ffd23f", 0.008), s * 0.56, -0.17, 0.02));
  if (acc === "scarf") { const sc = at(part(G(new THREE.TorusGeometry(0.19, 0.075, 12, 26)), accent, 0.014), 0, 0.02, 0); sc.rotation.x = Math.PI / 2; neck.add(sc); const tail = at(part(G(new THREE.CapsuleGeometry(0.06, 0.34, 6, 10)), accent, 0.012), 0.12, -0.2, 0.2); tail.rotation.z = 0.1; neck.add(tail); }
  if (acc === "crown") { const ring = at(part(G(new THREE.CylinderGeometry(0.4, 0.44, 0.14, 24, 1, true)), "#ffcf3a", 0.014), 0, 0.56, 0); (ring.material as THREE.Material).side = THREE.DoubleSide; headC.add(ring); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const sp = at(part(G(new THREE.ConeGeometry(0.07, 0.2, 6)), "#ffcf3a", 0.01), Math.sin(a) * 0.42, 0.7, Math.cos(a) * 0.42); headC.add(sp); } }
  if (acc === "mask") { const mk = part(G(new THREE.SphereGeometry(0.575, 32, 20, Math.PI / 2 - 0.85, 1.7, 1.66, 0.8)), "#e8f7ff", 0.012); mk.scale.set(1, 1.03, 0.98); mk.renderOrder = 3; headC.add(mk); }

  // chair (visible only when sitting)
  const chair = grp("chair"); chair.visible = false;
  const wood = "#6b4429";
  chair.add(at(part(G(new THREE.BoxGeometry(1.0, 0.1, 0.9)), wood, 0.012), 0, 0.5, 0.05));
  chair.add(at(part(G(new THREE.BoxGeometry(1.0, 0.8, 0.1)), wood, 0.012), 0, 0.95, -0.38));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) chair.add(at(part(G(new THREE.BoxGeometry(0.09, 0.5, 0.09)), "#3d281f", 0.01), sx * 0.42, 0.25, sz * 0.36 + 0.05));
  root.add(chair);

  const j: Joints = { hips, spine, neck, head, shL: arms[0].sh, shR: arms[1].sh, elL: arms[0].el, elR: arms[1].el, hipL: lg[0].hip, hipR: lg[1].hip, knL: lg[0].kn, knR: lg[1].kn, hairBack, chair };
  root.scale.setScalar(m.height);
  const dispose = () => { geos.forEach((g) => g.dispose()); face.tex.dispose(); root.traverse((o) => { const mt = (o as THREE.Mesh).material as THREE.Material | undefined; if (mt && mt !== outlineMat) mt.dispose(); }); };
  return { root, j, face, sig: sigOf(c), dispose };
}

const rigs = new Map<string, Rig>();
export function getRig(c: Character): Rig {
  const own = imported.get(c.id); // an uploaded model replaces the built-in toon rig
  if (own) return { root: own.root, ext: own.update, sig: "own", dispose: () => {} } as unknown as Rig;
  const old = rigs.get(c.id);
  if (old && old.sig === sigOf(c)) return old;
  old?.dispose();
  const rig = buildRig(c); rigs.set(c.id, rig);
  if (rigs.size > 16) { const k = rigs.keys().next().value as string; rigs.get(k)?.dispose(); rigs.delete(k); }
  return rig;
}

/* ---------------- animation ---------------- */
export function animate(rig: Rig, st: PoseState) {
  if (rig.ext) { rig.ext(st); return; }
  const { t, mood, talking } = st, J = rig.j, mo = clamp(st.mouth);
  const breath = Math.sin(t * 2.2);
  let hipY = 0, spX = 0, spZ = 0, hipRotY = 0, headX = 0, headY = Math.sin(t * 0.7) * 0.06, headZ = 0;
  const A = { R: { x: 0, o: 0.2, ex: -0.12, ez: 0 }, L: { x: 0, o: 0.2, ex: -0.12, ez: 0 } };
  const Lg = { R: { x: 0, k: 0 }, L: { x: 0, k: 0 } };
  let sitting = false, wsp = 5;
  spX = breath * 0.012;
  switch (st.pose) {
    case "explaining": { const g = Math.sin(t * 2.4); A.R = { x: -0.85 + g * 0.25, o: 0.38, ex: -0.9 + Math.sin(t * 2.4 + 1) * 0.3, ez: 0 }; A.L = { x: -0.25, o: 0.28, ex: -0.5, ez: 0 }; headY += Math.sin(t * 1.3) * 0.1; spZ = Math.sin(t * 1.2) * 0.02; break; }
    case "shocked": A.R = { x: -1.15, o: 0.5, ex: -1.5, ez: 0 }; A.L = { x: -1.15, o: 0.5, ex: -1.5, ez: 0 }; headX = -0.16; spX = -0.1; hipY = Math.abs(Math.sin(t * 16)) * 0.012; Lg.R.x = Lg.L.x = 0.06; break;
    case "thinking": A.R = { x: -1.0, o: -0.28, ex: -2.25, ez: 0 }; A.L = { x: -0.6, o: -0.45, ex: -1.5, ez: 0 }; headZ = 0.12; headX = 0.08; headY = 0.12; break;
    case "hands-hips": A.R = { x: 0.1, o: 0.8, ex: -0.2, ez: -1.55 }; A.L = { x: 0.1, o: 0.8, ex: -0.2, ez: 1.55 }; spX = -0.04; headX = -0.05; break;
    case "expressive": { const a = Math.sin(t * 3.1), b = Math.sin(t * 2.3 + 1.4); A.R = { x: -0.9 + a * 0.4, o: 0.5 + b * 0.3, ex: -1 + a * 0.4, ez: 0 }; A.L = { x: -0.8 + b * 0.4, o: 0.5 + a * 0.3, ex: -1 + b * 0.4, ez: 0 }; hipRotY = Math.sin(t * 1.6) * 0.1; break; }
    case "waving": A.R = { x: 0, o: 2.55, ex: -0.5, ez: Math.sin(t * 7) * 0.55 }; spZ = -0.03; headZ = 0.06; break;
    case "walking": case "running": {
      const run = st.pose === "running"; wsp = run ? 9.5 : 5; const sw = Math.sin(t * wsp), amp = run ? 0.95 : 0.55;
      Lg.R.x = sw * amp; Lg.L.x = -sw * amp; Lg.R.k = Math.max(0, Math.cos(t * wsp)) * (run ? 1.4 : 0.8); Lg.L.k = Math.max(0, -Math.cos(t * wsp)) * (run ? 1.4 : 0.8);
      A.R = { x: -sw * (run ? 0.9 : 0.5), o: 0.18, ex: run ? -1.55 : -0.3, ez: 0 }; A.L = { x: sw * (run ? 0.9 : 0.5), o: 0.18, ex: run ? -1.55 : -0.3, ez: 0 };
      hipY = Math.abs(sw) * (run ? 0.12 : 0.045); spX = run ? 0.24 : 0.05; hipRotY = sw * (run ? 0.2 : 0.12); break;
    }
    case "jumping": { const j = Math.abs(Math.sin(t * 3.2)); hipY = j * 0.6; A.R = { x: -0.3, o: 2.3, ex: -0.4, ez: 0 }; A.L = { x: -0.3, o: 2.3, ex: -0.4, ez: 0 }; Lg.R = { x: -0.5 * j, k: 0.7 * j }; Lg.L = { x: -0.35 * j, k: 0.5 * j }; headX = -0.1; break; }
    case "dancing": {
      const s = Math.sin(t * 4); hipRotY = s * 0.32; hipY = Math.abs(s) * 0.06;
      A.R = { x: -0.5, o: 1.8 + s * 0.55, ex: -0.7, ez: 0 }; A.L = { x: -0.5, o: 1.8 - s * 0.55, ex: -0.7, ez: 0 };
      Lg.R = { x: s * 0.3, k: Math.max(0, s) * 0.6 }; Lg.L = { x: -s * 0.3, k: Math.max(0, -s) * 0.6 }; headZ = s * 0.12; break;
    }
    case "sitting": sitting = true; hipY = -0.34; Lg.R = { x: -1.5, k: 1.5 }; Lg.L = { x: -1.5, k: 1.5 }; A.R = { x: -0.55, o: 0.12, ex: -1.15, ez: 0 }; A.L = { x: -0.55, o: 0.12, ex: -1.15, ez: 0 }; spX = -0.02; break;
    default: break;
  }
  // mood layer
  if (mood === "sad") { headX += 0.3; spX += 0.1; A.R.o -= 0.12; A.L.o -= 0.12; headY *= 0.4; }
  else if (mood === "angry") { spX += 0.07; headX -= 0.06; if (st.pose === "idle") { A.R.ex -= 0.8; A.L.ex -= 0.8; A.R.o += 0.12; A.L.o += 0.12; } spZ += Math.sin(t * 22) * 0.004; }
  else if (mood === "surprised") { headX -= 0.12; spX -= 0.05; if (st.pose === "idle") { A.R.x -= 0.3; A.L.x -= 0.3; A.R.o += 0.1; A.L.o += 0.1; } }
  else if (mood === "happy") { hipY += Math.abs(Math.sin(t * 5)) * 0.035; headZ += Math.sin(t * 2.4) * 0.05; }
  if (talking) {
    headX += Math.sin(t * 4.1) * 0.04 * (0.4 + mo); headY += Math.sin(t * 2.3) * 0.07;
    if (st.pose === "idle") { const g = 0.5 + 0.5 * Math.sin(t * 2.7); A.R.x -= 0.5 * g; A.R.ex -= 0.6 * g; A.R.o += 0.15 * g; }
  }
  J.hips.position.y = 0.98 + hipY; J.hips.rotation.set(0, hipRotY, 0);
  J.spine.rotation.set(spX, 0, spZ);
  J.head.rotation.set(headX, headY + st.look * 0.28, headZ);
  const setArm = (sh: THREE.Group, el: THREE.Group, a: typeof A.R, sd: number) => { sh.rotation.set(a.x, 0, sd * a.o); el.rotation.set(a.ex, 0, a.ez); };
  setArm(J.shR, J.elR, A.R, 1); setArm(J.shL, J.elL, A.L, -1);
  J.hipR.rotation.set(Lg.R.x, 0, 0.03); J.hipL.rotation.set(Lg.L.x, 0, -0.03); J.knR.rotation.set(Lg.R.k, 0, 0); J.knL.rotation.set(Lg.L.k, 0, 0);
  if (J.hairBack) J.hairBack.rotation.x = Math.sin(t * 2) * 0.03 + (st.pose === "running" ? 0.25 : 0);
  J.chair.visible = sitting;
  rig.face.draw(st);
}

/* ---------------- drawing into a 2D canvas ---------------- */
export type DrawOpts = { zoom?: number; pitch?: number; shadow?: boolean; focusY?: number };

/** Renders a character and draws it into a 2D canvas. (x, y) is the point on the ground between the feet; `scale` 1 ≈ 880px tall. Returns false if WebGL is unavailable. */
export function drawCharacter3D(ctx: CanvasRenderingContext2D, c: Character, st: PoseState, x: number, y: number, scale: number, opts: DrawOpts = {}): boolean {
  const S = getStage(); if (!S) return false;
  const rig = getRig(c);
  const zoom = opts.zoom ?? 1;
  rig.root.rotation.set(opts.pitch ?? 0, (st.yaw * Math.PI) / 180, 0);
  const fy = opts.focusY ?? 1.6;
  S.camera.position.set(0, fy + 0.02, 9.2 / zoom); S.camera.lookAt(0, fy, 0); S.camera.updateMatrixWorld(true);
  const feetFrac = (1 - new THREE.Vector3(0, 0, 0).project(S.camera).y) / 2;
  S.scene.add(rig.root);
  try { animate(rig, st); S.renderer.render(S.scene, S.camera); } finally { S.scene.remove(rig.root); }
  const w = S.W * scale * 0.98, h = S.H * scale * 0.98;
  if (opts.shadow !== false) { ctx.save(); ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(x, y - 4, 150 * scale * zoom, 28 * scale * zoom, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  ctx.drawImage(S.renderer.domElement, x - w / 2, y - h * feetFrac, w, h);
  return true;
}

/** Head-and-shoulders portrait (for avatars/thumbnails), centred at (cx, cy) in a `size` px square. */
export function drawBust3D(ctx: CanvasRenderingContext2D, c: Character, t: number, mood: Mood, cx: number, cy: number, size: number): boolean {
  const S = getStage(); if (!S) return false;
  const rig = getRig(c);
  rig.root.rotation.set(0, 0.22, 0);
  S.camera.position.set(0, 2.32, 9.2 / 2.0); S.camera.lookAt(0, 2.3, 0);
  S.scene.add(rig.root);
  try { animate(rig, { t, pose: "idle", mood, talking: false, mouth: 0, look: 0, yaw: 12 }); S.renderer.render(S.scene, S.camera); } finally { S.scene.remove(rig.root); }
  ctx.drawImage(S.renderer.domElement, 0, (S.H - S.W) / 2, S.W, S.W, cx - size / 2, cy - size / 2, size, size);
  return true;
}
