"use client";
import { useEffect, useRef, useState } from "react";
import type { CaptionConfig } from "../../lib/shorts/captions";
import { DIMS } from "../../lib/shorts/canvas";
import { renderFrame } from "../../lib/shorts/engine";
import type { Project, Scene } from "../../lib/shorts/types";

const Q = 0.12; // thumbnail scale: 1080x1920 -> 130x230

type Props = {
  project: Project; activeId: string; caption: CaptionConfig;
  onSelect: (s: Scene) => void; onAdd: () => void; onDup: () => void; onDel: () => void; onReorder: (from: number, to: number) => void;
};

/** Canva-style "pages" strip: a live thumbnail of every scene. */
export default function PagesStrip({ project, activeId, caption, onSelect, onAdd, onDup, onDel, onReorder }: Props) {
  const canvases = useRef(new Map<string, HTMLCanvasElement>());
  const sigs = useRef(new Map<string, string>());
  const [bump, setBump] = useState(0);
  const dragFrom = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);

  useEffect(() => { const on = () => { sigs.current.clear(); setBump((n) => n + 1); }; window.addEventListener("reelmind-character-art-loaded", on); return () => window.removeEventListener("reelmind-character-art-loaded", on); }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let start = 0;
      for (const sc of project.scenes) {
        const cv = canvases.current.get(sc.id);
        const sig = JSON.stringify([project.aspect, sc, project.characters.filter((c) => c.id === sc.speakerId || c.id === sc.listenerId), caption, project.lyrics?.length ?? 0]);
        if (cv && sigs.current.get(sc.id) !== sig) {
          const ctx = cv.getContext("2d");
          if (ctx) { try { renderFrame(ctx, project, start + Math.min(0.9, sc.duration * 0.4), { captions: true, quality: Q, caption }); sigs.current.set(sc.id, sig); } catch { /* keep old thumbnail */ } }
        }
        start += sc.duration;
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [project, caption, bump]);

  const idx = Math.max(0, project.scenes.findIndex((x) => x.id === activeId)); const cur = project.scenes[idx];
  const btn = "rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 transition hover:bg-white/10 disabled:opacity-35";
  return (
    <div>
    <div className="flex items-stretch gap-2.5 overflow-x-auto pb-2 pt-1" aria-label="Scenes">
      {project.scenes.map((s, i) => {
        const on = s.id === activeId;
        return (
          <div key={s.id} draggable onDragStart={() => { dragFrom.current = i; }} onDragOver={(e) => { e.preventDefault(); setOver(i); }} onDragLeave={() => setOver(null)}
            onDrop={() => { if (dragFrom.current !== null && dragFrom.current !== i) onReorder(dragFrom.current, i); dragFrom.current = null; setOver(null); }}
            className={`group relative shrink-0 cursor-pointer rounded-xl p-0.5 transition ${on ? "bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-[0_6px_20px_rgba(168,85,247,.45)]" : "bg-white/10 hover:bg-white/25"} ${over === i ? "scale-105 ring-2 ring-fuchsia-300" : ""}`}>
            <button type="button" onClick={() => onSelect(s)} className="block overflow-hidden rounded-[10px] bg-black" aria-label={`Scene ${i + 1}: ${s.title}`}>
              <canvas ref={(el) => { if (el) canvases.current.set(s.id, el); else canvases.current.delete(s.id); }} width={Math.round(DIMS.w * Q)} height={Math.round(DIMS.h * Q)} className="block" style={{ height: 104, width: Math.round((104 * DIMS.w) / DIMS.h) }} />
            </button>
            <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 text-[9px] font-bold">{i + 1}</span>
            <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 text-[9px] text-zinc-300">{s.duration}s</span>
          </div>
        );
      })}
      <button type="button" onClick={onAdd} className="grid h-[112px] w-[58px] shrink-0 place-items-center rounded-xl border border-dashed border-white/25 text-xl text-fuchsia-300 transition hover:border-fuchsia-300 hover:bg-white/5" aria-label="Add scene">＋</button>
    </div>
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      <span className="mr-1 min-w-0 max-w-[40%] truncate text-[11px] font-bold text-zinc-300">Scene {idx + 1} · {cur?.title}</span>
      <button type="button" className={btn} disabled={idx === 0} onClick={() => onReorder(idx, idx - 1)}>‹ Left</button>
      <button type="button" className={btn} disabled={idx >= project.scenes.length - 1} onClick={() => onReorder(idx, idx + 1)}>Right ›</button>
      <button type="button" className={btn} onClick={onDup}>⧉ Duplicate</button>
      <button type="button" className={`${btn} !text-red-300`} disabled={project.scenes.length < 2} onClick={onDel}>🗑 Delete</button>
    </div>
    </div>
  );
}
