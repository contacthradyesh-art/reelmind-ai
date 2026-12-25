"use client";
/* Canva-style basics: shapes, pictures as movable layers, and quick actions for the selected item. */
export type Shape = "rect" | "pill" | "circle" | "triangle" | "star" | "line";
export type ElementPatch = { shape?: Shape; src?: string; w?: number; h?: number; color?: string };
const SHAPES: { id: Shape; label: string; icon: string; w: number; h: number }[] = [
  { id: "rect", label: "Box", icon: "■", w: 500, h: 300 }, { id: "pill", label: "Button", icon: "▬", w: 560, h: 150 },
  { id: "circle", label: "Gola", icon: "●", w: 360, h: 360 }, { id: "triangle", label: "Tikon", icon: "▲", w: 360, h: 320 },
  { id: "star", label: "Star", icon: "★", w: 360, h: 360 }, { id: "line", label: "Line", icon: "―", w: 700, h: 14 },
];

export function drawElement(ctx: CanvasRenderingContext2D, el: Required<Pick<ElementPatch, "w" | "h">> & ElementPatch, unit: number, image?: HTMLImageElement) {
  const w = el.w * unit, h = el.h * unit;
  if (el.src) { if (image?.complete && image.naturalWidth) ctx.drawImage(image, -w / 2, -h / 2, w, h); return; }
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

export function ElementsPanel({ onAdd, onError }: { onAdd: (el: ElementPatch) => void; onError: (m: string) => void }) {
  return (
    <div className="space-y-3">
      <label className="editor-secondary block w-full cursor-pointer text-center">＋ Apni photo / logo jodo
        <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) readImage(f).then(onAdd, () => onError("Ye photo khul nahi payi. JPG ya PNG try karo.")); }} />
      </label>
      <p className="text-xs font-bold text-zinc-300">Shapes</p>
      <div className="grid grid-cols-3 gap-2">
        {SHAPES.map((s) => <button key={s.id} type="button" onClick={() => onAdd({ shape: s.id, w: s.w, h: s.h })} className="rounded-xl border border-white/10 py-3 text-center text-[10px] hover:bg-white/10"><span className="block text-2xl">{s.icon}</span>{s.label}</button>)}
      </div>
    </div>
  );
}

export function LayerBar({ opacity, canDelete, onAction, onOpacity }: { opacity: number; canDelete: boolean; onAction: (a: "copy" | "delete" | "front" | "back" | "centerX" | "centerY") => void; onOpacity: (v: number) => void }) {
  const items = [["copy", "⧉ Copy"], ["front", "↑ Aage"], ["back", "↓ Peeche"], ["centerX", "↔ Beech"], ["centerY", "↕ Beech"], ["delete", "🗑 Hatao"]] as const;
  return (
    <div role="toolbar" aria-label="Chuni hui cheez" className="flex items-center gap-1.5 overflow-x-auto px-2 py-1.5 text-[11px]">
      {items.map(([id, label]) => <button key={id} type="button" disabled={id === "delete" && !canDelete} onClick={() => onAction(id)} className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1.5 font-bold hover:bg-white/10 disabled:opacity-40">{label}</button>)}
      <label className="flex shrink-0 items-center gap-1 text-zinc-400">Halka<input aria-label="Transparency" type="range" min={0.1} max={1} step={0.05} value={opacity} onChange={(e) => onOpacity(Number(e.target.value))} className="w-20" /></label>
    </div>
  );
}
