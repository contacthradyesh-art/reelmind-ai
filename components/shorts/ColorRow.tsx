"use client";

export const SWATCHES = ["#ffffff", "#0c0912", "#ffd23f", "#ff8a1f", "#ff4fa3", "#a855f7", "#2ee6ff", "#39ff88", "#ef4444"];

/** A row of colour dots plus a custom colour picker. `none` adds a "no colour" option. */
export default function ColorRow({ value, onChange, none, label }: { value: string; onChange: (v: string) => void; none?: boolean; label?: string }) {
  const dot = (on: boolean) => `h-7 w-7 shrink-0 rounded-full border-2 transition ${on ? "scale-110 border-fuchsia-300 ring-2 ring-fuchsia-500/40" : "border-white/25 hover:scale-105"}`;
  const custom = value !== "none" && !SWATCHES.includes(value);
  return (
    <div>
      {label && <p className="label">{label}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {none && <button type="button" title="None" onClick={() => onChange("none")} className={`${dot(value === "none")} grid place-items-center bg-transparent text-[11px] text-zinc-300`}>∅</button>}
        {SWATCHES.map((c) => <button key={c} type="button" aria-label={c} onClick={() => onChange(c)} className={dot(value === c)} style={{ background: c }} />)}
        <label className={`${dot(custom)} relative cursor-pointer overflow-hidden`} style={{ background: "conic-gradient(#ef4444,#eab308,#22c55e,#06b6d4,#8b5cf6,#ef4444)" }} title="Custom colour">
          <input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"} onChange={(e) => onChange(e.target.value)} />
        </label>
      </div>
    </div>
  );
}
