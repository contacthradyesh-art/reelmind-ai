// Caption engine: 13 reel-style caption looks, drawn straight onto the 1080x1920 canvas (preview + export).
type Ctx = CanvasRenderingContext2D;
import { DIMS } from "./canvas";

export type CaptionStyle = "karaoke" | "bold" | "minimal" | "hormozi" | "pop" | "box" | "typewriter" | "neon" | "gradient" | "comic" | "bar" | "reveal" | "cinematic";
export type CaptionPos = "panel" | "lower" | "middle" | "top";
export type CaptionSize = "s" | "m" | "l";
export type CaptionConfig = {
  style: CaptionStyle; pos: CaptionPos; size: CaptionSize; color: string; upper: boolean;
  font: string; textColor: string; strokeColor: string; strokeScale: number; shadow: boolean; bgColor: string; tracking: number;
  offX: number; offY: number;
};

export const DEFAULT_CAPTION: CaptionConfig = {
  style: "hormozi", pos: "panel", size: "l", color: "#ffd60a", upper: false,
  font: "poppins", textColor: "auto", strokeColor: "auto", strokeScale: 1, shadow: false, bgColor: "none", tracking: 0, offX: 0, offY: 0,
};

// Fonts: all are loaded via the Google Fonts @import in globals.css. The Hindi ones render Devanagari properly.
export const CAPTION_FONTS: { id: string; label: string; css: string; weight: number; hindi?: boolean }[] = [
  { id: "poppins", label: "Poppins", css: "Poppins", weight: 800 },
  { id: "anton", label: "Anton", css: "Anton", weight: 400 },
  { id: "bebas", label: "Bebas Neue", css: '"Bebas Neue"', weight: 400 },
  { id: "bangers", label: "Bangers", css: "Bangers", weight: 400 },
  { id: "pacifico", label: "Pacifico", css: "Pacifico", weight: 400 },
  { id: "caveat", label: "Caveat", css: "Caveat", weight: 700 },
  { id: "dancing", label: "Dancing Script", css: '"Dancing Script"', weight: 700 },
  { id: "baloo", label: "Baloo 2", css: '"Baloo 2"', weight: 800, hindi: true },
  { id: "hind", label: "Hind", css: "Hind", weight: 700, hindi: true },
  { id: "kalam", label: "Kalam", css: "Kalam", weight: 700, hindi: true },
  { id: "rozha", label: "Rozha One", css: '"Rozha One"', weight: 400, hindi: true },
  { id: "yatra", label: "Yatra One", css: '"Yatra One"', weight: 400, hindi: true },
];
export const fontStack = (id: string) => { const f = fontById(id); return `${f.weight} ${f.css}, "Noto Sans Devanagari", sans-serif`; };
const fontById = (id: string) => CAPTION_FONTS.find((f) => f.id === id) ?? CAPTION_FONTS[0];

/** Makes sure a caption font is downloaded before it is drawn on the canvas (canvas never waits for fonts by itself). */
export async function ensureCaptionFont(id: string): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const f = fontById(id);
  try { await document.fonts.load(`${f.weight} 48px ${f.css}`, "Aa कखग"); } catch { /* fall back to default font */ }
}

// Ready-made looks (style + font + colours + position), like templates in Canva.
export const CAPTION_LOOKS: { id: string; label: string; cfg: Partial<CaptionConfig> }[] = [
  { id: "viral", label: "Viral Yellow", cfg: { style: "hormozi", font: "anton", color: "#ffd23f", pos: "lower", upper: true } },
  { id: "hindi-karaoke", label: "Hindi Karaoke", cfg: { style: "karaoke", font: "baloo", color: "#ffd23f", pos: "panel" } },
  { id: "itihas", label: "Itihas Scroll", cfg: { style: "cinematic", font: "rozha", color: "#ffb347", pos: "lower", size: "l" } },
  { id: "exam", label: "Exam Tip", cfg: { style: "box", font: "hind", color: "#39ff88", pos: "lower" } },
  { id: "neon-night", label: "Neon Night", cfg: { style: "neon", font: "bebas", color: "#2ee6ff", pos: "middle", size: "l", upper: true } },
  { id: "movie", label: "Movie Subtitle", cfg: { style: "bar", font: "poppins", color: "#ffd23f", pos: "lower" } },
  { id: "comic", label: "Comic Fun", cfg: { style: "comic", font: "bangers", color: "#ffd23f", pos: "middle", size: "l" } },
  { id: "gold", label: "Golden", cfg: { style: "gradient", font: "anton", color: "#ffb800", pos: "lower", upper: true } },
  { id: "story-pop", label: "Story Pop", cfg: { style: "pop", font: "anton", color: "#ff4fa3", pos: "middle", size: "l" } },
  { id: "handwritten", label: "Handwritten", cfg: { style: "typewriter", font: "kalam", pos: "lower", shadow: true } },
  { id: "reveal", label: "Hindi Reveal", cfg: { style: "reveal", font: "baloo", color: "#39ff88", pos: "lower" } },
  { id: "clean", label: "Clean", cfg: { style: "minimal", font: "poppins", pos: "panel" } },
];

export const CAPTION_STYLES: { id: CaptionStyle; label: string; hint: string }[] = [
  { id: "karaoke", label: "Karaoke", hint: "Bolte hue word yellow hota hai" },
  { id: "hormozi", label: "Viral Pop", hint: "3 word ek saath, bada aur bounce" },
  { id: "pop", label: "Ek Word", hint: "Ek-ek word bada, screen bharta hua" },
  { id: "box", label: "Highlight Box", hint: "Active word pe rang-birangi patti" },
  { id: "reveal", label: "Word Reveal", hint: "Words ek ek karke aate jaate hain" },
  { id: "typewriter", label: "Typewriter", hint: "Akshar akshar likhta hai" },
  { id: "neon", label: "Neon Glow", hint: "Chamakta hua neon text" },
  { id: "gradient", label: "Glossy", hint: "Sunehri chamak wala gradient" },
  { id: "comic", label: "Comic", hint: "Tedhe mazedaar words, shadow ke saath" },
  { id: "bar", label: "Subtitle Bar", hint: "Movie jaisa kaali patti par text" },
  { id: "cinematic", label: "Cinematic", hint: "Elegant italic, fade-in" },
  { id: "bold", label: "Bold", hint: "Mota safed text, moti outline" },
  { id: "minimal", label: "Minimal", hint: "Chhota, saaf aur halka" },
];

export const CAPTION_COLORS: { id: string; label: string }[] = [
  { id: "auto", label: "Speaker" }, { id: "#ffd23f", label: "Yellow" }, { id: "#39ff88", label: "Green" },
  { id: "#ff4fa3", label: "Pink" }, { id: "#2ee6ff", label: "Cyan" }, { id: "#ff8a1f", label: "Orange" }, { id: "#ffffff", label: "White" },
];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOutBack = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const seeded = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (hex: string): [number, number, number] | null => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim()); if (!m) return null;
  const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1]; const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lum = (hex: string) => { const c = rgb(hex); return c ? (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255 : 0.5; };
const tint = (hex: string, k: number) => { const c = rgb(hex); return c ? `rgb(${c.map((v) => Math.round(v + (255 - v) * k)).join(",")})` : "#ffffff"; };
const shade = (hex: string, k: number) => { const c = rgb(hex); return c ? `rgb(${c.map((v) => Math.round(v * k)).join(",")})` : "#888888"; };

const BASE: Record<CaptionStyle, number> = { karaoke: 68, bold: 76, minimal: 52, hormozi: 100, pop: 150, box: 64, typewriter: 62, neon: 66, gradient: 74, comic: 72, bar: 56, reveal: 80, cinematic: 54 };
const ACCENT_LINE = new Set<CaptionStyle>(["karaoke", "bold", "minimal", "bar", "typewriter", "box", "reveal", "gradient", "cinematic"]);

function region(pos: CaptionPos, panelTop: number) {
  if (pos === "lower") return { cy: DIMS.h * 0.766, maxH: Math.min(300, DIMS.h * 0.3), maxW: DIMS.w - 140 };
  if (pos === "middle") return { cy: DIMS.h * 0.484, maxH: Math.min(420, DIMS.h * 0.4), maxW: DIMS.w - 140 };
  if (pos === "top") return { cy: DIMS.h * 0.177, maxH: Math.min(360, DIMS.h * 0.3), maxW: DIMS.w - 140 };
  return { cy: panelTop + (DIMS.h - panelTop) / 2 + 8, maxH: DIMS.h - panelTop - 70, maxW: DIMS.w - 150 };
}

type Tok = { w: string; i: number; width: number };
function layout(ctx: Ctx, toks: { w: string; i: number }[], base: number, maxW: number, maxH: number, font: (s: number) => string, lhK: number) {
  let size = Math.round(base);
  for (;;) {
    ctx.font = font(size);
    const space = ctx.measureText(" ").width + size * 0.14;
    const lines: Tok[][] = [[]]; let lw = 0;
    for (const t of toks) {
      const width = ctx.measureText(t.w).width;
      if (lw + width > maxW && lines[lines.length - 1].length) { lines.push([]); lw = 0; }
      lines[lines.length - 1].push({ ...t, width }); lw += width + space;
    }
    const lh = size * lhK, block = lines.length * lh;
    if (block <= maxH || size <= 30) return { size, space, lines, lh, block };
    size -= 3;
  }
}

export type CaptionEdit = { show?: boolean; snapX?: boolean; snapY?: boolean };
/** Size of the caption box last drawn in editor mode; used to keep dragging inside the video. */
export const captionBox = { x: 0, y: 0, w: 0, h: 0, cy: 960 };

export function drawCaption(ctx: Ctx, rawText: string, progress: number, speakerAccent: string, panelTop: number, config: Partial<CaptionConfig>, edit?: CaptionEdit | null) {
  const cfg: CaptionConfig = { ...DEFAULT_CAPTION, ...config };
  const style = cfg.style;
  const text = cfg.upper || style === "hormozi" || style === "pop" ? rawText.toUpperCase() : rawText;
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return;
  const hi = cfg.color === "auto" ? speakerAccent : cfg.color;
  const tc = cfg.textColor === "auto" ? "#ffffff" : cfg.textColor;
  const ss = cfg.strokeScale;
  const sCol = (def: string) => (cfg.strokeColor === "auto" ? def : cfg.strokeColor);

  // word timing: longer words and punctuation take longer
  const weights = words.map((w) => Math.max(2, w.length) + (/[,;:]$/.test(w) ? 2 : 0) + (/[.!?।]$/.test(w) ? 4 : 0));
  const sum = weights.reduce((a, b) => a + b, 0); const cum = [0];
  weights.forEach((w) => cum.push(cum[cum.length - 1] + w / sum));
  const q = clamp(progress * 1.05, 0, 0.9999);
  let active = 0; while (active < words.length - 1 && q >= cum[active + 1]) active++;
  const f = clamp((q - cum[active]) / Math.max(1e-6, cum[active + 1] - cum[active]));

  const mult = cfg.size === "s" ? 0.82 : cfg.size === "l" ? 1.22 : 1;
  const R = region(cfg.pos, panelTop);
  const ox = cfg.offX || 0, oy = cfg.offY || 0;
  const cyy = R.cy + oy;
  let base = BASE[style] * mult;
  if (words.length > 16 && !["pop", "hormozi"].includes(style)) base *= 0.88;

  let toks = words.map((w, i) => ({ w, i }));
  if (style === "pop") toks = [toks[active]];
  else if (style === "hormozi") {
    let start = 0, end = 0;
    for (; end < words.length; end++) {
      if (end - start + 1 === 3 || /[,;:.!?।]$/.test(words[end]) || end === words.length - 1) {
        if (active <= end) break;
        start = end + 1;
      }
    }
    toks = toks.slice(start, end + 1);
  }

  const fnt = fontById(cfg.font);
  const weight = style === "cinematic" ? `italic ${fnt.weight}` : `${fnt.weight}`;
  const font = (sz: number) => `${weight} ${sz}px ${fnt.css}, "Noto Sans Devanagari", sans-serif`;
  const lhK = style === "pop" ? 1.1 : style === "bar" ? 1.38 : 1.3;

  ctx.save();
  ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.lineJoin = "round"; ctx.miterLimit = 2;
  const track = cfg.tracking + (style === "cinematic" ? 3 : 0);
  if ("letterSpacing" in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${track}px`;
  const L = layout(ctx, toks, base, R.maxW, R.maxH, font, lhK);
  ctx.font = font(L.size);
  let y = cyy - L.block / 2 + L.lh / 2;
  const sz = L.size;
  const widest = Math.max(...L.lines.map((ln) => ln.reduce((a, b) => a + b.width, 0) + L.space * (ln.length - 1)));
  const box = { x: (DIMS.w - widest) / 2 + ox, y: cyy - L.block / 2, w: widest, h: L.block };

  const stroke = (t: string, x: number, yy: number, lw: number, col = "#0c0912") => { const w = lw * ss; if (w < 0.5) return; ctx.lineWidth = w; ctx.strokeStyle = sCol(col); ctx.strokeText(t, x, yy); };
  const scaled = (cx: number, cy: number, s: number, fn: () => void) => { ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy); fn(); ctx.restore(); };
  const fillA = (t: string, x: number, yy: number, col: string, alpha = 1) => { ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.fillText(t, x, yy); ctx.globalAlpha = 1; };

  if (cfg.shadow) { ctx.shadowColor = "rgba(0,0,0,.7)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; }

  // background pill behind the whole caption (always for "bar", optional for the rest)
  const c3 = cfg.bgColor !== "none" ? rgb(cfg.bgColor) : null;
  const bgFill = style === "bar" ? (c3 ? `rgba(${c3.join(",")},.82)` : "rgba(0,0,0,.66)") : c3 ? `rgba(${c3.join(",")},.82)` : null;
  if (bgFill) {
    const sh = { c: ctx.shadowColor, b: ctx.shadowBlur, y: ctx.shadowOffsetY }; ctx.shadowColor = "transparent";
    ctx.fillStyle = bgFill; ctx.beginPath(); ctx.roundRect(box.x - 34, box.y - 16, box.w + 68, box.h + 32, 26); ctx.fill();
    ctx.shadowColor = sh.c; ctx.shadowBlur = sh.b; ctx.shadowOffsetY = sh.y;
  }
  if (style === "cinematic") {
    ctx.globalAlpha = clamp(q * 10); ctx.fillStyle = hi;
    ctx.fillRect(DIMS.w / 2 + ox - 70, cyy - L.block / 2 - 26, 140, 4); ctx.fillRect(DIMS.w / 2 + ox - 70, cyy + L.block / 2 + 22, 140, 4);
    ctx.globalAlpha = 1;
  }

  const totalChars = words.reduce((a, w) => a + w.length + 1, 0);
  const visible = Math.floor(totalChars * clamp(q * 1.12)); let used = 0;

  for (const line of L.lines) {
    const total = line.reduce((a, b) => a + b.width, 0) + L.space * (line.length - 1);
    let x = (DIMS.w - total) / 2 + ox;
    for (const t of line) {
      const isA = t.i === active, past = t.i < active, cx = x + t.width / 2;
      const fade = style === "cinematic" ? clamp(q * 10) : 1;
      ctx.globalAlpha = fade;
      switch (style) {
        case "karaoke":
          stroke(t.w, x, y, 14);
          scaled(cx, y, isA ? 1.08 : 1, () => fillA(t.w, x, y, isA ? hi : tc, isA || past ? 1 : 0.55));
          break;
        case "bold": stroke(t.w, x, y, 18); fillA(t.w, x, y, tc); break;
        case "minimal": stroke(t.w, x, y, 7); fillA(t.w, x, y, tc, 0.92); break;
        case "hormozi":
          scaled(cx, y, isA ? 0.8 + 0.3 * easeOutBack(clamp(f * 4)) : 1, () => { stroke(t.w, x, y, 22, "#000"); fillA(t.w, x, y, isA ? hi : tc); });
          break;
        case "pop":
          scaled(cx, y, 0.55 + 0.45 * easeOutBack(clamp(f * 4)), () => { stroke(t.w, x, y, 24, "#000"); fillA(t.w, x, y, t.i % 2 ? tc : hi); });
          break;
        case "box":
          if (isA) { ctx.fillStyle = hi; ctx.beginPath(); ctx.roundRect(x - 16, y - sz * 0.62, t.width + 32, sz * 1.24, 22); ctx.fill(); fillA(t.w, x, y, lum(hi) > 0.6 ? "#0c0912" : "#ffffff"); }
          else { stroke(t.w, x, y, 10); fillA(t.w, x, y, tc, past ? 1 : 0.7); }
          break;
        case "reveal":
          if (t.i <= active) scaled(cx, y, isA ? 0.7 + 0.35 * easeOutBack(clamp(f * 3.5)) : 1, () => { stroke(t.w, x, y, 16); fillA(t.w, x, y, isA ? hi : tc); });
          break;
        case "typewriter": {
          const shown = clamp(visible - used, 0, t.w.length); used += t.w.length + 1;
          if (shown > 0) { const part = t.w.slice(0, shown); stroke(part, x, y, 12); fillA(part, x, y, tc); }
          break;
        }
        case "neon": {
          scaled(cx, y, isA ? 1.06 : 1, () => {
            ctx.fillStyle = cfg.textColor === "auto" ? tint(hi, isA ? 0.75 : 0.55) : tc;
            ctx.shadowColor = hi; ctx.shadowBlur = 44; ctx.fillText(t.w, x, y); ctx.shadowBlur = 16; ctx.fillText(t.w, x, y); ctx.shadowBlur = 0; ctx.fillText(t.w, x, y);
          });
          break;
        }
        case "gradient": {
          scaled(cx, y, isA ? 1.06 : 1, () => {
            stroke(t.w, x, y, 14);
            const g = ctx.createLinearGradient(0, y - sz * 0.55, 0, y + sz * 0.55); g.addColorStop(0, "#ffffff"); g.addColorStop(0.5, hi); g.addColorStop(1, shade(hi, 0.55));
            ctx.fillStyle = g; ctx.fillText(t.w, x, y);
          });
          break;
        }
        case "comic": {
          const rot = (seeded(t.i + 3) - 0.5) * 0.13;
          ctx.save(); ctx.translate(cx, y); ctx.rotate(rot); const sc = isA ? 1.1 : 1; ctx.scale(sc, sc); ctx.translate(-cx, -y);
          stroke(t.w, x, y, 18, "#000");
          ctx.shadowColor = "rgba(0,0,0,.65)"; ctx.shadowOffsetX = 6; ctx.shadowOffsetY = 9;
          fillA(t.w, x, y, isA ? tc : hi); ctx.restore();
          break;
        }
        case "bar": fillA(t.w, x, y, isA ? hi : tc); break;
        case "cinematic": stroke(t.w, x, y, 6, "rgba(0,0,0,.55)"); fillA(t.w, x, y, isA ? hi : tc, 0.96 * fade); break;
      }
      ctx.globalAlpha = 1;
      x += t.width + L.space;
    }
    y += L.lh;
  }
  ctx.restore();
  if (cfg.pos === "panel" && ACCENT_LINE.has(style)) { ctx.fillStyle = speakerAccent; ctx.fillRect(75, panelTop + 18, DIMS.w - 150, 6); }
  if (edit) {
    captionBox.x = box.x - 40; captionBox.y = box.y - 26; captionBox.w = box.w + 80; captionBox.h = box.h + 52; captionBox.cy = R.cy;
  }
  if (edit?.show) {
    // editor-only overlay: selection frame, handles and snap guides (never drawn in export)
    ctx.save(); ctx.strokeStyle = "#e879f9"; ctx.lineWidth = 4; ctx.setLineDash([18, 12]);
    const px = box.x - 40, py = box.y - 26, pw = box.w + 80, ph = box.h + 52; ctx.strokeRect(px, py, pw, ph); ctx.setLineDash([]);
    ctx.fillStyle = "#ffffff"; for (const [hx, hy] of [[px, py], [px + pw, py], [px, py + ph], [px + pw, py + ph]]) { ctx.beginPath(); ctx.arc(hx, hy, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.strokeStyle = "rgba(232,121,249,.9)"; ctx.lineWidth = 3;
    if (edit.snapX) { ctx.beginPath(); ctx.moveTo(DIMS.w / 2, 0); ctx.lineTo(DIMS.w / 2, DIMS.h); ctx.stroke(); }
    if (edit.snapY) { ctx.beginPath(); ctx.moveTo(0, R.cy); ctx.lineTo(DIMS.w, R.cy); ctx.stroke(); }
    ctx.restore();
  }
}
