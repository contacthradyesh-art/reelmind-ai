"use client";

import { useEffect, useRef, useState } from "react";
import { drawCharacter } from "../../lib/shorts/engine";
import type { Character, Mood } from "../../lib/shorts/types";

const MOODS: { id: Mood; label: string }[] = [
  { id: "calm", label: "Calm" },
  { id: "happy", label: "Happy" },
  { id: "sad", label: "Sad" },
  { id: "angry", label: "Angry" },
  { id: "surprised", label: "Surprised" },
];

type Props = { character: Character; onChar: (patch: Partial<Character>) => void };

export default function RealisticCharacterStudio({ character, onChar }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef({ character, mood: "happy" as Mood, talking: false });
  const [mood, setMood] = useState<Mood>("happy");
  const [talking, setTalking] = useState(false);
  const transform = character.artworkTransform ?? {};
  const updateTransform = (patch: NonNullable<Character["artworkTransform"]>) =>
    onChar({ artworkTransform: { ...transform, ...patch } });
  const button = (active: boolean) =>
    `rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${active ? "border-fuchsia-300 bg-fuchsia-500/20 text-white" : "border-white/15 text-zinc-300 hover:bg-white/5"}`;

  useEffect(() => { live.current = { character, mood, talking }; }, [character, mood, talking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const state = live.current;
      const t = (now - start) / 1000;
      const w = canvas.width, h = canvas.height;
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#24324c"); bg.addColorStop(.55, "#292044"); bg.addColorStop(1, "#111827");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,.07)"; ctx.lineWidth = 1;
      for (let x = 24; x < w; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 24; y < h; y += 36) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.restore();
      const mouth = state.talking ? .18 + Math.max(0, Math.sin(t * 13)) * .72 : 0;
      drawCharacter(ctx, state.character, w / 2, h * .93, .62, t, mouth, state.mood, 1, state.talking);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-fuchsia-300/20 bg-black/20 p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-extrabold tracking-[.18em] text-fuchsia-300">REALISTIC CHARACTER STUDIO</p>
          <h3 className="mt-1 text-base font-bold">{character.name}</h3>
          <p className="mt-1 max-w-xl text-[11px] leading-5 text-zinc-400">Photo-based character preview with expression switching, voice-reactive mouth motion and saved framing controls.</p>
        </div>
        <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold text-emerald-200">Artwork active</span>
      </div>

      <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-2xl border border-white/10 bg-slate-950 shadow-2xl">
        <canvas ref={canvasRef} width={360} height={540} className="block aspect-[2/3] w-full" aria-label={`Animated preview of ${character.name}`} />
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[.03] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-extrabold tracking-widest text-zinc-400">EXPRESSION PREVIEW</p>
          <button type="button" onClick={() => setTalking((value) => !value)} className={button(talking)}>{talking ? "Ⅱ Stop talking test" : "▶ Test mouth movement"}</button>
        </div>
        <div className="flex flex-wrap gap-2">
          {MOODS.map((item) => <button key={item.id} type="button" onClick={() => setMood(item.id)} className={button(mood === item.id)}>{item.label}</button>)}
        </div>
        <p className="mt-2 text-[10px] leading-4 text-zinc-500">Uploaded mood-specific artwork is used automatically in the final scene. The talking test is a preview; exported mouth movement follows the scene audio envelope.</p>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[.03] p-3">
        <p className="mb-3 text-[10px] font-extrabold tracking-widest text-zinc-400">ARTWORK FRAMING</p>
        <div className="space-y-3">
          <label className="block text-xs text-zinc-300">Character size: {(transform.scale ?? 1).toFixed(2)}×
            <input aria-label="Character artwork scale" type="range" min="0.75" max="1.3" step="0.01" value={transform.scale ?? 1} onChange={(event) => updateTransform({ scale: Number(event.target.value) })} className="mt-1 w-full accent-fuchsia-500" />
          </label>
          <label className="block text-xs text-zinc-300">Horizontal position: {transform.x ?? 0}
            <input aria-label="Character horizontal position" type="range" min="-90" max="90" step="1" value={transform.x ?? 0} onChange={(event) => updateTransform({ x: Number(event.target.value) })} className="mt-1 w-full accent-fuchsia-500" />
          </label>
          <label className="block text-xs text-zinc-300">Vertical position: {transform.y ?? 0}
            <input aria-label="Character vertical position" type="range" min="-90" max="90" step="1" value={transform.y ?? 0} onChange={(event) => updateTransform({ y: Number(event.target.value) })} className="mt-1 w-full accent-fuchsia-500" />
          </label>
          <label className="block text-xs text-zinc-300">Mouth horizontal alignment: {transform.mouthX ?? 0}
            <input aria-label="Mouth horizontal alignment" type="range" min="-45" max="45" step="1" value={transform.mouthX ?? 0} onChange={(event) => updateTransform({ mouthX: Number(event.target.value) })} className="mt-1 w-full accent-fuchsia-500" />
          </label>
          <label className="block text-xs text-zinc-300">Mouth vertical alignment: {transform.mouthY ?? 0}
            <input aria-label="Mouth vertical alignment" type="range" min="-45" max="45" step="1" value={transform.mouthY ?? 0} onChange={(event) => updateTransform({ mouthY: Number(event.target.value) })} className="mt-1 w-full accent-fuchsia-500" />
          </label>
          <label className="block text-xs text-zinc-300">Mouth movement strength: {(transform.mouthScale ?? 1).toFixed(2)}×
            <input aria-label="Mouth movement strength" type="range" min="0.5" max="1.8" step="0.05" value={transform.mouthScale ?? 1} onChange={(event) => updateTransform({ mouthScale: Number(event.target.value) })} className="mt-1 w-full accent-fuchsia-500" />
          </label>
        </div>
        <button type="button" onClick={() => onChar({ artworkTransform: undefined })} className="mt-3 rounded-lg border border-white/15 px-3 py-2 text-[10px] font-semibold text-zinc-300 hover:bg-white/5">Reset framing</button>
      </div>
    </section>
  );
}
