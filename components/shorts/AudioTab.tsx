"use client";

import type { Scene } from "../../lib/shorts/types";

export const AI_VOICES = ["Kore", "Puck", "Charon", "Fenrir", "Aoede", "Leda", "Orus", "Zephyr"] as const;

type Props = {
  scenes: Scene[]; nameOf: (id: string) => string; activeId: string; onSelect: (s: Scene) => void;
  audioNames: Record<string, string>; audioSources: Record<string, string>; peaks: Record<string, number[]>;
  recordingId: string | null; micMessage: string;
  onRecord: (id: string) => void; onStop: () => void; onAttach: (f: File, id: string) => void; onRemove: (id: string) => void;
  onPreview: (s: Scene) => void; onGenerate: (id: string) => void; onGenerateAll: () => void; genBusy: string | null;
  aiVoice: string; setAiVoice: (v: string) => void;
  voiceGroups: readonly { id: string; label: string }[]; voiceFilter: string; setVoiceFilter: (v: string) => void;
  voices: SpeechSynthesisVoice[]; selectedVoice: string; setSelectedVoice: (v: string) => void;
  voiceRate: number; setVoiceRate: (v: number) => void; voicePitch: number; setVoicePitch: (v: number) => void;
  bgmName: string; sfxName: Record<string, string>; onBgm: (f: File) => void; onRemoveBgm: () => void; onSfx: (f: File) => void;
  loop: boolean; setLoop: (v: boolean) => void;
};

export default function AudioTab(p: Props) {
  const done = p.scenes.filter((s) => p.audioNames[s.id]).length;
  const small = "rounded-lg border px-3 py-1.5 text-[11px] font-semibold";
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-fuchsia-400/25 bg-fuchsia-500/[.06] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="label">VOICEOVER STATUS</p>
          <span className={`rounded-full px-3 py-1 text-[11px] font-bold ${done === p.scenes.length ? "bg-emerald-500/20 text-emerald-200" : "bg-amber-500/20 text-amber-200"}`}>{done}/{p.scenes.length} scenes ready</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-gradient-to-r from-fuchsia-500 to-violet-500" style={{ width: `${(done / Math.max(1, p.scenes.length)) * 100}%` }} /></div>
        <p className="mt-3 text-[11px] leading-5 text-zinc-400">Export mein sirf recorded / attached / AI-generated voice aati hai. Browser voice sirf preview ke liye hai. Har scene ke liye neeche se ek tareeka chuno.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
          <label className="block"><span className="label">AI VOICE (Gemini · export mein shamil)</span>
            <select className="field" value={p.aiVoice} onChange={(e) => p.setAiVoice(e.target.value)}>{AI_VOICES.map((v) => <option key={v}>{v}</option>)}</select></label>
          <button disabled={!!p.genBusy || done === p.scenes.length} onClick={p.onGenerateAll} className="gradient-button self-end rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-40">{p.genBusy ? "Ban rahi hai…" : "✨ Baaki sab scenes ki AI voice banao"}</button>
        </div>
      </div>

      <div className="space-y-2">
        {p.scenes.map((s, i) => {
          const has = !!p.audioNames[s.id]; const pk = p.peaks[s.id]; const rec = p.recordingId === s.id; const source = p.audioSources[s.id] || "Uploaded audio";
          return (
            <div key={s.id} className={`rounded-xl border p-3 ${s.id === p.activeId ? "border-fuchsia-400/60 bg-fuchsia-500/[.06]" : "border-white/10 bg-white/[.025]"}`}>
              <button onClick={() => p.onSelect(s)} className="block w-full text-left">
                <span className="text-[11px] font-bold">{i + 1}. {s.title} <span className="font-normal text-zinc-500">· {p.nameOf(s.speakerId)} · {s.duration}s</span></span>
                <span className="mt-1 line-clamp-2 block text-xs text-zinc-300">{s.text}</span>
              </button>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${has ? "bg-emerald-500/20 text-emerald-200" : "bg-red-500/15 text-red-200"}`}>{has ? `✓ ${source}` : "✕ voice missing"}</span>
                {has && <span className="flex h-6 items-center gap-px overflow-hidden rounded bg-black/30 px-1">{(pk ?? Array.from({ length: 40 }, () => 0.3)).slice(0, 60).map((v, k) => <i key={k} className="w-[2px] shrink-0 rounded bg-violet-300/80" style={{ height: `${Math.max(2, v * 18)}px` }} />)}</span>}
                {has && <span className="max-w-[180px] truncate text-[10px] text-zinc-500" title={p.audioNames[s.id]}>{p.audioNames[s.id]}</span>}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {rec ? <button onClick={p.onStop} className={`${small} border-red-400/50 bg-red-500/20 text-red-100`}>■ Stop recording</button>
                  : <button disabled={!!p.recordingId} onClick={() => p.onRecord(s.id)} className={`${small} border-fuchsia-400/40 disabled:opacity-40`}>● Record</button>}
                <label className={`${small} cursor-pointer border-white/15`}>＋ Attach<input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onAttach(f, s.id); e.target.value = ""; }} /></label>
                <button disabled={!!p.genBusy} onClick={() => p.onGenerate(s.id)} className={`${small} border-violet-400/40 disabled:opacity-40`}>{p.genBusy === s.id ? "Ban rahi…" : "✨ AI voice"}</button>
                <button onClick={() => p.onPreview(s)} className={`${small} border-white/15`}>🔊 Preview</button>
                {has && <button onClick={() => p.onRemove(s.id)} className={`${small} border-red-400/30 text-red-300`}>✕ Hatao</button>}
              </div>
            </div>
          );
        })}
      </div>
      {p.micMessage && <p className="rounded-xl border border-white/10 bg-black/20 p-3 text-[11px] text-zinc-300">{p.micMessage}</p>}

      <details className="rounded-2xl border border-white/10 p-4">
        <summary className="cursor-pointer text-xs font-bold">Browser voice (sirf preview) · speed & pitch</summary>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="block"><span className="label">LANGUAGE</span><select className="field" value={p.voiceFilter} onChange={(e) => p.setVoiceFilter(e.target.value)}><option value="all">All installed voices</option>{p.voiceGroups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select></label>
          <label className="block"><span className="label">VOICE</span><select className="field" value={p.selectedVoice} onChange={(e) => p.setSelectedVoice(e.target.value)}><option value="">Default browser voice</option>{p.voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}</option>)}</select></label>
          <label className="block"><span className="label">SPEED · {p.voiceRate.toFixed(2)}×</span><input type="range" min="0.7" max="1.3" step="0.05" value={p.voiceRate} onChange={(e) => p.setVoiceRate(Number(e.target.value))} className="w-full accent-fuchsia-500" /></label>
          <label className="block"><span className="label">PITCH · {p.voicePitch.toFixed(2)}</span><input type="range" min="0.7" max="1.4" step="0.05" value={p.voicePitch} onChange={(e) => p.setVoicePitch(Number(e.target.value))} className="w-full accent-fuchsia-500" /></label>
        </div>
        <p className="mt-2 text-[10px] text-zinc-500">Character-wise alag voice: Characters tab, Default Voice.</p>
      </details>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 p-4"><p className="label">BACKGROUND MUSIC</p><p className="mb-3 truncate text-xs text-zinc-400">{p.bgmName || "No BGM attached"}</p>
          <div className="flex gap-2"><label className={`${small} cursor-pointer border-white/15`}>＋ Add BGM<input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onBgm(f); e.target.value = ""; }} /></label>{p.bgmName && <button onClick={p.onRemoveBgm} className={`${small} border-red-400/30 text-red-300`}>✕</button>}</div></div>
        <div className="rounded-2xl border border-white/10 p-4"><p className="label">SOUND EFFECT · SELECTED SCENE</p><p className="mb-3 truncate text-xs text-zinc-400">{p.sfxName[p.activeId] || "No SFX on this scene"}</p>
          <label className={`${small} inline-block cursor-pointer border-white/15`}>✦ Add SFX<input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) p.onSfx(f); e.target.value = ""; }} /></label></div>
      </div>
      <label className="flex items-center gap-3 text-xs"><input type="checkbox" checked={p.loop} onChange={(e) => p.setLoop(e.target.checked)} />Loop playback and background music</label>
    </div>
  );
}
