"use client";
import { useState } from "react";
import type { Aspect } from "../../lib/shorts/canvas";
import { HISTORY_TOPICS } from "../../lib/shorts/history-templates";
import FormatToggle from "./FormatToggle";
import type { ScriptStyle } from "../../lib/shorts/script";

const STYLES: { id: ScriptStyle; icon: string; label: string; text: string; bg: string }[] = [
  { id: "emotional", icon: "💔", label: "Emotional", text: "Dil ko chhune wali kahani", bg: "night_city/05" },
  { id: "funny", icon: "😂", label: "Funny", text: "Hansi aur masti wala video", bg: "cartoon_landscape/04" },
  { id: "motivation", icon: "🔥", label: "Motivation", text: "Josh aur himmat badhao", bg: "sunset_mountains/08" },
  { id: "story", icon: "📖", label: "Story", text: "Ek chhoti si kahani", bg: "forest_light/06" },
];
const COVERS: Record<string, string> = { indus: "parchment_history/09", vedic: "parchment_history/02", mahajanapada: "parchment_history/13", maurya: "parchment_history/01", gupta: "parchment_history/18", buddh_jain: "parchment_history/12" };
const thumb = (k: string) => `/backgrounds/thumbs/${k.split("/")[0]}/${k.split("/")[1]}.webp`;

export type AutoOpts = { length: "short" | "medium" | "long"; cast: "2d" | "3d"; voice: boolean; style: ScriptStyle; world: boolean };
type Props = {
  topic: string; setTopic: (s: string) => void; busy: boolean; onStyle: (s: ScriptStyle) => void; onHistory: (id: string) => void; onBlank: () => void;
  aspect: Aspect; onAspect: (a: Aspect) => void; onAuto: (o: AutoOpts) => void; autoBusy: boolean; autoLog: string[];
};
const LENGTHS = [{ id: "short", label: "⚡ Short", sub: "~45 sec · 6 scenes" }, { id: "medium", label: "🎬 Medium", sub: "~2 min · 16 scenes" }, { id: "long", label: "📺 Long", sub: "~4 min · 30 scenes" }] as const;

export default function TemplatesPanel({ topic, setTopic, busy, onStyle, onHistory, onBlank, aspect, onAspect, onAuto, autoBusy, autoLog }: Props) {
  const [o, setO] = useState<AutoOpts>({ length: "short", cast: "3d", voice: true, style: "story", world: true });
  const opt = (on: boolean) => `rounded-xl border px-3 py-2.5 text-left text-[11px] font-bold transition ${on ? "border-fuchsia-300 bg-fuchsia-500/20" : "border-white/15 text-zinc-300 hover:bg-white/5"}`;
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-fuchsia-300/40 bg-gradient-to-br from-violet-600/25 via-fuchsia-600/15 to-transparent p-4">
        <p className="text-[11px] font-extrabold tracking-widest text-fuchsia-200">🚀 TOPIC SE POORI VIDEO (AUTO)</p>
        <p className="mt-1 text-[11px] leading-5 text-zinc-300">Sirf topic likho. Script, scenes, backgrounds, characters, Hindi voice aur captions sab apne aap ban jaate hain.</p>
        <input className="field mt-3" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Topic: hum sapne kyu dekhte hain?" disabled={autoBusy} />
        <div className="mt-3 space-y-3">
          <div><p className="label">FORMAT</p><FormatToggle aspect={aspect} onChange={onAspect} /></div>
          <div><p className="label">LENGTH</p><div className="grid grid-cols-3 gap-2">{LENGTHS.map((l) => <button key={l.id} type="button" onClick={() => setO({ ...o, length: l.id })} className={opt(o.length === l.id)}>{l.label}<span className="mt-0.5 block text-[9px] font-medium text-zinc-400">{l.sub}</span></button>)}</div></div>
          <div className="grid grid-cols-2 gap-2">
            <div><p className="label">CHARACTERS</p><div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setO({ ...o, cast: "2d" })} className={opt(o.cast === "2d")}>🎨 2D</button><button type="button" onClick={() => setO({ ...o, cast: "3d" })} className={opt(o.cast === "3d")}>🧊 3D</button></div></div>
            <div><p className="label">STYLE</p><select className="field !py-2.5" value={o.style} onChange={(e) => setO({ ...o, style: e.target.value as ScriptStyle })}><option value="story">Story / Explainer</option><option value="history">History (exam)</option><option value="motivation">Motivation</option><option value="emotional">Emotional</option><option value="funny">Funny</option></select></div>
          </div>
          {o.cast === "3d" && <label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={o.world} onChange={(e) => setO({ ...o, world: e.target.checked })} /> 🏠 3D set, camera aur transitions bhi lagao</label>}
          <label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={o.voice} onChange={(e) => setO({ ...o, voice: e.target.checked })} /> 🎙 AI Hindi voice-over bhi banao</label>
          <button type="button" disabled={autoBusy || !topic.trim()} onClick={() => onAuto(o)} className="gradient-button w-full rounded-2xl px-4 py-3.5 text-sm font-extrabold disabled:opacity-50">{autoBusy ? "Ban raha hai…" : "🚀 Poori video banao"}</button>
        </div>
        {autoLog.length > 0 && <ul className="mt-3 space-y-1 rounded-xl bg-black/30 p-3 text-[11px] text-zinc-200">{autoLog.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      </div>
      <div><p className="text-sm font-bold">🧩 Start with a template</p><p className="mt-1 text-xs text-zinc-400">Pick one and your video is ready in seconds. Edit anything after.</p></div>

      <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
        <p className="mb-3 text-[11px] font-extrabold tracking-widest text-fuchsia-300">SIRF SCRIPT (upar wala topic use hoga)</p>
        <div className="grid grid-cols-2 gap-2.5">
          {STYLES.map((s) => (
            <button key={s.id} type="button" disabled={busy} onClick={() => onStyle(s.id)} className="group relative overflow-hidden rounded-2xl border border-white/10 text-left transition hover:border-fuchsia-300/60 disabled:opacity-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumb(s.bg)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-60 transition duration-500 group-hover:scale-110" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
              <span className="relative block px-3 pb-3 pt-14"><span className="text-xl">{s.icon}</span><span className="block text-sm font-extrabold">{s.label}</span><span className="block text-[10px] leading-4 text-zinc-300">{s.text}</span></span>
            </button>
          ))}
        </div>
        {busy && <p className="mt-3 text-xs text-fuchsia-200">Soch raha hu… script ban rahi hai.</p>}
      </div>

      <div className="rounded-2xl border border-amber-300/20 bg-amber-500/[.04] p-4">
        <p className="mb-3 text-[11px] font-extrabold tracking-widest text-amber-200">📜 ANCIENT HISTORY (HINDI, EXAM PREP)</p>
        <div className="grid grid-cols-2 gap-2.5">
          {HISTORY_TOPICS.map((t) => (
            <button key={t.id} type="button" onClick={() => onHistory(t.id)} className="group relative overflow-hidden rounded-2xl border border-white/10 text-left transition hover:border-amber-300/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumb(COVERS[t.id] ?? "parchment_history/04")} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-70 transition duration-500 group-hover:scale-110" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
              <span className="relative block px-3 pb-3 pt-16"><span className="block text-[13px] font-extrabold leading-tight">{t.title}</span><span className="text-[10px] text-amber-100/80">{t.scenes.length} scenes</span></span>
            </button>
          ))}
        </div>
      </div>

      <button type="button" onClick={onBlank} className="w-full rounded-2xl border border-dashed border-white/25 px-4 py-4 text-sm font-bold text-zinc-300 transition hover:border-fuchsia-300 hover:bg-white/5">＋ Start from a blank video</button>
    </div>
  );
}
