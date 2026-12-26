"use client";
import { useEffect, useRef } from "react";
import { PROP_KINDS, SETS, drawSetThumb, type Light3D, type SetId } from "../../lib/shorts/world3d";
import type { Scene } from "../../lib/shorts/types";

type Props = { scene: Scene; index: number; total: number; onScene: (p: Partial<Scene>) => void; onAll: (p: Partial<Scene>) => void; castIs3D: boolean; onMake3D: () => void };

const LIGHTS: { id: Light3D; label: string; icon: string }[] = [{ id: "day", label: "Din", icon: "☀️" }, { id: "evening", label: "Shaam", icon: "🌇" }, { id: "night", label: "Raat", icon: "🌙" }];
const CAMS: { id: Scene["camera"]; label: string }[] = [{ id: "static", label: "Static" }, { id: "push", label: "Push in" }, { id: "pull", label: "Pull out" }, { id: "pan", label: "Pan" }, { id: "orbit", label: "Orbit" }, { id: "crane", label: "Crane up" }];
const SHOTS = [{ id: "wide", label: "Wide" }, { id: "medium", label: "Medium" }, { id: "close", label: "Close-up" }] as const;
const MOVES = [{ id: "stay", label: "Khada" }, { id: "walk-in", label: "Chal kar aaye" }, { id: "walk-across", label: "Cross kare" }, { id: "walk-out", label: "Chal kar jaye" }, { id: "approach", label: "Paas aaye" }] as const;
const TRANS = [{ id: "none", label: "None" }, { id: "fade", label: "Fade" }, { id: "slide", label: "Slide" }, { id: "zoom", label: "Zoom" }, { id: "wipe", label: "Wipe" }, { id: "flash", label: "Flash" }] as const;

function SetThumb({ set, light }: { set: SetId; light: Light3D }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current?.getContext("2d"); if (c) drawSetThumb(c, set, light, 120, 160); }, [set, light]);
  return <canvas ref={ref} width={120} height={160} className="block aspect-[3/4] w-full" />;
}

const Box = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><p className="mb-3 text-[11px] font-extrabold tracking-widest text-fuchsia-300">{title}</p>{children}</div>
);

export default function WorldPanel({ scene, index, total, onScene, onAll, castIs3D, onMake3D }: Props) {
  const on = !!scene.set3d, light = scene.light3d ?? "day";
  const btn = (a: boolean) => `rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${a ? "border-fuchsia-300 bg-fuchsia-500/20" : "border-white/15 text-zinc-300 hover:bg-white/5"}`;
  const range = "mt-1 w-full accent-fuchsia-500";
  const props = scene.props3d ?? [];
  const patchProp = (id: string, p: Partial<(typeof props)[number]>) => onScene({ props3d: props.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-fuchsia-300/30 bg-gradient-to-br from-violet-600/20 to-fuchsia-600/10 p-4">
        <p className="text-sm font-bold">🏠 3D Set (scene {index + 1}/{total})</p>
        <p className="mt-1 text-[11px] leading-5 text-zinc-300">Asli 3D kamra ya jagah, jisme characters khade hote hain, chalte hain, aur camera ghoomta hai. Characters ko <b>🧊 Real 3D</b> par rakho (Characters tab) taaki wo set ke andar dikhein.</p>
        {!castIs3D && on && <p className="mt-2 rounded-lg bg-amber-500/15 px-3 py-2 text-[11px] text-amber-100">Abhi characters 2D hain, isliye wo set ke upar chipke dikhte hain. Real 3D me wo set ke andar chalenge.</p>}
        {!castIs3D && on && <button type="button" onClick={onMake3D} className="mt-2 w-full rounded-xl bg-fuchsia-600 px-3 py-2 text-xs font-bold">🧊 Sab characters ko 3D banao</button>}
      </div>

      <Box title="SET CHUNO">
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={() => onScene({ set3d: undefined })} className={`${btn(!on)} flex aspect-[3/4] flex-col items-center justify-center gap-1`}><span className="text-2xl">🖼</span>Flat background</button>
          {SETS.map((s) => (
            <button key={s.id} type="button" onClick={() => onScene({ set3d: s.id })} className={`relative overflow-hidden rounded-xl border transition ${scene.set3d === s.id ? "border-fuchsia-300 ring-2 ring-fuchsia-500/40" : "border-white/10 hover:border-white/40"}`}>
              <SetThumb set={s.id} light={light} />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2 pb-1.5 pt-5 text-left text-[10px] font-bold">{s.icon} {s.label}</span>
            </button>
          ))}
        </div>
        <button type="button" disabled={!on} onClick={() => onAll({ set3d: scene.set3d, light3d: scene.light3d })} className="btn-ghost mt-3 rounded-xl px-4 py-2 text-[11px] font-semibold disabled:opacity-40">Ye set sab scenes me lagao</button>
      </Box>

      {on && (<>
        <Box title="TIME OF DAY">
          <div className="grid grid-cols-3 gap-2">{LIGHTS.map((l) => <button key={l.id} type="button" onClick={() => onScene({ light3d: l.id })} className={btn(light === l.id)}>{l.icon} {l.label}</button>)}</div>
        </Box>
      </>)}

        <Box title="CAMERA">
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">{CAMS.map((c) => <button key={c.id} type="button" onClick={() => onScene({ camera: c.id })} className={btn(scene.camera === c.id)}>{c.label}</button>)}</div>
            <div><p className="label">SHOT</p><div className="grid grid-cols-3 gap-2">{SHOTS.map((s) => <button key={s.id} type="button" onClick={() => onScene({ shot3d: s.id })} className={btn((scene.shot3d ?? "medium") === s.id)}>{s.label}</button>)}</div></div>
          </div>
        </Box>

        <Box title="SPEAKER KI CHAAL">
          <div className="grid grid-cols-2 gap-2">{MOVES.map((m) => <button key={m.id} type="button" onClick={() => onScene({ move3d: m.id })} className={btn((scene.move3d ?? "stay") === m.id)}>{m.label}</button>)}</div>
          <p className="mt-2 text-[10px] text-zinc-500">Chalte waqt character apne aap walking pose me aata hai, aur pahunch kar baat karta hai.</p>
        </Box>

      {on && (<>
        <Box title={`PROPS (${props.length})`}>
          <div className="grid grid-cols-4 gap-2">
            {PROP_KINDS.map((k) => (
              <button key={k.id} type="button" onClick={() => onScene({ props3d: [...props, { id: Math.random().toString(36).slice(2, 8), kind: k.id, x: props.length % 2 ? 4.2 : -4.2, z: -1.5, rot: 0, s: 1 }] })} className="rounded-xl border border-white/10 bg-white/[.03] py-2.5 text-center text-[10px] font-semibold transition hover:border-fuchsia-300/50"><span className="block text-xl">{k.icon}</span>{k.label}</button>
            ))}
          </div>
          <div className="mt-3 space-y-2.5">
            {props.map((p) => (
              <div key={p.id} className="rounded-xl border border-white/10 p-3">
                <div className="flex items-center justify-between"><span className="text-xs font-bold">{PROP_KINDS.find((k) => k.id === p.kind)?.icon} {PROP_KINDS.find((k) => k.id === p.kind)?.label}</span><button type="button" onClick={() => onScene({ props3d: props.filter((x) => x.id !== p.id) })} className="rounded-md border border-white/15 px-2 py-1 text-[11px] text-red-300">🗑</button></div>
                <label className="mt-2 block text-[11px] text-zinc-300">Left ↔ Right: {p.x.toFixed(1)}<input type="range" min={-8} max={8} step={0.1} value={p.x} onChange={(e) => patchProp(p.id, { x: Number(e.target.value) })} className={range} /></label>
                <label className="block text-[11px] text-zinc-300">Door ↔ Paas: {p.z.toFixed(1)}<input type="range" min={-6} max={3} step={0.1} value={p.z} onChange={(e) => patchProp(p.id, { z: Number(e.target.value) })} className={range} /></label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-[11px] text-zinc-300">Size: {p.s.toFixed(1)}<input type="range" min={0.4} max={2.5} step={0.1} value={p.s} onChange={(e) => patchProp(p.id, { s: Number(e.target.value) })} className={range} /></label>
                  <label className="block text-[11px] text-zinc-300">Ghumao: {Math.round(p.rot)}°<input type="range" min={-180} max={180} step={5} value={p.rot} onChange={(e) => patchProp(p.id, { rot: Number(e.target.value) })} className={range} /></label>
                </div>
              </div>
            ))}
          </div>
        </Box>
      </>)}

      <Box title="TRANSITION (is scene ke shuru me)">
        <div className="grid grid-cols-3 gap-2">{TRANS.map((t) => <button key={t.id} type="button" disabled={index === 0} onClick={() => onScene({ transition: t.id })} className={`${btn((scene.transition ?? "none") === t.id)} disabled:opacity-40`}>{t.label}</button>)}</div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => onAll({ transition: scene.transition ?? "fade" })} className="btn-ghost rounded-xl px-4 py-2 text-[11px] font-semibold">Ye transition sab scenes me lagao</button>
        </div>
        {index === 0 && <p className="mt-2 text-[10px] text-zinc-500">Pehle scene se pehle koi scene nahi hota, isliye transition 2nd scene se lagta hai.</p>}
      </Box>
    </div>
  );
}
