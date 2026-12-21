"use client";
import { CAPTION_FONTS } from "../../lib/shorts/captions";
import { ELEMENT_ANIMS, EMOJI_GROUPS, SHAPES, elementLabel, newEmoji, newShape, newText } from "../../lib/shorts/elements";
import type { SceneElement } from "../../lib/shorts/types";
import ColorRow from "./ColorRow";

type Props = {
  els: SceneElement[]; selectedId: string | null;
  onAdd: (el: SceneElement) => void; onSelect: (id: string | null) => void; onPatch: (id: string, patch: Partial<SceneElement>) => void;
  onDelete: (id: string) => void; onDuplicate: (id: string) => void; onLayer: (id: string, dir: 1 | -1) => void;
};

const Box = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><p className="mb-3 text-[11px] font-extrabold tracking-widest text-fuchsia-300">{title}</p>{children}</div>
);

const TEXT_PRESETS = [
  { label: "Heading", text: "Add a heading", patch: { font: "anton", size: 110, color: "#ffffff" }, css: { fontFamily: "Anton", fontSize: 26 } },
  { label: "Subheading", text: "Add a subheading", patch: { font: "poppins", size: 70, color: "#ffffff" }, css: { fontFamily: "Poppins", fontWeight: 800, fontSize: 18 } },
  { label: "Yellow pop", text: "BIG IDEA", patch: { font: "anton", size: 120, color: "#ffd23f" }, css: { fontFamily: "Anton", fontSize: 24, color: "#ffd23f" } },
  { label: "हिंदी Bold", text: "यहाँ लिखो", patch: { font: "baloo", size: 96, color: "#ffffff" }, css: { fontFamily: '"Baloo 2"', fontWeight: 800, fontSize: 22 } },
  { label: "Highlight", text: "Key point", patch: { font: "poppins", size: 70, color: "#ffffff", bg: "#a855f7" }, css: { fontFamily: "Poppins", fontWeight: 800, fontSize: 16, background: "#a855f7", borderRadius: 8, padding: "2px 8px" } },
  { label: "Handwritten", text: "Note to self", patch: { font: "kalam", size: 84, color: "#fff3b0" }, css: { fontFamily: "Kalam", fontWeight: 700, fontSize: 22, color: "#fff3b0" } },
];

export default function ElementsPanel(p: Props) {
  const sel = p.els.find((e) => e.id === p.selectedId);
  const btn = "rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-white/10";
  return (
    <div className="space-y-4">
      <p className="text-sm font-bold">🔤 Text, stickers & shapes</p>
      <p className="rounded-xl border border-fuchsia-300/25 bg-fuchsia-500/10 px-3 py-2.5 text-[11px] leading-5 text-fuchsia-100">Add something, then use the video preview: <b>drag</b> to move, pull a <b>corner</b> to resize, turn the <b>pink dot</b> to rotate. Double-tap text to edit.</p>

      <Box title="TEXT">
        <div className="grid grid-cols-2 gap-2">
          {TEXT_PRESETS.map((t) => (
            <button key={t.label} type="button" onClick={() => p.onAdd(newText(t.text, t.patch))} className="rounded-xl border border-white/10 bg-white/[.03] px-3 py-3 text-left transition hover:border-fuchsia-300/50 hover:bg-white/[.07]">
              <span className="block truncate text-white" style={t.css}>{t.text}</span><span className="mt-1 block text-[10px] text-zinc-500">{t.label}</span>
            </button>
          ))}
        </div>
      </Box>

      {sel && (
        <Box title={`EDIT · ${elementLabel(sel).toUpperCase()}`}>
          <div className="space-y-4">
            {sel.kind === "text" && <textarea rows={2} className="field" value={sel.text ?? ""} onChange={(e) => p.onPatch(sel.id, { text: e.target.value })} placeholder="Type here…" />}
            {sel.kind === "emoji" && <input className="field" value={sel.text ?? ""} onChange={(e) => p.onPatch(sel.id, { text: e.target.value })} aria-label="Sticker" />}
            {sel.kind === "text" && (
              <select className="field" value={sel.font ?? "poppins"} onChange={(e) => p.onPatch(sel.id, { font: e.target.value })}>
                {CAPTION_FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}{f.hindi ? " (हिंदी)" : ""}</option>)}
              </select>
            )}
            <label className="block text-xs text-zinc-300">Size: {Math.round(sel.size)}<input type="range" min={30} max={sel.kind === "shape" ? 1000 : 400} value={sel.size} onChange={(e) => p.onPatch(sel.id, { size: Number(e.target.value) })} className="mt-1 w-full accent-fuchsia-500" /></label>
            <label className="block text-xs text-zinc-300">Rotate: {Math.round(sel.rot)}°<input type="range" min={-180} max={180} value={sel.rot} onChange={(e) => p.onPatch(sel.id, { rot: Number(e.target.value) })} className="mt-1 w-full accent-fuchsia-500" /></label>
            {sel.kind !== "emoji" && <ColorRow label={sel.kind === "shape" ? "SHAPE COLOUR" : "TEXT COLOUR"} value={sel.color} onChange={(v) => p.onPatch(sel.id, { color: v })} />}
            {sel.kind === "text" && <ColorRow label="BACKGROUND PATTI" none value={sel.bg ?? "none"} onChange={(v) => p.onPatch(sel.id, { bg: v })} />}
            {sel.kind === "text" && <ColorRow label="OUTLINE COLOUR" none value={sel.stroke ?? "none"} onChange={(v) => p.onPatch(sel.id, { stroke: v })} />}
            <label className="block text-xs text-zinc-300">Opacity: {Math.round((sel.opacity ?? 1) * 100)}%<input type="range" min={10} max={100} value={(sel.opacity ?? 1) * 100} onChange={(e) => p.onPatch(sel.id, { opacity: Number(e.target.value) / 100 })} className="mt-1 w-full accent-fuchsia-500" /></label>
            <div>
              <p className="label">ANIMATION</p>
              <div className="flex flex-wrap gap-2">{ELEMENT_ANIMS.map((a) => <button key={a.id} type="button" onClick={() => p.onPatch(sel.id, { anim: a.id })} className={`${btn} ${(sel.anim ?? "none") === a.id ? "!border-fuchsia-300 bg-fuchsia-500/20" : ""}`}>{a.label}</button>)}</div>
            </div>
          </div>
        </Box>
      )}

      <Box title="STICKERS">
        <div className="space-y-3">
          {EMOJI_GROUPS.map((g) => (
            <div key={g.label}><p className="mb-1.5 text-[10px] font-bold text-zinc-500">{g.label}</p>
              <div className="grid grid-cols-8 gap-1.5">{g.items.map((e) => <button key={e} type="button" onClick={() => p.onAdd(newEmoji(e))} className="aspect-square rounded-lg border border-white/10 bg-white/[.03] text-xl transition hover:scale-110 hover:border-fuchsia-300/50">{e}</button>)}</div>
            </div>
          ))}
        </div>
      </Box>

      <Box title="SHAPES">
        <div className="grid grid-cols-5 gap-2">
          {SHAPES.map((s) => <button key={s.id} type="button" onClick={() => p.onAdd(newShape(s.id))} className="rounded-xl border border-white/10 bg-white/[.03] py-3 text-center text-[10px] font-semibold text-zinc-300 transition hover:border-fuchsia-300/50 hover:bg-white/[.07]"><span className="mb-1 block text-xl text-fuchsia-400">{({ rect: "▬", pill: "⬬", circle: "●", heart: "♥", star: "★" } as Record<string, string>)[s.id]}</span>{s.label}</button>)}
        </div>
      </Box>

      <Box title={`LAYERS (${p.els.length})`}>
        {!p.els.length && <p className="text-xs text-zinc-500">Nothing added to this scene yet.</p>}
        <div className="space-y-1.5">
          {[...p.els].reverse().map((e) => (
            <div key={e.id} className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${e.id === p.selectedId ? "border-fuchsia-300 bg-fuchsia-500/10" : "border-white/10"}`}>
              <button type="button" onClick={() => p.onSelect(e.id)} className="min-w-0 flex-1 truncate text-left text-xs font-semibold"><span className="mr-2">{e.kind === "text" ? "🔤" : e.kind === "emoji" ? "😀" : "⬛"}</span>{elementLabel(e)}</button>
              <button type="button" title="Show / hide" onClick={() => p.onPatch(e.id, { hidden: !e.hidden })} className={`${btn} !px-2`}>{e.hidden ? "🙈" : "👁"}</button>
              <button type="button" title="Up" onClick={() => p.onLayer(e.id, 1)} className={`${btn} !px-2`}>↑</button>
              <button type="button" title="Down" onClick={() => p.onLayer(e.id, -1)} className={`${btn} !px-2`}>↓</button>
              <button type="button" title="Duplicate" onClick={() => p.onDuplicate(e.id)} className={`${btn} !px-2`}>⧉</button>
              <button type="button" title="Delete" onClick={() => p.onDelete(e.id)} className={`${btn} !px-2 !text-red-300`}>🗑</button>
            </div>
          ))}
        </div>
      </Box>
    </div>
  );
}
