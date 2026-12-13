"use client";

import { useEffect, useRef, useState } from "react";
import type { Scene } from "../../lib/shorts/types";

type Props = {
  scenes: Scene[]; activeId: string; t: number; total: number; playing: boolean; exporting: boolean;
  audioNames: Record<string, string>; minDur: Record<string, number>; peaks: Record<string, number[]>;
  bgmName: string; sfxName: Record<string, string>; canUndo: boolean; canRedo: boolean;
  onSeek: (t: number) => void; onSelect: (s: Scene) => void; onToggle: () => void;
  onReorder: (from: number, to: number) => void; onResize: (id: string, duration: number, first: boolean) => void;
  onAdd: () => void; onDup: () => void; onDel: () => void; onSplit: () => void; onMove: (d: -1 | 1) => void;
  onUndo: () => void; onRedo: () => void; onVoice: (s: Scene) => void;
};
const LABEL = 78;
const MOOD_TINT: Record<string, string> = { calm: "#38bdf8", happy: "#facc15", sad: "#818cf8", angry: "#f87171", surprised: "#f472b6" };
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor((s % 1) * 10)}`;

export default function Timeline(p: Props) {
  const [pps, setPps] = useState(56);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const seeking = useRef(false);
  const width = Math.max(320, p.total * pps + 60);
  const activeIdx = p.scenes.findIndex((s) => s.id === p.activeId);

  useEffect(() => {
    const el = scrollRef.current; if (!el || !p.playing) return;
    const x = p.t * pps;
    if (x > el.scrollLeft + el.clientWidth - 80 || x < el.scrollLeft) el.scrollLeft = Math.max(0, x - 80);
  }, [p.t, p.playing, pps]);

  const seekFromEvent = (clientX: number) => {
    const r = innerRef.current?.getBoundingClientRect(); if (!r) return;
    p.onSeek(Math.min(p.total - 0.01, Math.max(0, (clientX - r.left) / pps)));
  };
  const startResize = (e: React.PointerEvent, s: Scene) => {
    e.stopPropagation(); e.preventDefault();
    const x0 = e.clientX, d0 = s.duration, floor = Math.max(1, p.minDur[s.id] ?? 0); let first = true;
    const move = (ev: PointerEvent) => {
      const d = Math.min(20, Math.max(floor, Math.round((d0 + (ev.clientX - x0) / pps) * 10) / 10));
      p.onResize(s.id, d, first); first = false;
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  let acc = 0;
  const clips = p.scenes.map((s, i) => { const left = acc * pps; acc += s.duration; return { s, i, left, w: s.duration * pps }; });
  const tick = pps >= 40 ? 1 : pps >= 20 ? 2 : 5;
  const btn = "rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-white/5 disabled:opacity-35";

  return (
    <div className="glass overflow-hidden rounded-2xl p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <b className="mr-2 text-xs tracking-wider">TIMELINE</b>
        <button className="gradient-button rounded-lg px-3 py-1.5 text-[11px] font-bold disabled:opacity-40" disabled={p.exporting} onClick={p.onToggle}>{p.playing ? "⏸" : "▶"}</button>
        <span className="rounded-lg bg-black/30 px-2 py-1.5 font-mono text-[11px] text-fuchsia-200">{fmt(p.t)} / {fmt(p.total)}</span>
        <span className="mx-1 h-5 w-px bg-white/15" />
        <button className={btn} onClick={p.onUndo} disabled={!p.canUndo} title="Undo (Ctrl+Z)">↶ Undo</button>
        <button className={btn} onClick={p.onRedo} disabled={!p.canRedo} title="Redo (Ctrl+Y)">↷ Redo</button>
        <span className="mx-1 h-5 w-px bg-white/15" />
        <button className={btn} onClick={p.onAdd}>＋ Scene</button>
        <button className={btn} onClick={p.onSplit} title="Playhead par scene ko do hisso mein todo">✂ Split</button>
        <button className={btn} onClick={p.onDup}>⧉ Duplicate</button>
        <button className={btn} onClick={() => p.onMove(-1)} disabled={activeIdx <= 0}>◀</button>
        <button className={btn} onClick={() => p.onMove(1)} disabled={activeIdx < 0 || activeIdx >= p.scenes.length - 1}>▶</button>
        <button className={`${btn} border-red-400/30 text-red-300`} onClick={p.onDel} disabled={p.scenes.length < 2}>🗑 Delete</button>
        <label className="ml-auto flex items-center gap-2 text-[10px] text-zinc-400">Zoom<input type="range" min={20} max={120} value={pps} onChange={(e) => setPps(Number(e.target.value))} className="w-24 accent-fuchsia-500" /></label>
      </div>
      <p className="mb-2 text-[10px] text-zinc-500">Clip drag karke order badlo · clip ke right edge ko kheench ke duration badlo · ruler par click/drag karke playhead hilao · Space = play/pause.</p>
      <div className="flex">
        <div className="shrink-0 space-y-2 pt-6 text-[10px] text-zinc-500" style={{ width: LABEL }}>
          <div className="flex h-14 items-center">VISUALS</div><div className="flex h-8 items-center">SUBTITLES</div><div className="flex h-10 items-center">VOICEOVER</div><div className="flex h-7 items-center">BGM · SFX</div>
        </div>
        <div ref={scrollRef} className="min-w-0 flex-1 overflow-x-auto pb-2">
          <div ref={innerRef} className="relative" style={{ width }}>
            <div className="relative h-6 cursor-col-resize select-none border-b border-white/10"
              onPointerDown={(e) => { seeking.current = true; try { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* pointer already released */ } seekFromEvent(e.clientX); }}
              onPointerMove={(e) => { if (seeking.current) seekFromEvent(e.clientX); }}
              onPointerUp={() => { seeking.current = false; }}>
              {Array.from({ length: Math.ceil(p.total / tick) + 1 }, (_, i) => i * tick).map((sec) => (
                <span key={sec} className="pointer-events-none absolute top-0 border-l border-white/15 pl-1 text-[9px] text-zinc-500" style={{ left: sec * pps }}>{sec}s</span>
              ))}
            </div>
            <div className="relative mt-2 h-14">
              {clips.map(({ s, i, left, w }) => (
                <div key={s.id} draggable onDragStart={() => setDragIdx(i)} onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }}
                  onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
                  onDrop={() => { if (dragIdx !== null && dragIdx !== i) p.onReorder(dragIdx, i); setDragIdx(null); setOverIdx(null); }}
                  onClick={() => p.onSelect(s)}
                  className={`group absolute h-14 cursor-grab overflow-hidden rounded-lg border px-2 py-1 text-left text-[10px] ${s.id === p.activeId ? "border-fuchsia-300 ring-2 ring-fuchsia-500/40" : "border-white/10"} ${overIdx === i && dragIdx !== null && dragIdx !== i ? "outline outline-2 outline-cyan-300" : ""}`}
                  style={{ left, width: Math.max(24, w - 2), background: `linear-gradient(135deg, ${MOOD_TINT[s.mood]}33, rgba(255,255,255,.04))` }}>
                  <span className="block truncate font-bold">{i + 1}. {s.title}</span>
                  <span className="block truncate text-zinc-400">{s.duration}s · {s.mood}</span>
                  <span onPointerDown={(e) => startResize(e, s)} className="absolute inset-y-0 right-0 w-2.5 cursor-col-resize bg-fuchsia-400/40 opacity-60 hover:opacity-100" title="Duration badlo" />
                </div>
              ))}
            </div>
            <div className="relative mt-2 h-8">
              {clips.map(({ s, left, w }) => <div key={s.id} onClick={() => p.onSelect(s)} className="absolute h-8 cursor-pointer truncate rounded-lg border border-sky-400/20 bg-sky-500/10 px-2 py-1.5 text-[9px] text-sky-100" style={{ left, width: Math.max(24, w - 2) }}>{s.text}</div>)}
            </div>
            <div className="relative mt-2 h-10">
              {clips.map(({ s, left, w }) => {
                const has = !!p.audioNames[s.id]; const pk = p.peaks[s.id];
                return (
                  <button key={s.id} onClick={() => { p.onSelect(s); p.onVoice(s); }} title={has ? p.audioNames[s.id] : "Voiceover add karo"}
                    className={`absolute flex h-10 items-center gap-px overflow-hidden rounded-lg border px-1 ${has ? "border-violet-400/40 bg-violet-500/15" : "border-dashed border-white/20 text-[9px] text-zinc-500"}`}
                    style={{ left, width: Math.max(24, w - 2) }}>
                    {has && pk ? pk.slice(0, Math.max(6, Math.floor((w - 8) / 3))).map((v, k) => <i key={k} className="w-[2px] shrink-0 rounded bg-violet-300/80" style={{ height: `${Math.max(3, v * 30)}px` }} />) : has ? "♫" : "＋ voice"}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 h-7 rounded-lg border border-cyan-400/20 bg-cyan-500/10 px-2 py-1.5 text-[9px] text-cyan-100" style={{ width: Math.max(160, p.total * pps - 2) }}>
              <span className="sticky left-2">♫ {p.bgmName || "No BGM"} · ✦ {Object.values(p.sfxName).join(", ") || "No SFX"}</span>
            </div>
            <div className="pointer-events-none absolute top-0 z-10 h-full w-px bg-red-400" style={{ left: p.t * pps, transition: p.playing ? "left .12s linear" : "none" }}>
              <span className="absolute -left-1.5 -top-0.5 h-3 w-3 rotate-45 bg-red-400" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
