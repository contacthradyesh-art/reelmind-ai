import { CAPTION_FONTS } from "./captions";
import type { ElementAnim, SceneElement, ShapeKind } from "./types";

import { DIMS } from "./canvas";
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOutBack = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
type Ctx = CanvasRenderingContext2D;

export const ELEMENT_ANIMS: { id: ElementAnim; label: string }[] = [
  { id: "none", label: "None" }, { id: "pop", label: "Pop in" }, { id: "fade", label: "Fade in" },
  { id: "float", label: "Float" }, { id: "pulse", label: "Pulse" }, { id: "wiggle", label: "Wiggle" },
];
export const SHAPES: { id: ShapeKind; label: string }[] = [
  { id: "rect", label: "Box" }, { id: "pill", label: "Pill" }, { id: "circle", label: "Circle" }, { id: "heart", label: "Heart" }, { id: "star", label: "Star" },
];
export const EMOJI_GROUPS: { label: string; items: string[] }[] = [
  { label: "Reactions", items: ["😂", "😍", "🥹", "😭", "🤯", "😎", "🔥", "💯", "👏", "🙌", "👍", "❤️", "💔", "✨", "⭐", "🎉"] },
  { label: "Study & History", items: ["📚", "✏️", "📝", "🎓", "🏛", "🗿", "📜", "⚔️", "👑", "🛕", "🕉", "🪔", "🧠", "💡", "⏰", "✅"] },
  { label: "Fun", items: ["🚀", "🌈", "🌙", "☀️", "🌸", "🍕", "🎵", "🎬", "📸", "💎", "🦋", "🐯", "🍀", "⚡", "💥", "🎯"] },
];

const rid = () => Math.random().toString(36).slice(2, 9);
export const newText = (text: string, patch: Partial<SceneElement> = {}): SceneElement => ({ id: rid(), kind: "text", text, x: DIMS.w / 2, y: DIMS.h * 0.29, size: 84, rot: 0, color: "#ffffff", font: "poppins", anim: "none", ...patch });
export const newEmoji = (text: string): SceneElement => ({ id: rid(), kind: "emoji", text, x: DIMS.w / 2, y: DIMS.h * 0.36, size: 190, rot: 0, color: "#ffffff", anim: "pop" });
export const newShape = (shape: ShapeKind): SceneElement => ({ id: rid(), kind: "shape", shape, x: DIMS.w / 2, y: DIMS.h * 0.36, size: 320, rot: 0, color: "#a855f7", anim: "none" });
export const elementLabel = (el: SceneElement) => (el.kind === "text" ? (el.text ?? "").split("\n")[0].slice(0, 22) || "Text" : el.kind === "emoji" ? el.text ?? "😀" : SHAPES.find((s) => s.id === el.shape)?.label ?? "Shape");

const shapeRatio = (s?: ShapeKind) => (s === "rect" ? 0.66 : s === "pill" ? 0.38 : 1);
const fontCss = (el: SceneElement) => {
  const f = CAPTION_FONTS.find((x) => x.id === el.font) ?? CAPTION_FONTS[0];
  return `${f.weight} ${el.size}px ${f.css}, "Noto Sans Devanagari", sans-serif`;
};
const EMOJI_FONT = (size: number) => `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;

/** Unrotated size of an element in canvas pixels. */
export function measureElement(ctx: Ctx, el: SceneElement): { w: number; h: number } {
  if (el.kind === "shape") return { w: el.size, h: el.size * shapeRatio(el.shape) };
  if (el.kind === "emoji") return { w: el.size * 1.15, h: el.size * 1.2 };
  ctx.save(); ctx.font = fontCss(el);
  const lines = (el.text ?? "").split("\n"); const w = Math.max(...lines.map((l) => ctx.measureText(l || " ").width));
  ctx.restore();
  const pad = el.bg && el.bg !== "none" ? el.size * 0.45 : 0;
  return { w: w + pad * 2, h: lines.length * el.size * 1.2 + pad };
}

function anim(el: SceneElement, local: number) {
  let scale = 1, dy = 0, alpha = 1, rot = 0;
  switch (el.anim) {
    case "pop": scale = 0.35 + 0.65 * easeOutBack(clamp(local / 0.5)); alpha = clamp(local / 0.15); break;
    case "fade": alpha = clamp(local / 0.7); break;
    case "float": dy = Math.sin(local * 2.2) * 20; break;
    case "pulse": scale = 1 + 0.07 * Math.sin(local * 5); break;
    case "wiggle": rot = Math.sin(local * 9) * 0.07; break;
  }
  return { scale, dy, alpha, rot };
}

function heart(ctx: Ctx, w: number) {
  const s = w / 32; ctx.beginPath();
  for (let i = 0; i <= 120; i++) { const t = (i / 120) * Math.PI * 2; const x = 16 * Math.pow(Math.sin(t), 3), y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); i ? ctx.lineTo(x * s, y * s + w * 0.04) : ctx.moveTo(x * s, y * s + w * 0.04); }
  ctx.closePath();
}
function star(ctx: Ctx, w: number) {
  const R = w / 2, r = R * 0.45; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? r : R; const x = Math.cos(a) * rad, y = Math.sin(a) * rad; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.closePath();
}

export type ElementGuides = { snapX?: boolean; snapY?: boolean } | null;

/** Draws a scene's elements. When `selectedId` is set, also draws the selection frame, resize handles and rotate handle. */
export function drawElements(ctx: Ctx, els: SceneElement[] | undefined, local: number, selectedId?: string | null, guides?: ElementGuides) {
  if (!els?.length && !guides) return;
  for (const el of els ?? []) {
    if (el.hidden) continue;
    const a = anim(el, local); const { w, h } = measureElement(ctx, el);
    ctx.save();
    ctx.translate(el.x, el.y + a.dy); ctx.rotate((el.rot * Math.PI) / 180 + a.rot); ctx.scale(a.scale, a.scale);
    ctx.globalAlpha = clamp((el.opacity ?? 1) * a.alpha);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    if (el.kind === "shape") {
      ctx.fillStyle = el.color;
      if (el.shape === "heart") { heart(ctx, w); ctx.fill(); }
      else if (el.shape === "star") { star(ctx, w); ctx.fill(); }
      else if (el.shape === "circle") { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, el.shape === "pill" ? h / 2 : w * 0.06); ctx.fill(); }
    } else if (el.kind === "emoji") {
      ctx.font = EMOJI_FONT(el.size); ctx.fillText(el.text ?? "😀", 0, el.size * 0.04);
    } else {
      if (el.bg && el.bg !== "none") { ctx.fillStyle = el.bg; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, el.size * 0.3); ctx.fill(); }
      ctx.font = fontCss(el);
      const lines = (el.text ?? "").split("\n"); const lh = el.size * 1.2; const top = -((lines.length - 1) * lh) / 2;
      lines.forEach((ln, i) => {
        if (!el.bg || el.bg === "none") { ctx.lineWidth = el.size * 0.16; ctx.strokeStyle = el.stroke && el.stroke !== "none" ? el.stroke : "rgba(8,6,16,.85)"; ctx.strokeText(ln, 0, top + i * lh); }
        ctx.fillStyle = el.color; ctx.fillText(ln, 0, top + i * lh);
      });
    }
    ctx.restore();
  }
  // editor-only overlay
  const sel = selectedId ? els?.find((e) => e.id === selectedId) : undefined;
  if (sel && !sel.hidden) {
    const { w, h } = measureElement(ctx, sel); const pad = 22, hw = w / 2 + pad, hh = h / 2 + pad;
    ctx.save(); ctx.translate(sel.x, sel.y); ctx.rotate((sel.rot * Math.PI) / 180);
    ctx.strokeStyle = "#e879f9"; ctx.lineWidth = 5; ctx.setLineDash([22, 14]); ctx.strokeRect(-hw, -hh, hw * 2, hh * 2); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(0, -hh - 60); ctx.stroke();
    ctx.fillStyle = "#fff";
    for (const [cx, cy] of [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]) { ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = "#e879f9"; ctx.beginPath(); ctx.arc(0, -hh - 60, 18, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
  }
  if (guides && (guides.snapX || guides.snapY)) {
    ctx.save(); ctx.strokeStyle = "rgba(232,121,249,.95)"; ctx.lineWidth = 3;
    if (guides.snapX) { ctx.beginPath(); ctx.moveTo(DIMS.w / 2, 0); ctx.lineTo(DIMS.w / 2, DIMS.h); ctx.stroke(); }
    if (guides.snapY) { ctx.beginPath(); ctx.moveTo(0, DIMS.h / 2); ctx.lineTo(DIMS.w, DIMS.h / 2); ctx.stroke(); }
    ctx.restore();
  }
}

// ---- hit testing (canvas coordinates) ----
const toLocal = (el: SceneElement, px: number, py: number) => {
  const a = (-el.rot * Math.PI) / 180, dx = px - el.x, dy = py - el.y;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
};

/** Which handle of the selected element is under the pointer ("scale" corner or "rotate" knob). */
export function hitHandle(ctx: Ctx, el: SceneElement, px: number, py: number, r = 56): "scale" | "rotate" | null {
  const { w, h } = measureElement(ctx, el); const hw = w / 2 + 22, hh = h / 2 + 22, p = toLocal(el, px, py);
  if (Math.hypot(p.x, p.y + hh + 60) < r) return "rotate";
  for (const [cx, cy] of [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]) if (Math.hypot(p.x - cx, p.y - cy) < r) return "scale";
  return null;
}

/** Top-most element under the pointer. */
export function hitElement(ctx: Ctx, els: SceneElement[], px: number, py: number): string | null {
  for (let i = els.length - 1; i >= 0; i--) {
    const el = els[i]; if (el.hidden) continue;
    const { w, h } = measureElement(ctx, el); const p = toLocal(el, px, py); const slack = 26;
    if (Math.abs(p.x) <= w / 2 + slack && Math.abs(p.y) <= h / 2 + slack) return el.id;
  }
  return null;
}
