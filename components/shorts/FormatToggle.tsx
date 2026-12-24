"use client";
import type { Aspect } from "../../lib/shorts/canvas";

/** Switch between vertical (Shorts / Reels) and horizontal (YouTube) video. */
export default function FormatToggle({ aspect, onChange, compact }: { aspect: Aspect; onChange: (a: Aspect) => void; compact?: boolean }) {
  const item = (a: Aspect, icon: string, label: string) => (
    <button key={a} type="button" onClick={() => onChange(a)} aria-pressed={aspect === a}
      className={`rounded-lg px-3 ${compact ? "py-1.5 text-[11px]" : "py-2.5 text-xs"} font-bold transition ${aspect === a ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_4px_16px_rgba(168,85,247,.4)]" : "text-zinc-400 hover:text-white"}`}>
      <span aria-hidden className="mr-1">{icon}</span>{label}
    </button>
  );
  return <div className="inline-flex gap-1 rounded-xl border border-white/10 bg-black/30 p-1" role="group" aria-label="Video format">{item("9:16", "📱", compact ? "9:16" : "9:16 Shorts")}{item("16:9", "🖥", compact ? "16:9" : "16:9 YouTube")}</div>;
}
