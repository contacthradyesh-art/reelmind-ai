"use client";
import { useRef, useState } from "react";
import { detectBoundaries, mkLine, parseLrc, syncLines } from "../../lib/shorts/lyrics";
import { transcribeClip, type AsrLang, type AsrModel } from "../../lib/shorts/transcribe";
import type { LyricLine } from "../../lib/shorts/types";

type Props = {
  lines: LyricLine[]; setLines: (l: LyricLine[]) => void;
  songStart: number; songLen: number; setClip: (start: number, len: number) => void;
  songName: string; getBuffer: () => AudioBuffer | null; onSong: (f: File) => void; onRemoveSong: () => void;
  now: number; onSeek: (t: number) => void; fitLength: (len: number) => void; goStyle: () => void; setStatus: (s: string) => void;
};

const fmt = (n: number) => n.toFixed(1);

export default function LyricsPanel(p: Props) {
  const [lang, setLang] = useState<AsrLang>("hi");
  const [model, setModel] = useState<AsrModel>("tiny");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [paste, setPaste] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const buf = p.getBuffer();
  const songDur = buf?.duration ?? 0;
  const maxStart = Math.max(0, Math.floor(songDur - 5));
  const lineBtn = "rounded-md border border-white/15 px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/10";

  const apply = (lines: LyricLine[], note: string) => { p.setLines(lines); p.fitLength(p.songLen); p.onSeek(0); setMsg(note); p.setStatus(note); };

  const auto = async () => {
    if (!buf) { setMsg("Pehle gaana add karo."); return; }
    setBusy(true); setMsg("Shuru ho raha hai…");
    try {
      const lines = await transcribeClip(buf, p.songStart, p.songLen, { lang, model, onStatus: setMsg });
      if (!lines.length) setMsg("Is hisse me koi lyrics nahi mili. Clip ka start badal kar try karo, ya neeche lyrics paste karo.");
      else apply(lines, `${lines.length} lines ban gayi. Neeche check karke galtiyan theek kar lo.`);
    } catch (e) {
      console.error(e);
      setMsg("Auto lyrics nahi ban payi (internet ya browser ki dikkat ho sakti hai). Neeche lyrics paste karke Smart Sync use karo.");
    } finally { setBusy(false); }
  };

  const syncPasted = (smart: boolean) => {
    if (!paste.trim()) { setMsg("Pehle lyrics paste karo."); return; }
    const lrc = parseLrc(paste, p.songLen);
    if (lrc) { apply(lrc, `LRC se ${lrc.length} lines mil gayi.`); return; }
    const rows = paste.split(/\r?\n/);
    const bounds = smart && buf ? detectBoundaries(buf, p.songStart, p.songLen) : [];
    const lines = syncLines(rows, p.songLen, bounds);
    apply(lines, smart && bounds.length ? `${lines.length} lines gaane ke saath sync hui (${bounds.length} phrase break mile). Tap-sync se aur sahi kar sakte ho.` : `${lines.length} lines barabar baant di gayi.`);
  };

  const patch = (id: string, change: Partial<LyricLine>) => p.setLines(p.lines.map((l) => (l.id === id ? { ...l, ...change } : l)));
  const nudge = (d: number) => p.setLines(p.lines.map((l) => ({ ...l, start: Math.max(0, l.start + d), end: Math.max(0.3, l.end + d) })));

  return (
    <div className="space-y-4">
      <p className="text-sm font-bold">🎵 Song Lyrics (auto)</p>

      <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
        <p className="mb-3 text-[11px] font-extrabold tracking-widest text-fuchsia-300">1. GAANA LAGAO</p>
        <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onSong(f); e.target.value = ""; }} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => fileRef.current?.click()} className="gradient-button rounded-xl px-4 py-2 text-xs font-bold">{p.songName ? "Gaana badlo" : "＋ Gaana (MP3/WAV) chuno"}</button>
          {p.songName && <><span className="max-w-[220px] truncate text-xs text-zinc-300">{p.songName} · {Math.round(songDur)}s</span><button type="button" onClick={p.onRemoveSong} className={lineBtn}>Hatao</button></>}
        </div>
        {buf && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-zinc-300">Gaane ka kaunsa hissa: {fmt(p.songStart)}s se
              <input type="range" min={0} max={maxStart} step={0.5} value={Math.min(p.songStart, maxStart)} onChange={(e) => p.setClip(Number(e.target.value), Math.min(p.songLen, songDur - Number(e.target.value)))} className="mt-1 w-full accent-fuchsia-500" /></label>
            <label className="text-xs text-zinc-300">Reel ki length: {fmt(p.songLen)}s
              <input type="range" min={5} max={Math.max(6, Math.min(90, Math.floor(songDur - p.songStart)))} step={1} value={p.songLen} onChange={(e) => p.setClip(p.songStart, Number(e.target.value))} className="mt-1 w-full accent-fuchsia-500" /></label>
            <p className="text-[11px] text-zinc-500 sm:col-span-2">Clip wahan se shuru karo jahan gaana (gaayak ki awaaz) shuru hota hai. Chhota clip = lyrics jaldi aur zyada sahi.</p>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
        <p className="mb-3 text-[11px] font-extrabold tracking-widest text-fuchsia-300">2. AUTO LYRICS (AI sun kar likhega)</p>
        <div className="flex flex-wrap items-center gap-2">
          <select className="field !w-auto" value={lang} onChange={(e) => setLang(e.target.value as AsrLang)}><option value="hi">Hindi</option><option value="en">English</option><option value="auto">Auto pehchano</option></select>
          <select className="field !w-auto" value={model} onChange={(e) => setModel(e.target.value as AsrModel)}><option value="tiny">Fast (~40 MB)</option><option value="base">Behtar (~80 MB)</option></select>
          <button type="button" disabled={busy || !buf} onClick={() => void auto()} className="gradient-button rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50">{busy ? "Ho raha hai…" : "✨ Auto lyrics likho"}</button>
        </div>
        <p className="mt-2 text-[11px] text-zinc-500">Ye aapke browser me hi chalta hai, koi key nahi chahiye. Pehli baar model download hota hai, phir cache ho jaata hai. Gaane me music zyada ho to galtiyan aa sakti hain, neeche edit kar sakte ho.</p>
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
        <p className="mb-3 text-[11px] font-extrabold tracking-widest text-fuchsia-300">3. YA LYRICS PASTE KARO (sabse sahi)</p>
        <textarea className="field min-h-[110px]" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"Har line alag likho.\nYa .lrc wali lyrics paste karo ([00:12.50] line...)"} />
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={!buf} onClick={() => syncPasted(true)} className="gradient-button rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50">⚡ Smart Sync</button>
          <button type="button" onClick={() => syncPasted(false)} className={lineBtn}>Barabar baant do</button>
        </div>
      </div>

      {msg && <p className="rounded-xl border border-fuchsia-300/30 bg-fuchsia-500/10 px-4 py-3 text-xs text-fuchsia-100">{msg}</p>}

      <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-extrabold tracking-widest text-fuchsia-300">4. LINES ({p.lines.length}) · TIME THEEK KARO</p>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => nudge(-0.3)} className={lineBtn}>⏪ −0.3s</button>
            <button type="button" onClick={() => nudge(0.3)} className={lineBtn}>+0.3s ⏩</button>
            <button type="button" onClick={() => p.setLines([...p.lines, mkLine(p.now, p.now + 2.5, "Nayi line")].sort((a, b) => a.start - b.start))} className={lineBtn}>＋ Line</button>
            {p.lines.length > 0 && <button type="button" onClick={() => { p.setLines([]); setMsg(""); }} className={`${lineBtn} !text-red-300`}>Sab hatao</button>}
          </div>
        </div>
        {!p.lines.length && <p className="text-xs text-zinc-500">Abhi koi line nahi. Upar se auto lyrics banao ya paste karo.</p>}
        <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
          {p.lines.map((l) => {
            const live = p.now >= l.start && p.now < l.end;
            return (
              <div key={l.id} className={`rounded-xl border p-2 ${live ? "border-fuchsia-300 bg-fuchsia-500/10" : "border-white/10"}`}>
                <input className="field mb-2 !py-2" value={l.text} onChange={(e) => patch(l.id, { text: e.target.value })} />
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                  <button type="button" onClick={() => p.onSeek(l.start)} className={lineBtn} title="Yahan se dekho">▶</button>
                  <input type="number" step={0.1} min={0} className="field !w-[72px] !py-1" value={Number(fmt(l.start))} onChange={(e) => patch(l.id, { start: Math.max(0, Number(e.target.value)) })} />
                  <span>→</span>
                  <input type="number" step={0.1} min={0} className="field !w-[72px] !py-1" value={Number(fmt(l.end))} onChange={(e) => patch(l.id, { end: Math.max(l.start + 0.2, Number(e.target.value)) })} />
                  <button type="button" onClick={() => patch(l.id, { start: Math.round(p.now * 10) / 10, end: Math.max(Math.round(p.now * 10) / 10 + 0.3, l.end) })} className={lineBtn} title="Abhi ke time pe start karo">⏱ abhi</button>
                  <button type="button" onClick={() => p.setLines(p.lines.filter((x) => x.id !== l.id))} className={`${lineBtn} !text-red-300`}>✕</button>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-zinc-500">Tip: gaana chalao, jis line pe aaye wahan ⏱ abhi dabao. Isse us line ka start time ekdum sahi ho jaata hai.</p>
      </div>

      <button type="button" onClick={p.goStyle} className="w-full rounded-2xl border border-fuchsia-300/40 bg-fuchsia-500/10 px-4 py-3 text-sm font-bold text-fuchsia-100 hover:bg-fuchsia-500/20">🎨 Lyrics ka style badlo (13 animation, 12 font, rang, khinch kar jagah)</button>
    </div>
  );
}
