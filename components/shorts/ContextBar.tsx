"use client";
import { CAPTION_FONTS, CAPTION_STYLES, type CaptionConfig, type CaptionSize, type CaptionStyle } from "../../lib/shorts/captions";
import { ELEMENT_ANIMS } from "../../lib/shorts/elements";
import type { ElementAnim, SceneElement } from "../../lib/shorts/types";

export type Selection = { kind: "caption" } | { kind: "element"; el: SceneElement } | null;

type Props = {
  selection: Selection; capCfg: CaptionConfig; setCapCfg: (c: CaptionConfig) => void;
  onPatch: (patch: Partial<SceneElement>) => void; onDup: () => void; onDel: () => void; onLayer: (d: 1 | -1) => void;
  onMore: (tool: "subtitles" | "elements") => void; onDeselect: () => void;
};

const chip = "shrink-0 rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 text-xs font-semibold text-zinc-100 hover:bg-white/10";
const sel = "shrink-0 rounded-lg border border-white/15 bg-[#0d0b16] px-2 py-1.5 text-xs text-white outline-none focus:border-fuchsia-300";

function Colour({ value, onChange, title }: { value: string; onChange: (v: string) => void; title: string }) {
  return (
    <label title={title} className="relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 border-white/30" style={{ background: value === "none" ? "repeating-conic-gradient(#555 0 25%,#222 0 50%) 50%/10px 10px" : value }}>
      <input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Canva-style contextual toolbar that sits above the video and changes with what is selected. */
export default function ContextBar({ selection, capCfg, setCapCfg, onPatch, onDup, onDel, onLayer, onMore, onDeselect }: Props) {
  if (!selection) return <p className="hidden px-1 text-[11px] text-zinc-500 lg:block">Tap a text, sticker or the caption on the video to edit it. Drag to move.</p>;

  if (selection.kind === "caption") {
    const set = (patch: Partial<CaptionConfig>) => setCapCfg({ ...capCfg, ...patch });
    return (
      <div className="flex items-center gap-2 overflow-x-auto pb-1" role="toolbar" aria-label="Caption options">
        <span className="shrink-0 rounded-lg bg-fuchsia-500/20 px-2.5 py-1.5 text-[11px] font-bold text-fuchsia-100">💬 Caption</span>
        <select className={sel} value={capCfg.style} onChange={(e) => set({ style: e.target.value as CaptionStyle })}>{CAPTION_STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
        <select className={sel} value={capCfg.font} onChange={(e) => set({ font: e.target.value })}>{CAPTION_FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
        {(["s", "m", "l"] as CaptionSize[]).map((z) => <button key={z} type="button" onClick={() => set({ size: z })} className={`${chip} ${capCfg.size === z ? "!border-fuchsia-300 bg-fuchsia-500/20" : ""}`}>{z.toUpperCase()}</button>)}
        <Colour title="Highlight colour" value={capCfg.color === "auto" ? "#ffd23f" : capCfg.color} onChange={(v) => set({ color: v })} />
        <button type="button" onClick={() => onMore("subtitles")} className={chip}>More…</button>
        <button type="button" onClick={onDeselect} className={`${chip} ml-auto`} aria-label="Done">✓</button>
      </div>
    );
  }

  const el = selection.el;
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1" role="toolbar" aria-label="Element options">
      <span className="shrink-0 rounded-lg bg-fuchsia-500/20 px-2.5 py-1.5 text-[11px] font-bold text-fuchsia-100">{el.kind === "text" ? "🔤 Text" : el.kind === "emoji" ? "😀 Sticker" : "⬛ Shape"}</span>
      {el.kind === "text" && <select className={sel} value={el.font ?? "poppins"} onChange={(e) => onPatch({ font: e.target.value })}>{CAPTION_FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>}
      <div className="flex shrink-0 items-center overflow-hidden rounded-lg border border-white/15">
        <button type="button" className="px-2.5 py-1.5 text-sm hover:bg-white/10" onClick={() => onPatch({ size: Math.max(24, Math.round(el.size * 0.9)) })} aria-label="Smaller">−</button>
        <span className="min-w-[38px] text-center text-xs">{Math.round(el.size)}</span>
        <button type="button" className="px-2.5 py-1.5 text-sm hover:bg-white/10" onClick={() => onPatch({ size: Math.min(1000, Math.round(el.size * 1.1)) })} aria-label="Bigger">+</button>
      </div>
      {el.kind !== "emoji" && <Colour title={el.kind === "shape" ? "Shape colour" : "Text colour"} value={el.color} onChange={(v) => onPatch({ color: v })} />}
      {el.kind === "text" && <Colour title="Background patti" value={el.bg ?? "none"} onChange={(v) => onPatch({ bg: v })} />}
      <select className={sel} value={el.anim ?? "none"} onChange={(e) => onPatch({ anim: e.target.value as ElementAnim })} aria-label="Animation">{ELEMENT_ANIMS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select>
      <button type="button" className={chip} onClick={() => onLayer(1)} title="Bring forward">↑</button>
      <button type="button" className={chip} onClick={() => onLayer(-1)} title="Send back">↓</button>
      <button type="button" className={chip} onClick={onDup} title="Duplicate (Ctrl+D)">⧉</button>
      <button type="button" className={`${chip} !text-red-300`} onClick={onDel} title="Delete">🗑</button>
      <button type="button" className={chip} onClick={() => onMore("elements")}>More…</button>
    </div>
  );
}
