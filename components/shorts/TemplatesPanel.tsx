"use client";
import { HISTORY_TOPICS } from "../../lib/shorts/history-templates";
import type { ScriptStyle } from "../../lib/shorts/script";

const STYLES: { id: ScriptStyle; icon: string; label: string; text: string; bg: string }[] = [
  { id: "emotional", icon: "💔", label: "Emotional", text: "Dil ko chhune wali kahani", bg: "night_city/05" },
  { id: "funny", icon: "😂", label: "Funny", text: "Hansi aur masti wala video", bg: "cartoon_landscape/04" },
  { id: "motivation", icon: "🔥", label: "Motivation", text: "Josh aur himmat badhao", bg: "sunset_mountains/08" },
  { id: "story", icon: "📖", label: "Story", text: "Ek chhoti si kahani", bg: "forest_light/06" },
];
const COVERS: Record<string, string> = { indus: "parchment_history/09", vedic: "parchment_history/02", mahajanapada: "parchment_history/13", maurya: "parchment_history/01", gupta: "parchment_history/18", buddh_jain: "parchment_history/12" };
const thumb = (k: string) => `/backgrounds/thumbs/${k.split("/")[0]}/${k.split("/")[1]}.webp`;

type Props = { topic: string; setTopic: (s: string) => void; busy: boolean; onStyle: (s: ScriptStyle) => void; onHistory: (id: string) => void; onBlank: () => void };

export default function TemplatesPanel({ topic, setTopic, busy, onStyle, onHistory, onBlank }: Props) {
  return (
    <div className="space-y-5">
      <div><p className="text-sm font-bold">🧩 Start with a template</p><p className="mt-1 text-xs text-zinc-400">Pick one and your video is ready in seconds. Edit anything after.</p></div>

      <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
        <p className="mb-3 text-[11px] font-extrabold tracking-widest text-fuchsia-300">YOUR TOPIC, YOUR STYLE</p>
        <input className="field" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Topic: exam ka pressure, dosti, paisa…" />
        <div className="mt-3 grid grid-cols-2 gap-2.5">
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
