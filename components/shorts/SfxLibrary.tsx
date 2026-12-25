"use client";
import { useRef, useState } from "react";
import { SFX_LIST, synthSfx } from "../../lib/shorts/sfx";

/** One-tap sound effects. "Add" puts the sound at the start of the selected scene. */
export default function SfxLibrary({ onPick, sceneLabel }: { onPick: (f: File) => void; sceneLabel: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const preview = async (id: string) => {
    setBusy(id); try { const f = await synthSfx(id); audio.current?.pause(); const a = new Audio(URL.createObjectURL(f)); audio.current = a; await a.play(); } catch { /* autoplay blocked */ } finally { setBusy(null); }
  };
  const add = async (id: string) => { setBusy(id); try { onPick(await synthSfx(id)); } finally { setBusy(null); } };
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
      <p className="text-[11px] font-extrabold tracking-widest text-fuchsia-300">🔊 SOUND EFFECTS ({SFX_LIST.length})</p>
      <p className="mb-3 mt-1 text-[11px] text-zinc-400">Preview suno, phir <b>Add</b> dabao. Ye {sceneLabel} ke shuru me bajega.</p>
      <div className="grid grid-cols-2 gap-2">
        {SFX_LIST.map((s) => (
          <div key={s.id} className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.03] px-2.5 py-2">
            <span className="text-lg">{s.icon}</span><span className="min-w-0 flex-1 truncate text-[11px] font-semibold">{s.label}</span>
            <button type="button" disabled={busy === s.id} onClick={() => void preview(s.id)} className="rounded-md border border-white/15 px-2 py-1 text-[11px] hover:bg-white/10" aria-label={`Preview ${s.label}`}>▶</button>
            <button type="button" disabled={busy === s.id} onClick={() => void add(s.id)} className="rounded-md bg-fuchsia-600/80 px-2 py-1 text-[11px] font-bold hover:bg-fuchsia-500">＋</button>
          </div>
        ))}
      </div>
    </div>
  );
}
