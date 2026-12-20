"use client";
import { useEffect, useRef, useState } from "react";
import { CAPTION_COLORS, CAPTION_FONTS, CAPTION_LOOKS, CAPTION_STYLES, DEFAULT_CAPTION, drawCaption, ensureCaptionFont, type CaptionConfig, type CaptionPos, type CaptionSize } from "../../lib/shorts/captions";

const SAMPLE = "Ye hai aapka naya caption";
const SWATCHES = ["#ffffff", "#ffd23f", "#ff8a1f", "#ff4fa3", "#a855f7", "#2ee6ff", "#39ff88", "#0c0912"];

function paintBg(ctx: CanvasRenderingContext2D, withPanel: boolean) {
  const g = ctx.createLinearGradient(0, 0, 0, 1920); g.addColorStop(0, "#1b1730"); g.addColorStop(1, "#4a2d7a");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
  if (withPanel) { ctx.fillStyle = "rgba(8,6,16,.97)"; ctx.fillRect(0, 1620, 1080, 300); }
}

function Thumb({ cfg, label, on, tick, onPick }: { cfg: CaptionConfig; label: string; on: boolean; tick: number; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d"); if (!ctx) return;
    ctx.setTransform(0.2, 0, 0, 0.2, 0, 0); paintBg(ctx, false);
    drawCaption(ctx, SAMPLE, 0.5, "#a855f7", 1620, { ...cfg, pos: "middle", offX: 0, offY: 0 });
  }, [cfg, tick]);
  return (
    <button type="button" onClick={onPick} className={`overflow-hidden rounded-xl border text-left transition ${on ? "border-fuchsia-300 ring-2 ring-fuchsia-500/40" : "border-white/10 hover:border-white/40"}`}>
      <canvas ref={ref} width={216} height={384} className="block aspect-[9/16] w-full" />
      <span className="block truncate px-2 py-1.5 text-[11px] font-bold">{label}</span>
    </button>
  );
}

function Swatches({ value, onChange, auto, none, label }: { value: string; onChange: (v: string) => void; auto?: string; none?: boolean; label: string }) {
  const chip = (on: boolean) => `h-8 w-8 rounded-full border-2 ${on ? "border-fuchsia-300 ring-2 ring-fuchsia-500/40" : "border-white/25"}`;
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex flex-wrap items-center gap-2">
        {auto && <button type="button" onClick={() => onChange("auto")} className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold ${value === "auto" ? "border-fuchsia-300 bg-fuchsia-500/20" : "border-white/15 text-zinc-300"}`}>{auto}</button>}
        {none && <button type="button" onClick={() => onChange("none")} title="Koi nahi" className={`${chip(value === "none")} flex items-center justify-center text-xs text-zinc-300`}>∅</button>}
        {SWATCHES.map((c) => <button key={c} type="button" aria-label={c} onClick={() => onChange(c)} className={chip(value === c)} style={{ background: c }} />)}
        <label className={`${chip(!["auto", "none", ...SWATCHES].includes(value))} relative cursor-pointer overflow-hidden`} style={{ background: "conic-gradient(#ef4444,#eab308,#22c55e,#06b6d4,#8b5cf6,#ef4444)" }} title="Apna rang">
          <input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"} onChange={(e) => onChange(e.target.value)} />
        </label>
      </div>
    </div>
  );
}

function LivePreview({ cfg, text }: { cfg: CaptionConfig; text: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cfgRef = useRef(cfg); cfgRef.current = cfg;
  const textRef = useRef(text); textRef.current = text;
  useEffect(() => {
    const ctx = ref.current?.getContext("2d"); if (!ctx) return;
    let raf = 0; const start = performance.now();
    const tick = (now: number) => {
      const dur = Math.max(2500, Math.min(7000, textRef.current.split(/\s+/).length * 420));
      const p = ((now - start) % (dur + 600)) / dur;
      ctx.setTransform(0.25, 0, 0, 0.25, 0, 0); paintBg(ctx, true);
      drawCaption(ctx, textRef.current || SAMPLE, Math.min(1, p), "#a855f7", 1620, cfgRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} width={270} height={480} className="mx-auto block w-[200px] rounded-xl border border-white/10" />;
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><p className="mb-3 text-[11px] font-extrabold tracking-widest text-fuchsia-300">{title}</p>{children}</div>
);

export default function CaptionPicker({ cfg, setCfg, sampleText }: { cfg: CaptionConfig; setCfg: (c: CaptionConfig) => void; sampleText: string }) {
  const [tick, setTick] = useState(0);
  useEffect(() => { void Promise.all(CAPTION_FONTS.map((f) => ensureCaptionFont(f.id))).then(() => setTick((n) => n + 1)); }, []);
  const set = (patch: Partial<CaptionConfig>) => { setCfg({ ...cfg, ...patch }); if (patch.font) void ensureCaptionFont(patch.font).then(() => setTick((n) => n + 1)); };
  const btn = (on: boolean) => `rounded-lg border px-3 py-2 text-[11px] font-bold ${on ? "border-fuchsia-300 bg-fuchsia-500/20" : "border-white/15 text-zinc-300"}`;
  const hint = CAPTION_STYLES.find((s) => s.id === cfg.style)?.hint;
  const moved = cfg.offX !== 0 || cfg.offY !== 0;
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_220px]">
      <div className="space-y-4">
        <div className="rounded-xl border border-fuchsia-300/30 bg-fuchsia-500/10 px-4 py-3 text-xs text-fuchsia-100">✋ Seedha video preview me caption ko <b>ungli ya mouse se khinch kar</b> kahin bhi rakh sakte ho. Beech me aate hi guide line dikhegi.</div>

        <Section title="READY LOOKS">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {CAPTION_LOOKS.map((l) => <Thumb key={l.id} cfg={{ ...DEFAULT_CAPTION, ...l.cfg }} label={l.label} tick={tick} on={false} onPick={() => { setCfg({ ...DEFAULT_CAPTION, ...l.cfg }); if (l.cfg.font) void ensureCaptionFont(l.cfg.font).then(() => setTick((n) => n + 1)); }} />)}
          </div>
        </Section>

        <Section title={`ANIMATION STYLE (${CAPTION_STYLES.length})`}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
            {CAPTION_STYLES.map((s) => <Thumb key={s.id} cfg={{ ...cfg, style: s.id }} label={s.label} tick={tick} on={cfg.style === s.id} onPick={() => set({ style: s.id })} />)}
          </div>
          {hint && <p className="mt-2 text-[11px] text-zinc-400">{hint}</p>}
        </Section>

        <Section title="FONT">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {CAPTION_FONTS.map((f) => (
              <button key={f.id} type="button" onClick={() => set({ font: f.id })} className={`rounded-xl border px-2 py-3 text-center ${cfg.font === f.id ? "border-fuchsia-300 bg-fuchsia-500/20" : "border-white/15"}`}>
                <span className="block text-xl leading-tight" style={{ fontFamily: `${f.css}, "Noto Sans Devanagari", sans-serif`, fontWeight: f.weight }}>Aa कख</span>
                <span className="mt-1 block truncate text-[10px] text-zinc-400">{f.label}{f.hindi ? " · हिंदी" : ""}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="TEXT AUR RANG">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {([["s", "Chhota"], ["m", "Medium"], ["l", "Bada"]] as [CaptionSize, string][]).map(([id, l]) => <button key={id} type="button" onClick={() => set({ size: id })} className={btn(cfg.size === id)}>{l}</button>)}
              <label className="ml-2 flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={cfg.upper} onChange={(e) => set({ upper: e.target.checked })} /> BADE AKSHAR</label>
              <label className="flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={cfg.shadow} onChange={(e) => set({ shadow: e.target.checked })} /> Shadow</label>
            </div>
            <div>
              <p className="label">HIGHLIGHT RANG (bolte hue word ka)</p>
              <div className="flex flex-wrap gap-2">
                {CAPTION_COLORS.map((c) => <button key={c.id} type="button" title={c.label} onClick={() => set({ color: c.id })} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${cfg.color === c.id ? "border-fuchsia-300 bg-fuchsia-500/20" : "border-white/15 text-zinc-300"}`}>
                  <span className="inline-block h-3.5 w-3.5 rounded-full border border-white/30" style={{ background: c.id === "auto" ? "conic-gradient(#ec4899,#8b5cf6,#38bdf8,#ec4899)" : c.id }} />{c.label}
                </button>)}
              </div>
            </div>
            <Swatches label="TEXT KA RANG" value={cfg.textColor} onChange={(v) => set({ textColor: v })} auto="Auto" />
            <Swatches label="OUTLINE KA RANG" value={cfg.strokeColor} onChange={(v) => set({ strokeColor: v })} auto="Auto" />
            <Swatches label="BACKGROUND PATTI" value={cfg.bgColor} onChange={(v) => set({ bgColor: v })} none />
            <label className="block text-xs text-zinc-300">Outline motai: {cfg.strokeScale.toFixed(1)}x
              <input type="range" min={0} max={2} step={0.1} value={cfg.strokeScale} onChange={(e) => set({ strokeScale: Number(e.target.value) })} className="mt-1 w-full accent-fuchsia-500" /></label>
            <label className="block text-xs text-zinc-300">Akshar ke beech gap: {cfg.tracking}px
              <input type="range" min={0} max={12} step={1} value={cfg.tracking} onChange={(e) => set({ tracking: Number(e.target.value) })} className="mt-1 w-full accent-fuchsia-500" /></label>
          </div>
        </Section>

        <Section title="JAGAH">
          <div className="flex flex-wrap gap-2">
            {([["panel", "Neeche (panel)"], ["lower", "Neeche-beech"], ["middle", "Beech me"], ["top", "Upar"]] as [CaptionPos, string][]).map(([id, l]) => <button key={id} type="button" onClick={() => set({ pos: id, offX: 0, offY: 0 })} className={btn(cfg.pos === id)}>{l}</button>)}
            {moved && <button type="button" onClick={() => set({ offX: 0, offY: 0 })} className="rounded-lg border border-amber-300/40 px-3 py-2 text-[11px] font-bold text-amber-200">↺ Position reset</button>}
          </div>
        </Section>
      </div>
      <div className="hidden lg:sticky lg:top-4 lg:block lg:h-fit">
        <p className="label text-center">LIVE PREVIEW</p>
        <LivePreview cfg={cfg} text={sampleText} />
        <p className="mt-2 text-center text-[10px] text-zinc-500">Ye wahi caption hai jo preview aur export me aayegi.</p>
      </div>
    </div>
  );
}
