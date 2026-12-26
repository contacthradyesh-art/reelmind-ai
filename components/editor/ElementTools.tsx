"use client";
/* Canva-style basics: shapes, pictures as movable layers, and quick actions for the selected item. */
export type Shape = "rect" | "pill" | "circle" | "triangle" | "star" | "line";
export type ElementPatch = { shape?: Shape; src?: string; w?: number; h?: number; color?: string; filter?: string; effect?: string; gradient?: string; badge?: string };
const SHAPES: { id: Shape; label: string; icon: string; w: number; h: number }[] = [
  { id: "rect", label: "Box", icon: "■", w: 500, h: 300 }, { id: "pill", label: "Button", icon: "▬", w: 560, h: 150 },
  { id: "circle", label: "Gola", icon: "●", w: 360, h: 360 }, { id: "triangle", label: "Tikon", icon: "▲", w: 360, h: 320 },
  { id: "star", label: "Star", icon: "★", w: 360, h: 360 }, { id: "line", label: "Line", icon: "―", w: 700, h: 14 },
];

export function drawElement(ctx: CanvasRenderingContext2D, el: Required<Pick<ElementPatch, "w" | "h">> & ElementPatch, unit: number, image?: HTMLImageElement) {
  const w = el.w * unit, h = el.h * unit;
  if (el.src) { if (el.filter) ctx.filter = el.filter; if (image?.complete && image.naturalWidth) ctx.drawImage(image, -w / 2, -h / 2, w, h); return; }
  ctx.fillStyle = el.color ?? "#ffffff"; ctx.beginPath();
  if (el.shape === "circle") ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (el.shape === "triangle") { ctx.moveTo(0, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); }
  else if (el.shape === "star") for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.22 : 0.52, a = -Math.PI / 2 + (i * Math.PI) / 5; ctx.lineTo(Math.cos(a) * w * r, Math.sin(a) * h * r); }
  else ctx.roundRect(-w / 2, -h / 2, w, h, el.shape === "rect" ? 24 * unit : h / 2);
  ctx.fill();
}

/** Shrinks a picture before it is stored, so saving the project on a phone does not run out of space. */
async function readImage(file: File): Promise<ElementPatch> {
  const bmp = await createImageBitmap(file), k = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const fit = 600 / Math.max(c.width, c.height);
  return { src: c.toDataURL("image/webp", 0.85), w: Math.round(c.width * fit), h: Math.round(c.height * fit) };
}

type KitItem = ElementPatch & { text?: string; fontFamily?: string; fontSize?: number; x?: number; y: number; rotation?: number };
export type Kit = { name: string; background: string; items: KitItem[] };
const grad = (a: string, b: string) => `linear-gradient(135deg, ${a}, ${b})`;
const word = (text: string, y: number, fontSize: number, color = "#ffffff", fontFamily = "Poppins"): KitItem => ({ text, y, fontSize, color, fontFamily });
const box = (shape: Shape, y: number, w: number, h: number, color: string, x = 50): KitItem => ({ shape, y, w, h, color, x });
const KITS: Kit[] = [
  { name: "Sale", background: grad("#ff512f", "#dd2476"), items: [box("star", 22, 420, 420, "#ffd23f"), word("50%\nOFF", 22, 90, "#7a1030", "Anton"), word("MEGA SALE", 50, 150, "#ffffff", "Anton"), word("Sirf is hafte", 62, 56), box("pill", 80, 620, 150, "#ffffff"), word("Abhi kharido", 80, 62, "#dd2476")] },
  { name: "Quote", background: grad("#0f2027", "#2c5364"), items: [word("“", 24, 260, "#ffd23f", "Anton"), word("Mehnat itni karo\nki kismat bhi\nsaath de", 46, 80), box("line", 66, 260, 12, "#ffd23f"), word("— Aapka naam", 73, 46, "#b9d6e2")] },
  { name: "YouTube", background: grad("#141e30", "#243b55"), items: [box("rect", 30, 900, 260, "#e52d27"), word("SACH KYA HAI?", 30, 112, "#ffffff", "Anton"), word("Poora video dekho", 50, 64, "#ffd23f"), { ...box("triangle", 68, 180, 160, "#ffffff"), rotation: 90 }] },
  { name: "Birthday", background: grad("#8e2de2", "#4a00e0"), items: [box("circle", 18, 130, 130, "#ff4fa3", 18), box("circle", 14, 100, 100, "#ffd23f", 80), box("circle", 84, 120, 120, "#2ee6ff", 78), word("Happy\nBirthday", 40, 150, "#ffffff", "Dancing Script"), box("pill", 66, 600, 140, "#ffd23f"), word("Naam likho", 66, 60, "#3b1070")] },
];
const BACKGROUNDS = [grad("#8e2de2", "#4a00e0"), grad("#ff512f", "#dd2476"), grad("#11998e", "#38ef7d"), grad("#f7971e", "#ffd200"), grad("#2193b0", "#6dd5ed"), grad("#141e30", "#243b55"), grad("#ee9ca7", "#ffdde1"), "#ffffff", "#000000"];

export function ElementsPanel({ onAdd, onError, onBackground, onKit }: { onAdd: (el: ElementPatch) => void; onError: (m: string) => void; onBackground: (bg: string) => void; onKit: (k: Kit) => void }) {
  return (
    <div className="space-y-3">
      <label className="editor-secondary block w-full cursor-pointer text-center">＋ Apni photo / logo jodo
        <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) readImage(f).then(onAdd, () => onError("Ye photo khul nahi payi. JPG ya PNG try karo.")); }} />
      </label>
      <p className="text-xs font-bold text-zinc-300">Taiyar design (ek tap)</p>
      <div className="grid grid-cols-2 gap-2">
        {KITS.map((k) => <button key={k.name} type="button" onClick={() => onKit(k)} style={{ background: k.background }} className="h-16 rounded-xl text-sm font-extrabold text-white">{k.name}</button>)}
      </div>
      <p className="text-[10px] text-zinc-500">Is page ka design badal dega. Undo se wapas aa jayega.</p>
      <p className="text-xs font-bold text-zinc-300">Background</p>
      <div className="grid grid-cols-5 gap-2">
        {BACKGROUNDS.map((b) => <button key={b} type="button" aria-label={`Background ${b}`} onClick={() => onBackground(b)} style={{ background: b }} className="h-9 rounded-lg border border-white/20" />)}
        <input type="color" aria-label="Apna rang" onChange={(e) => onBackground(e.target.value)} className="h-9 w-full rounded-lg bg-transparent" />
      </div>
      <p className="text-xs font-bold text-zinc-300">Shapes</p>
      <div className="grid grid-cols-3 gap-2">
        {SHAPES.map((s) => <button key={s.id} type="button" onClick={() => onAdd({ shape: s.id, w: s.w, h: s.h })} className="rounded-xl border border-white/10 py-3 text-center text-[10px] hover:bg-white/10"><span className="block text-2xl">{s.icon}</span>{s.label}</button>)}
      </div>
    </div>
  );
}

const FILTERS = [["", "Filter: koi nahi"], ["grayscale(1)", "Black & white"], ["sepia(0.8)", "Purana"], ["brightness(1.25)", "Ujla"], ["contrast(1.3) saturate(1.3)", "Gehra"], ["blur(6px)", "Dhundhla"]];

export type BarAction = "clip" | "paste" | "delete" | "copy" | "front" | "back" | "undo" | "redo" | "left" | "centerX" | "right" | "top" | "centerY" | "bottom";
const btn = "shrink-0 rounded-xl border border-violet-400/25 bg-white/[.03] px-3 py-2 font-bold hover:bg-violet-500/20 disabled:opacity-40";
const sel = "shrink-0 rounded-xl border border-violet-400/25 bg-[#120a24] px-2 py-2 font-bold";

export function LayerBar({ opacity, canDelete, canPaste, onAction, onOpacity, filter, onFilter, layers, activeId, onSelect }: {
  opacity: number; canDelete: boolean; canPaste: boolean; onAction: (a: BarAction) => void; onOpacity: (v: number) => void; filter?: string; onFilter?: (v: string) => void;
  layers: { id: string; text: string; shape?: string; src?: string }[]; activeId: string; onSelect: (id: string) => void;
}) {
  const items = [["clip", "⧉ Copy"], ["paste", "📋 Paste"], ["delete", "🗑 Delete"], ["undo", "↶ Undo"], ["redo", "↷ Redo"], ["front", "↑ Aage"], ["back", "↓ Peeche"]] as const;
  return (
    <div role="toolbar" aria-label="Editing tools" className="flex items-center gap-1.5 overflow-x-auto px-2 py-2 text-[11px]">
      {items.map(([id, label]) => <button key={id} type="button" disabled={(id === "delete" && !canDelete) || (id === "paste" && !canPaste)} onClick={() => onAction(id)} className={btn}>{label}</button>)}
      <select aria-label="Align" value="" onChange={(e) => onAction(e.target.value as BarAction)} className={sel}>
        <option value="" disabled>Align</option><option value="left">Baayen</option><option value="centerX">Beech (aada)</option><option value="right">Daayen</option><option value="top">Upar</option><option value="centerY">Beech (khada)</option><option value="bottom">Neeche</option>
      </select>
      <select aria-label="Layers" value={activeId} onChange={(e) => onSelect(e.target.value)} className={`${sel} max-w-36`}>
        {[...layers].reverse().map((l) => <option key={l.id} value={l.id}>{l.src ? "Photo" : l.shape ? `Shape: ${l.shape}` : l.text.slice(0, 18) || "Khaali text"}</option>)}
      </select>
      {onFilter && <select aria-label="Photo filter" value={filter ?? ""} onChange={(e) => onFilter(e.target.value)} className={sel}>{FILTERS.map(([v, l]) => <option key={l} value={v}>{l}</option>)}</select>}
      <label className="flex shrink-0 items-center gap-1 text-zinc-400">Halka<input aria-label="Transparency" type="range" min={0.1} max={1} step={0.05} value={opacity} onChange={(e) => onOpacity(Number(e.target.value))} className="w-20" /></label>
    </div>
  );
}

const GRADIENTS = ["#7c3aed,#ec4899", "#f59e0b,#ef4444", "#22d3ee,#6366f1", "#fde047,#f97316", "#34d399,#06b6d4"];
type Style = { effect?: string; gradient?: string; badge?: string; outlineWidth?: number; outlineColor?: string };

export function StylePanel({ value, onChange }: { value: Style; onChange: (p: Style) => void }) {
  const tile = (on: boolean) => `rounded-xl border min-w-0 py-2 text-center !text-[10px] font-bold ${on ? "border-fuchsia-400 bg-violet-600/40" : "border-violet-400/25 hover:bg-white/5"}`;
  const effects = [["glow", "Glow"], ["shadow", "Shadow"], ["stroke", "Stroke"], ["neon", "Neon"]] as const;
  return (
    <div className="mb-5 space-y-3 rounded-2xl border border-violet-400/25 bg-violet-950/30 p-3">
      <p className="text-xs font-bold">✨ Text style</p>
      <div className="grid grid-cols-4 gap-1.5">
        {effects.map(([id, label]) => { const on = id === "stroke" ? !!value.outlineWidth : value.effect === id; return <button key={id} type="button" aria-pressed={on} className={tile(on)} onClick={() => onChange(id === "stroke" ? { outlineWidth: on ? 0 : 10, outlineColor: "#3b0764" } : { effect: on ? "" : id })}>{label}</button>; })}
      </div>
      <p className="text-[11px] text-zinc-400">Gradient</p>
      <div className="grid grid-cols-6 gap-1.5">
        <button type="button" className={tile(!value.gradient)} onClick={() => onChange({ gradient: "" })}>✕</button>
        {GRADIENTS.map((g) => <button key={g} type="button" aria-label={`Gradient ${g}`} onClick={() => onChange({ gradient: g })} style={{ background: `linear-gradient(90deg, ${g})` }} className={`h-9 rounded-xl border-2 ${value.gradient === g ? "border-white" : "border-transparent"}`} />)}
      </div>
      <p className="text-[11px] text-zinc-400">Badge</p>
      <div className="grid grid-cols-5 gap-1.5">
        {["", "👑", "⭐", "🔥", "💎"].map((b) => <button key={b} type="button" className={tile((value.badge ?? "") === b)} onClick={() => onChange({ badge: b })}>{b || "✕"}</button>)}
      </div>
    </div>
  );
}

/** Applies gradient, glow, shadow, neon and badge before the normal text drawing. */
export function styleText(ctx: CanvasRenderingContext2D, el: Style & { color: string; text: string }, size: number) {
  const lines = el.text.split("\n"), w = Math.max(...lines.map((l) => ctx.measureText(l).width)), h = lines.length * size * 1.08;
  if (el.badge) {
    ctx.save(); ctx.shadowBlur = 0; ctx.beginPath(); ctx.roundRect(-w / 2 - size * 1.5, -h / 2 - size * 0.15, w + size * 2, h + size * 0.3, size * 0.7);
    ctx.fillStyle = "rgba(20,8,36,.82)"; ctx.fill(); ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = size * 0.07; ctx.stroke();
    ctx.fillStyle = "#ffffff"; ctx.fillText(el.badge, -w / 2 - size * 0.7, 0); ctx.restore();
  }
  if (el.gradient) { const [a, b] = el.gradient.split(","), g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; }
  if (el.effect === "glow") { ctx.shadowColor = "#d946ef"; ctx.shadowBlur = size * 0.6; }
  if (el.effect === "shadow") { ctx.shadowColor = "rgba(0,0,0,.65)"; ctx.shadowBlur = size * 0.12; ctx.shadowOffsetX = ctx.shadowOffsetY = size * 0.09; }
  if (el.effect === "neon") { ctx.shadowColor = el.color; ctx.shadowBlur = size * 0.9; ctx.fillStyle = "#ffffff"; }
}
