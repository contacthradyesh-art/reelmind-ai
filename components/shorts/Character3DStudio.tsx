"use client";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_MODEL3D, POSES_3D, drawCharacter3D, is3DSupported, modelOf, type Pose3D } from "../../lib/shorts/char3d";
import { HAIR_STYLES, type Character, type Mood, type Scene } from "../../lib/shorts/types";
import ColorRow from "./ColorRow";

const MOODS: { id: Mood; label: string }[] = [{ id: "calm", label: "😐 Calm" }, { id: "happy", label: "😊 Happy" }, { id: "sad", label: "😢 Sad" }, { id: "angry", label: "😠 Angry" }, { id: "surprised", label: "😮 Surprised" }];
const OUTFITS = [{ id: "tee", label: "T-shirt" }, { id: "jacket", label: "Jacket" }, { id: "traditional", label: "Kurta" }, { id: "uniform", label: "Uniform" }, { id: "dress", label: "Dress" }, { id: "armor", label: "Armor" }] as const;
const ACCS = [{ id: "none", label: "None" }, { id: "headband", label: "Headband" }, { id: "earrings", label: "Earrings" }, { id: "scarf", label: "Scarf" }, { id: "crown", label: "Crown" }, { id: "mask", label: "Mask" }] as const;
const SKINS = ["#ffe0c8", "#f7cfae", "#e6b189", "#c98d5f", "#9a6035", "#6a4026"];
const SHOTS = [{ id: "wide", label: "Wide" }, { id: "medium", label: "Medium" }, { id: "close", label: "Close-up" }] as const;

type Props = {
  character: Character; scene: Scene;
  onChar: (patch: Partial<Character>) => void; onLook: (patch: Partial<Character["look"]>) => void; onScene: (patch: Partial<Scene>) => void;
};

const Box = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><p className="mb-3 text-[11px] font-extrabold tracking-widest text-fuchsia-300">{title}</p>{children}</div>
);

export default function Character3DStudio({ character, scene, onChar, onLook, onScene }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const view = useRef({ yaw: 18, pitch: 0, zoom: 1, drag: false, auto: true, lx: 0, ly: 0 });
  const live = useRef({ character, mood: "happy" as Mood, talk: false, pose: character.defaultPose ?? ("idle" as Pose3D) });
  const [mood, setMood] = useState<Mood>("happy");
  const [talk, setTalk] = useState(false);
  const [auto, setAuto] = useState(true);
  const [pose, setPose] = useState<Pose3D>(character.defaultPose ?? "idle");
  const supported = typeof window === "undefined" ? true : is3DSupported();
  const m = modelOf(character); const L = character.look;

  useEffect(() => { live.current = { character, mood, talk, pose }; }, [character, mood, talk, pose]);
  useEffect(() => { setPose(character.defaultPose ?? "idle"); }, [character.id, character.defaultPose]);
  useEffect(() => { view.current.auto = auto; }, [auto]);

  useEffect(() => {
    const cv = ref.current, ctx = cv?.getContext("2d"); if (!cv || !ctx) return;
    let raf = 0; const t0 = performance.now();
    const tick = (now: number) => {
      const v = view.current, st = live.current, t = (now - t0) / 1000;
      if (v.auto && !v.drag) v.yaw = 18 + Math.sin(t * 0.6) * 38;
      const w = cv.width, h = cv.height;
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#4b3a86"); g.addColorStop(0.62, "#2a2052"); g.addColorStop(1, "#171230"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,.05)"; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.9, w * 0.42, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
      const mouth = st.talk ? Math.max(0, Math.sin(t * 13)) * 0.7 + 0.15 : 0;
      drawCharacter3D(ctx, st.character, { t, pose: st.pose, mood: st.mood, talking: st.talk, mouth, look: 0, yaw: v.yaw, pitch: v.pitch }, w / 2, h * 0.9, w / 600, { zoom: v.zoom, shadow: false });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const down = (e: React.PointerEvent) => { const v = view.current; v.drag = true; v.auto = false; setAuto(false); v.lx = e.clientX; v.ly = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const move = (e: React.PointerEvent) => { const v = view.current; if (!v.drag) return; v.yaw += (e.clientX - v.lx) * 0.6; v.pitch = Math.max(-0.35, Math.min(0.35, v.pitch + (e.clientY - v.ly) * 0.004)); v.lx = e.clientX; v.ly = e.clientY; };
  const up = () => { view.current.drag = false; };
  const wheel = (e: React.WheelEvent) => { const v = view.current; v.zoom = Math.max(0.7, Math.min(2.2, v.zoom * (e.deltaY > 0 ? 0.94 : 1.06))); };
  const setModel = (patch: Partial<typeof DEFAULT_MODEL3D>) => onChar({ model3d: { ...(character.model3d ?? {}), ...patch } });
  const choose = (p: Pose3D) => { setPose(p); onChar({ defaultPose: p }); };
  const randomize = () => {
    const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
    onLook({ skin: pick(SKINS), hair: pick(["#211813", "#171717", "#70452b", "#b7b7b7", "#9333ea", "#db2777", "#d4a017"]), outfit: pick(["#2563eb", "#16a34a", "#dc2626", "#f59e0b", "#7c3aed", "#0ea5e9", "#f8fafc", "#111827"]), accent: pick(["#ffd23f", "#39ff88", "#ff4fa3", "#2ee6ff", "#ff8a1f"]), hairStyle: pick(HAIR_STYLES), outfitStyle: pick(OUTFITS).id, glasses: Math.random() > 0.65 });
    setModel({ height: 0.9 + Math.random() * 0.22, head: 0.85 + Math.random() * 0.4, build: 0.85 + Math.random() * 0.4 });
  };
  const btn = (on: boolean) => `rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${on ? "border-fuchsia-300 bg-fuchsia-500/20" : "border-white/15 text-zinc-300 hover:bg-white/5"}`;
  const range = "mt-1 w-full accent-fuchsia-500";

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-fuchsia-300/30 bg-gradient-to-br from-violet-600/20 to-fuchsia-600/10 p-4">
        <p className="text-sm font-bold">🧊 Real 3D — {character.name}</p>
        <p className="mt-1 text-[11px] leading-5 text-zinc-300">Poora 3D body: sir, baal, kapde, haath-pair. <b>Preview ko khinch kar</b> ghumao, pinch ya wheel se zoom karo. Poses, expressions aur lip-sync video me bhi aise hi chalte hain.</p>
      </div>
      {!supported && <p className="rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-xs text-red-200">Is browser me WebGL (3D) available nahi hai, isliye 3D characters 2D jaise dikhenge. Chrome ya Edge update karke dekho.</p>}

      <div className="relative mx-auto w-full max-w-[360px] overflow-hidden rounded-3xl border border-white/10 bg-black shadow-2xl">
        <canvas ref={ref} width={360} height={540} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel} className="block aspect-[2/3] w-full cursor-grab touch-none active:cursor-grabbing" />
        <div className="absolute left-2 top-2 flex gap-1.5">
          <button type="button" onClick={() => { const v = view.current; v.auto = !v.auto; setAuto(v.auto); }} className="rounded-full bg-black/60 px-3 py-1.5 text-[10px] font-bold backdrop-blur">{auto ? "⏸ Turntable" : "▶ Turntable"}</button>
          <button type="button" onClick={() => { const v = view.current; v.yaw = 0; v.pitch = 0; v.zoom = 1; v.auto = false; setAuto(false); }} className="rounded-full bg-black/60 px-3 py-1.5 text-[10px] font-bold backdrop-blur">Front</button>
        </div>
        <button type="button" onClick={() => setTalk((v) => !v)} className={`absolute right-2 top-2 rounded-full px-3 py-1.5 text-[10px] font-bold backdrop-blur ${talk ? "bg-fuchsia-600" : "bg-black/60"}`}>{talk ? "🔊 Talking" : "🎙 Test lip-sync"}</button>
      </div>

      <Box title="POSE">
        <div className="grid grid-cols-3 gap-2">{POSES_3D.map((p) => <button key={p.id} type="button" onClick={() => choose(p.id)} className={btn(pose === p.id)}><span className="mr-1">{p.icon}</span>{p.label}</button>)}</div>
        <p className="mt-2 text-[10px] text-zinc-500">Ye character ka default pose hai. Kisi ek scene ke liye alag pose neeche &ldquo;Scene direction&rdquo; me chuno.</p>
      </Box>

      <Box title="EXPRESSION (preview)">
        <div className="flex flex-wrap gap-2">{MOODS.map((x) => <button key={x.id} type="button" onClick={() => setMood(x.id)} className={btn(mood === x.id)}>{x.label}</button>)}</div>
        <p className="mt-2 text-[10px] text-zinc-500">Video me expression scene ke Mood se aata hai (Script tab).</p>
      </Box>

      <Box title="SCENE DIRECTION (current scene)">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] font-bold text-zinc-400">SPEAKER POSE<select className="field mt-1" value={scene.pose3d ?? ""} onChange={(e) => onScene({ pose3d: e.target.value || undefined })}><option value="">Default</option>{POSES_3D.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
            <label className="text-[10px] font-bold text-zinc-400">LISTENER POSE<select className="field mt-1" value={scene.listenerPose3d ?? ""} onChange={(e) => onScene({ listenerPose3d: e.target.value || undefined })}><option value="">Default</option>{POSES_3D.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          </div>
          <div><p className="label">CAMERA SHOT</p><div className="grid grid-cols-3 gap-2">{SHOTS.map((s) => <button key={s.id} type="button" onClick={() => onScene({ shot3d: s.id })} className={btn((scene.shot3d ?? "medium") === s.id)}>{s.label}</button>)}</div></div>
          <label className="block text-xs text-zinc-300">Character ka angle: {scene.angle3d ?? 0}°<input type="range" min={-60} max={60} value={scene.angle3d ?? 0} onChange={(e) => onScene({ angle3d: Number(e.target.value) })} className={range} /></label>
        </div>
      </Box>

      <Box title="BODY">
        <div className="space-y-3">
          <label className="block text-xs text-zinc-300">Height: {m.height.toFixed(2)}<input type="range" min={0.85} max={1.15} step={0.01} value={m.height} onChange={(e) => setModel({ height: Number(e.target.value) })} className={range} /></label>
          <label className="block text-xs text-zinc-300">Sir ka size: {m.head.toFixed(2)}<input type="range" min={0.8} max={1.3} step={0.01} value={m.head} onChange={(e) => setModel({ head: Number(e.target.value) })} className={range} /></label>
          <label className="block text-xs text-zinc-300">Body build: {m.build.toFixed(2)}<input type="range" min={0.8} max={1.3} step={0.01} value={m.build} onChange={(e) => setModel({ build: Number(e.target.value) })} className={range} /></label>
          <div className="flex gap-2"><button type="button" onClick={randomize} className="gradient-button rounded-xl px-4 py-2 text-xs font-bold">🎲 Randomize</button><button type="button" onClick={() => onChar({ model3d: undefined })} className="btn-ghost rounded-xl px-4 py-2 text-xs font-semibold">Reset body</button></div>
        </div>
      </Box>

      <Box title="LOOK">
        <div className="space-y-4">
          <div><p className="label">SKIN</p><div className="flex gap-2">{SKINS.map((c) => <button key={c} type="button" aria-label={c} onClick={() => onLook({ skin: c })} className={`h-8 w-8 rounded-full border-2 ${L.skin === c ? "scale-110 border-fuchsia-300" : "border-white/25"}`} style={{ background: c }} />)}</div></div>
          <div><p className="label">HAIR STYLE</p><div className="grid grid-cols-3 gap-2">{HAIR_STYLES.map((h) => <button key={h} type="button" onClick={() => onLook({ hairStyle: h })} className={`${btn(L.hairStyle === h)} capitalize`}>{h}</button>)}</div></div>
          <ColorRow label="HAIR COLOUR" value={L.hair} onChange={(v) => onLook({ hair: v })} />
          <div><p className="label">OUTFIT</p><div className="grid grid-cols-3 gap-2">{OUTFITS.map((o) => <button key={o.id} type="button" onClick={() => onLook({ outfitStyle: o.id })} className={btn((L.outfitStyle ?? "tee") === o.id)}>{o.label}</button>)}</div></div>
          <ColorRow label="OUTFIT COLOUR" value={L.outfit} onChange={(v) => onLook({ outfit: v })} />
          <ColorRow label="ACCENT (tie, belt, cap, crown)" value={L.accent} onChange={(v) => onLook({ accent: v })} />
          <ColorRow label="EYE COLOUR" value={m.eye} onChange={(v) => setModel({ eye: v })} />
          <ColorRow label="PANTS (auto = matches outfit)" value={m.pants === "auto" ? "#2c3550" : m.pants} onChange={(v) => setModel({ pants: v })} />
          <ColorRow label="SHOES" value={m.shoe} onChange={(v) => setModel({ shoe: v })} />
          <div><p className="label">ACCESSORY</p><div className="grid grid-cols-3 gap-2">{ACCS.map((a) => <button key={a.id} type="button" onClick={() => onLook({ accessory: a.id })} className={btn((L.accessory ?? "none") === a.id)}>{a.label}</button>)}</div></div>
          <label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={!!L.glasses} onChange={(e) => onLook({ glasses: e.target.checked })} /> 👓 Glasses</label>
        </div>
      </Box>
    </div>
  );
}
