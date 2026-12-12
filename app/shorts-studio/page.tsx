"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { renderFrame, sceneAt, totalDuration, VH, VW } from "../../lib/shorts/engine";
import { buildLocalScript, toScenes, type RawScene, type ScriptStyle } from "../../lib/shorts/script";
import { BGS, CAMERAS, FXS, HAIR_STYLES, MOODS, characterPresets, starterCharacters, starterScenes, uid, type Character, type Project, type Scene } from "../../lib/shorts/types";

const KEY = "reelmind-shorts-v1";
type AudioKit = { ctx: AudioContext; analyser: AnalyserNode; dest: MediaStreamAudioDestinationNode };
type Tab = "story" | "characters" | "audio" | "subtitles" | "export";

function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly T[]; onChange: (v: T) => void }) {
  return (
    <label className="block"><span className="label">{label}</span>
      <select className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
    </label>
  );
}
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
type StoredAudioAsset = { key: string; name: string; blob: Blob };
const AUDIO_DB = "reelmind-shorts-audio-v1";
const AUDIO_STORE = "assets";
function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(AUDIO_DB, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(AUDIO_STORE)) request.result.createObjectStore(AUDIO_STORE, { keyPath: "key" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function saveAudioAsset(key: string, file: File): Promise<void> {
  const db = await openAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, "readwrite");
    tx.objectStore(AUDIO_STORE).put({ key, name: file.name, blob: file } satisfies StoredAudioAsset);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  });
  db.close();
}
async function readAudioAsset(key: string): Promise<StoredAudioAsset | null> {
  const db = await openAudioDb();
  const result = await new Promise<StoredAudioAsset | null>((resolve, reject) => {
    const request = db.transaction(AUDIO_STORE, "readonly").objectStore(AUDIO_STORE).get(key);
    request.onsuccess = () => resolve((request.result as StoredAudioAsset | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
  db.close(); return result;
}
async function deleteAudioAsset(key: string): Promise<void> {
  const db = await openAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, "readwrite"); tx.objectStore(AUDIO_STORE).delete(key);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  });
  db.close();
}


export default function ShortsStudioPage() {
  const [project, setProject] = useState<Project>({ characters: starterCharacters, scenes: starterScenes });
  const [activeId, setActiveId] = useState(starterScenes[0].id);
  const [tab, setTab] = useState<Tab>("story");
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [quality, setQuality] = useState(0.667);
  const [voicePreview, setVoicePreview] = useState(true);
  const [voiceOptions, setVoiceOptions] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [voiceRate, setVoiceRate] = useState(0.95);
  const [voicePitch, setVoicePitch] = useState(1);
  const [safeZone, setSafeZone] = useState(true);
  const [loopPlayback, setLoopPlayback] = useState(false);
  const [bgmName, setBgmName] = useState("");
  const [sfxName, setSfxName] = useState<Record<string, string>>({});
  const [subtitleStyle, setSubtitleStyle] = useState<"karaoke" | "bold" | "minimal">("karaoke");
  const voicePrefsRef = useRef({ selectedVoice, voiceRate, voicePitch });
  const [uiT, setUiT] = useState(0);
  const [status, setStatus] = useState("Studio ready hai. Play dabao ya script banao.");
  const [audioNames, setAudioNames] = useState<Record<string, string>>({});
  const [topic, setTopic] = useState("");
  const [style, setStyle] = useState<ScriptStyle>("emotional");
  const [aiBusy, setAiBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const projectRef = useRef(project);
  const optsRef = useRef({ captions, quality });
  const tRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const kitRef = useRef<AudioKit | null>(null);
  const buffersRef = useRef<Map<string, AudioBuffer>>(new Map());
  const bgmBufferRef = useRef<AudioBuffer | null>(null);
  const sfxBuffersRef = useRef<Map<string, AudioBuffer>>(new Map());
  const sourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const ampRef = useRef(0);
  const playingRef = useRef(false);
  const voiceRef = useRef(voicePreview);

  const total = totalDuration(project);
  const active = project.scenes.find((s) => s.id === activeId) ?? project.scenes[0];

  const draw = useCallback((t: number, amp?: number) => {
    const c = canvasRef.current; const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    renderFrame(ctx, projectRef.current, t, { amp, captions: optsRef.current.captions, quality: optsRef.current.quality });
  }, []);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const all = window.speechSynthesis.getVoices();
      setVoiceOptions(all);
      setSelectedVoice((current) => current && all.some((v) => v.voiceURI === current) ? current : (all.find((v) => v.lang.toLowerCase().startsWith("hi")) ?? all.find((v) => v.lang.toLowerCase().startsWith("en-in")) ?? all[0])?.voiceURI ?? "");
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw) as Project;
        if (Array.isArray(p.characters) && p.characters.length && Array.isArray(p.scenes) && p.scenes.length) { setProject(p); setActiveId(p.scenes[0].id); }
      }
    } catch { /* ignore broken save */ }
    setLoaded(true);
  }, []);

  useEffect(() => {
    projectRef.current = project; optsRef.current = { captions, quality }; voiceRef.current = voicePreview; voicePrefsRef.current = { selectedVoice, voiceRate, voicePitch };
    if (loaded) { try { localStorage.setItem(KEY, JSON.stringify(project)); } catch { /* storage full */ } }
    if (!playingRef.current) draw(tRef.current);
  }, [project, captions, quality, voicePreview, selectedVoice, voiceRate, voicePitch, loaded, draw]);

  const ensureAudio = (): AudioKit => {
    if (kitRef.current) return kitRef.current;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor(); const analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    const dest = ctx.createMediaStreamDestination();
    analyser.connect(ctx.destination); analyser.connect(dest);
    kitRef.current = { ctx, analyser, dest };
    return kitRef.current;
  };


  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    const hydrateAudio = async () => {
      try {
        const kit = ensureAudio();
        const names: Record<string, string> = {};
        for (const scene of projectRef.current.scenes) {
          const stored = await readAudioAsset(`voice:${scene.id}`);
          if (stored) {
            const buffer = await kit.ctx.decodeAudioData(await stored.blob.arrayBuffer());
            if (cancelled) return;
            buffersRef.current.set(scene.id, buffer); names[scene.id] = stored.name;
          }
          const sfx = await readAudioAsset(`sfx:${scene.id}`);
          if (sfx) {
            const buffer = await kit.ctx.decodeAudioData(await sfx.blob.arrayBuffer());
            if (cancelled) return;
            sfxBuffersRef.current.set(scene.id, buffer);
            setSfxName((current) => ({ ...current, [scene.id]: sfx.name }));
          }
        }
        const bgm = await readAudioAsset("bgm");
        if (bgm) {
          bgmBufferRef.current = await kit.ctx.decodeAudioData(await bgm.blob.arrayBuffer());
          if (!cancelled) setBgmName(bgm.name);
        }
        if (!cancelled) {
          setAudioNames(names);
          if (Object.keys(names).length || bgm || Object.keys(sfxName).length) setStatus("Saved audio tracks restored from this device.");
        }
      } catch {
        if (!cancelled) setStatus("Project loaded. Some saved audio could not be restored; please re-attach it.");
      }
    };
    void hydrateAudio();
    return () => { cancelled = true; };
  }, [loaded]);

  const stopPlayback = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    sourcesRef.current.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } });
    sourcesRef.current = [];
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    playingRef.current = false; setPlaying(false);
  };

  const startPlayback = async (from: number, record: boolean) => {
    stopPlayback();
    const proj = projectRef.current; const end = totalDuration(proj);
    const kit = ensureAudio(); await kit.ctx.resume();
    const startAt = kit.ctx.currentTime + 0.12;
    let acc = 0;
    if (bgmBufferRef.current) {
      const music = kit.ctx.createBufferSource(); music.buffer = bgmBufferRef.current; music.loop = loopPlayback;
      const gain = kit.ctx.createGain(); gain.gain.value = 0.24; music.connect(gain); gain.connect(kit.analyser);
      music.start(startAt); sourcesRef.current.push(music);
    }
    for (const s of proj.scenes) {
      const buf = buffersRef.current.get(s.id);
      if (buf && acc + s.duration > from) {
        const src = kit.ctx.createBufferSource(); src.buffer = buf; src.connect(kit.analyser);
        src.start(startAt + Math.max(0, acc - from), Math.max(0, from - acc)); sourcesRef.current.push(src);
      }
      const fx = sfxBuffersRef.current.get(s.id);
      if (fx && acc + s.duration > from) {
        const fxSrc = kit.ctx.createBufferSource(); fxSrc.buffer = fx;
        const fxGain = kit.ctx.createGain(); fxGain.gain.value = 0.65; fxSrc.connect(fxGain); fxGain.connect(kit.analyser);
        fxSrc.start(startAt + Math.max(0, acc - from), Math.max(0, from - acc)); sourcesRef.current.push(fxSrc);
      }
      acc += s.duration;
    }
    let rec: MediaRecorder | null = null; const chunks: Blob[] = [];
    if (record && canvasRef.current) {
      const stream = canvasRef.current.captureStream(30);
      kit.dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
      const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: optsRef.current.quality > 0.9 ? 10_000_000 : 6_000_000 });
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        const url = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
        const a = document.createElement("a"); a.href = url; a.download = "reelmind-short.webm"; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        setExporting(false); setStatus("Export ho gaya! WebM download ho rahi hai. CapCut/Instagram me MP4 ke liye convert kar sakte ho.");
      };
      rec.start(250); recorderRef.current = rec; setExporting(true); setStatus("Export chal raha hai... tab band mat karna.");
    }
    playingRef.current = true; setPlaying(true);
    const arr = new Uint8Array(kit.analyser.fftSize); let lastScene = -1; let lastUi = 0;
    const loop = () => {
      const t = Math.max(from, from + (kit.ctx.currentTime - startAt));
      if (t >= end) {
        if (loopPlayback && !record) { stopPlayback(); tRef.current = 0; setUiT(0); void startPlayback(0, false); return; }
        tRef.current = Math.max(0, end - 0.01); draw(tRef.current); setUiT(tRef.current);
        stopPlayback(); if (rec && rec.state !== "inactive") rec.stop(); return;
      }
      tRef.current = t;
      const info = sceneAt(proj, t);
      let amp: number | undefined;
      if (info && buffersRef.current.has(info.scene.id)) {
        kit.analyser.getByteTimeDomainData(arr);
        let sum = 0; for (let i = 0; i < arr.length; i++) { const v = (arr[i] - 128) / 128; sum += v * v; }
        ampRef.current = ampRef.current * 0.55 + Math.sqrt(sum / arr.length) * 0.45; amp = ampRef.current;
      }
      if (info && info.index !== lastScene) {
        lastScene = info.index; setActiveId(info.scene.id);
        if (voiceRef.current && !record && !buffersRef.current.has(info.scene.id) && "speechSynthesis" in window) {
          const u = new SpeechSynthesisUtterance(info.scene.text);
          const chosen = voiceOptions.find((v) => v.voiceURI === voicePrefsRef.current.selectedVoice);
          if (chosen) { u.voice = chosen; u.lang = chosen.lang; } else { u.lang = "hi-IN"; }
          u.rate = voicePrefsRef.current.voiceRate; u.pitch = voicePrefsRef.current.voicePitch; window.speechSynthesis.speak(u);
        }
      }
      draw(t, amp);
      if (performance.now() - lastUi > 120) { lastUi = performance.now(); setUiT(t); }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); }, []);

  const patchScene = (id: string, patch: Partial<Scene>) => setProject((p) => ({ ...p, scenes: p.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const patchChar = (id: string, patch: Partial<Character>) => setProject((p) => ({ ...p, characters: p.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const patchLook = (c: Character, patch: Partial<Character["look"]>) => patchChar(c.id, { look: { ...c.look, ...patch } });

  const selectScene = (s: Scene) => {
    if (playingRef.current) stopPlayback();
    setActiveId(s.id);
    let acc = 0; for (const x of projectRef.current.scenes) { if (x.id === s.id) break; acc += x.duration; }
    tRef.current = acc + Math.min(1.2, s.duration * 0.6); setUiT(tRef.current); draw(tRef.current);
  };
  const addScene = () => {
    const last = project.scenes[project.scenes.length - 1];
    const s: Scene = { ...last, id: uid("s"), title: `Scene ${project.scenes.length + 1}`, text: "Yahan naya dialogue likho.", duration: 4 };
    setProject((p) => ({ ...p, scenes: [...p.scenes, s] })); setActiveId(s.id);
  };
  const dupScene = () => { const s = { ...active, id: uid("s"), title: `${active.title} copy` }; setProject((p) => { const i = p.scenes.findIndex((x) => x.id === active.id); const n = [...p.scenes]; n.splice(i + 1, 0, s); return { ...p, scenes: n }; }); setActiveId(s.id); };
  const delScene = () => { if (project.scenes.length < 2) return; const rest = project.scenes.filter((s) => s.id !== active.id); setProject((p) => ({ ...p, scenes: rest })); setActiveId(rest[0].id); };
  const moveScene = (d: -1 | 1) => setProject((p) => { const i = p.scenes.findIndex((s) => s.id === active.id), j = i + d; if (j < 0 || j >= p.scenes.length) return p; const n = [...p.scenes]; [n[i], n[j]] = [n[j], n[i]]; return { ...p, scenes: n }; });
  const addChar = (preset?: typeof characterPresets[number]) => {
    if (projectRef.current.characters.length >= 24) { setStatus("Ek project mein maximum 24 characters add kar sakte ho."); return; }
    const next: Character = preset ? { id: uid("c"), name: preset.name, kind: preset.kind, look: { ...preset.look } } : { id: uid("c"), name: `Custom Character ${projectRef.current.characters.length + 1}`, kind: "custom", look: { ...starterCharacters[0].look, accent: "#06b6d4", outfit: "#0e7490" } };
    setProject((p) => ({ ...p, characters: [...p.characters, next] }));
    setStatus(`${next.name} character add ho gaya.`);
  };

  const attachAudio = async (file: File) => {
    try {
      const kit = ensureAudio(); const buf = await kit.ctx.decodeAudioData(await file.arrayBuffer());
      buffersRef.current.set(active.id, buf); setAudioNames((n) => ({ ...n, [active.id]: file.name }));
      await saveAudioAsset(`voice:${active.id}`, file);
      patchScene(active.id, { duration: Math.ceil((buf.duration + 0.4) * 10) / 10 });
      setStatus(`Audio lag gaya: ${file.name} (${buf.duration.toFixed(1)}s). Lip-sync audio se chalega.`);
    } catch { setStatus("Ye audio file decode nahi hui. MP3/WAV/M4A try karo."); }
  };
  const removeAudio = () => { buffersRef.current.delete(active.id); void deleteAudioAsset(`voice:${active.id}`); setAudioNames((n) => { const c = { ...n }; delete c[active.id]; return c; }); };
  const attachBgm = async (file: File) => { try { const kit = ensureAudio(); bgmBufferRef.current = await kit.ctx.decodeAudioData(await file.arrayBuffer()); await saveAudioAsset("bgm", file); setBgmName(file.name); setStatus(`Background music added: ${file.name}`); } catch { setStatus("BGM decode nahi hui. MP3/WAV try karo."); } };
  const attachSfx = async (file: File) => { try { const kit = ensureAudio(); sfxBuffersRef.current.set(active.id, await kit.ctx.decodeAudioData(await file.arrayBuffer())); await saveAudioAsset(`sfx:${active.id}`, file); setSfxName(n => ({ ...n, [active.id]: file.name })); setStatus(`SFX added: ${file.name}`); } catch { setStatus("SFX decode nahi hui. MP3/WAV try karo."); } };

  const makeScript = async () => {
    if (!topic.trim()) { setStatus("Pehle topic likho."); return; }
    setAiBusy(true); let scenes: Scene[] | null = null;
    try {
      const res = await fetch("/api/script", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, style, names: project.characters.map((c) => c.name), count: 5 }) });
      if (res.ok) { const d = (await res.json()) as { scenes: RawScene[] }; const s = toScenes(d.scenes, project.characters); if (s.length) { scenes = s; setStatus("AI script ready! Ab edit karo ya play dabao."); } }
    } catch { /* fall back below */ }
    if (!scenes) { scenes = buildLocalScript(topic, style, project.characters); setStatus("Template script ban gayi (Gemini key add karoge to AI script milegi)."); }
    buffersRef.current.clear(); setAudioNames({});
    for (const scene of projectRef.current.scenes) { void deleteAudioAsset(`voice:${scene.id}`); void deleteAudioAsset(`sfx:${scene.id}`); }
    setProject((p) => ({ ...p, scenes: scenes! })); setActiveId(scenes[0].id); tRef.current = 0; setUiT(0); setAiBusy(false);
  };

  const names = project.characters.map((c) => c.id);
  const nameOf = (id: string) => project.characters.find((c) => c.id === id)?.name ?? "—";

  return (
    <main className="site-bg min-h-screen text-white">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5">
        <Link href="/" className="flex items-center gap-3 font-bold"><span className="gradient-button grid h-9 w-9 place-items-center rounded-xl">R</span>ReelMind <span className="gradient-text">AI</span></Link>
        <div className="flex gap-2 text-sm"><Link href="/anime-studio" className="rounded-full border border-white/15 px-4 py-2 hover:bg-white/5">Anime Studio</Link><Link href="/editor" className="rounded-full border border-white/15 px-4 py-2 hover:bg-white/5">Classic</Link></div>
      </nav>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 pb-20 lg:grid-cols-[380px_1fr]">
        <section className="glass h-fit rounded-3xl p-4 lg:sticky lg:top-4">
          <div className="mb-3 flex items-center justify-between text-xs text-zinc-400"><span className="font-bold tracking-widest text-fuchsia-300">2D SHORTS STUDIO</span><span className="flex items-center gap-2">9:16 · {Math.round(VW * quality)}×{Math.round(VH * quality)} <label className="flex items-center gap-1"><input type="checkbox" checked={safeZone} onChange={e=>setSafeZone(e.target.checked)}/> Safe zone</label></span></div>
          <div className="relative mx-auto w-full max-w-[340px]"><canvas ref={canvasRef} width={Math.round(VW * quality)} height={Math.round(VH * quality)} className="aspect-[9/16] max-h-[68vh] w-full rounded-2xl border border-white/10 bg-black shadow-2xl" />{safeZone && <div className="pointer-events-none absolute inset-[8%] border border-dashed border-white/40"><div className="absolute inset-x-0 top-[12%] border-t border-dashed border-white/25"/><div className="absolute inset-x-0 bottom-[18%] border-t border-dashed border-white/25"/></div>}</div>
          <input type="range" min={0} max={total} step={0.05} value={Math.min(uiT, total)} aria-label="Timeline" className="mt-4 w-full accent-fuchsia-500"
            onChange={(e) => { if (playingRef.current) stopPlayback(); const v = Number(e.target.value); tRef.current = v; setUiT(v); const i = sceneAt(project, v); if (i) setActiveId(i.scene.id); draw(v); }} />
          <div className="mt-1 flex justify-between text-xs text-zinc-400"><span>{fmt(uiT)}</span><span>{fmt(total)}</span></div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button disabled={exporting} onClick={() => (playing ? stopPlayback() : startPlayback(tRef.current >= total - 0.05 ? 0 : tRef.current, false))} className="gradient-button rounded-xl py-3 text-sm font-bold disabled:opacity-50">{playing && !exporting ? "⏸ Pause" : "▶ Play"}</button>
            <button disabled={exporting} onClick={() => startPlayback(0, true)} className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 py-3 text-sm font-bold hover:bg-fuchsia-500/20 disabled:opacity-50">{exporting ? "Exporting…" : "⬇ Export WebM"}</button>
          </div>
          <p className="mt-3 text-xs leading-5 text-zinc-400">{status}</p>
        </section>

        <section className="glass rounded-3xl p-4 md:p-6">
          <div className="mb-5 flex gap-2 overflow-x-auto">
            {(["story", "characters", "audio", "subtitles", "export"] as Tab[]).map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-full px-5 py-2 text-sm font-bold capitalize ${tab === t ? "gradient-button" : "border border-white/15 text-zinc-300"}`}>{t}</button>)}
          </div>

          {tab === "story" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-white/10 bg-white/[.03] p-4">
                <p className="label">AI SCRIPT GENERATOR</p>
                <div className="grid gap-3 md:grid-cols-[1fr_160px_auto]">
                  <input className="field" placeholder="Topic: jaise exam ka pressure, dosti, paisa..." value={topic} onChange={(e) => setTopic(e.target.value)} />
                  <select className="field" value={style} onChange={(e) => setStyle(e.target.value as ScriptStyle)}>{(["emotional", "funny", "motivation", "story"] as ScriptStyle[]).map((s) => <option key={s}>{s}</option>)}</select>
                  <button onClick={makeScript} disabled={aiBusy} className="gradient-button rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-50">{aiBusy ? "Soch raha…" : "✨ Script banao"}</button>
                </div>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {project.scenes.map((s, i) => <button key={s.id} onClick={() => selectScene(s)} className={`shrink-0 rounded-xl border px-4 py-2 text-xs font-semibold ${s.id === active.id ? "border-fuchsia-400 bg-fuchsia-500/15" : "border-white/10 text-zinc-300"}`}>{i + 1}. {s.title}<span className="ml-2 text-zinc-500">{s.duration}s</span></button>)}
                <button onClick={addScene} className="shrink-0 rounded-xl border border-dashed border-white/25 px-4 py-2 text-xs font-bold text-fuchsia-300">+ Scene</button>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="block"><span className="label">SCENE TITLE</span><input className="field" value={active.title} onChange={(e) => patchScene(active.id, { title: e.target.value.slice(0, 24) })} /></label>
                <label className="block"><span className="label">DURATION (sec){audioNames[active.id] ? " · audio se set" : ""}</span><input type="number" min={2} max={20} step={0.5} className="field" value={active.duration} onChange={(e) => patchScene(active.id, { duration: Math.min(20, Math.max(2, Number(e.target.value) || 2)) })} /></label>
                <label className="block"><span className="label">SPEAKER</span><select className="field" value={active.speakerId} onChange={(e) => patchScene(active.id, { speakerId: e.target.value })}>{names.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}</select></label>
                <label className="block"><span className="label">LISTENER</span><select className="field" value={active.listenerId} onChange={(e) => patchScene(active.id, { listenerId: e.target.value })}><option value="">— koi nahi —</option>{names.filter((id) => id !== active.speakerId).map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}</select></label>
              </div>
              <label className="block"><span className="label">DIALOGUE (Hinglish / हिंदी)</span><textarea rows={3} className="field" value={active.text} onChange={(e) => patchScene(active.id, { text: e.target.value })} /></label>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Select label="MOOD" value={active.mood} options={MOODS} onChange={(v) => patchScene(active.id, { mood: v })} />
                <Select label="BACKGROUND" value={active.bg} options={BGS} onChange={(v) => patchScene(active.id, { bg: v })} />
                <Select label="EFFECT" value={active.fx} options={FXS} onChange={(v) => patchScene(active.id, { fx: v })} />
                <Select label="CAMERA" value={active.camera} options={CAMERAS} onChange={(v) => patchScene(active.id, { camera: v })} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs font-bold hover:bg-white/5">🎙 Voice audio attach<input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void attachAudio(f); e.target.value = ""; }} /></label>
                {audioNames[active.id] && <button onClick={removeAudio} className="rounded-xl border border-red-400/30 px-3 py-2 text-xs text-red-300">✕ {audioNames[active.id]}</button>}
                <span className="mx-1 h-5 w-px bg-white/15" />
                <button onClick={() => moveScene(-1)} className="rounded-xl border border-white/15 px-3 py-2 text-xs">↑</button>
                <button onClick={() => moveScene(1)} className="rounded-xl border border-white/15 px-3 py-2 text-xs">↓</button>
                <button onClick={dupScene} className="rounded-xl border border-white/15 px-3 py-2 text-xs">Duplicate</button>
                <button onClick={delScene} className="rounded-xl border border-red-400/30 px-3 py-2 text-xs text-red-300">Delete</button>
              </div>
            </div>
          )}

          {tab === "characters" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-fuchsia-400/20 bg-fuchsia-500/[.06] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-bold">Character Library</p><p className="mt-1 text-xs text-zinc-400">20+ ready-made 2D cartoon characters · Students, family, professions, fantasy aur animals.</p></div><span className="rounded-full bg-white/10 px-3 py-1 text-xs">{project.characters.length}/24 added</span></div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                  {characterPresets.map((preset) => <button key={preset.name} onClick={() => addChar(preset)} disabled={project.characters.length >= 24} className="group rounded-xl border border-white/10 bg-black/20 p-3 text-left transition hover:border-fuchsia-400/60 hover:bg-fuchsia-500/10 disabled:opacity-40">
                    <div className="mb-2 flex h-12 items-center justify-center rounded-lg bg-gradient-to-br from-white/10 to-white/[.02]"><span className="text-2xl">{({student:"🎒",teacher:"📚",doctor:"🩺",police:"👮",farmer:"🌾",grandfather:"👴",grandmother:"👵",business:"💼",artist:"🎨",athlete:"🏅",chef:"👨‍🍳",astronaut:"🚀",royal:"👑",hero:"🦸",villain:"🦹",robot:"🤖",cat:"🐱",dog:"🐶",fairy:"🧚",custom:"✨"} as Record<string,string>)[preset.kind]}</span></div>
                    <span className="block text-xs font-bold">{preset.name}</span><span className="mt-1 block text-[10px] text-zinc-500">{preset.category}</span><span className="mt-2 block text-[10px] font-bold text-fuchsia-300">＋ Add character</span>
                  </button>)}
                </div>
                <button onClick={() => addChar()} disabled={project.characters.length >= 24} className="mt-3 rounded-xl border border-dashed border-white/25 px-4 py-2 text-xs font-bold text-fuchsia-300 disabled:opacity-40">＋ Create custom character</button>
              </div>
              <div className="flex items-center justify-between"><p className="text-sm font-bold">Your Characters · Edit Appearance</p><span className="text-xs text-zinc-500">Name, skin, hair, outfit, accessories</span></div>
              {project.characters.map((c) => (
                <div key={c.id} className="rounded-2xl border border-white/10 bg-white/[.03] p-4">
                  <div className="mb-3 flex items-center justify-between"><span className="rounded-full bg-fuchsia-500/15 px-3 py-1 text-[10px] font-bold uppercase text-fuchsia-200">{c.kind ?? "custom"} · 2D cartoon</span><button onClick={() => setProject(p => ({ ...p, characters: p.characters.length > 1 ? p.characters.filter(x => x.id !== c.id) : p.characters }))} className="text-xs text-red-300">Remove</button></div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <label className="block"><span className="label">NAME</span><input className="field" value={c.name} onChange={(e) => patchChar(c.id, { name: e.target.value.slice(0, 16) })} /></label>
                    <Select label="HAIR STYLE" value={c.look.hairStyle} options={HAIR_STYLES} onChange={(v) => patchLook(c, { hairStyle: v })} />
                    <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={c.look.glasses} onChange={(e) => patchLook(c, { glasses: e.target.checked })} />Chashma</label>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-3">
                    {([["skin", "SKIN"], ["hair", "HAIR"], ["outfit", "OUTFIT"], ["accent", "ACCENT"]] as const).map(([k, l]) => (
                      <label key={k} className="block"><span className="label">{l}</span><input type="color" value={c.look[k]} onChange={(e) => patchLook(c, { [k]: e.target.value })} className="h-10 w-full cursor-pointer rounded-lg border border-white/10 bg-transparent" /></label>
                    ))}
                  </div>
                </div>
              ))}
              <p className="text-xs text-zinc-500">Character limit: 24 per project. Scene speaker/listener dropdowns automatically include every added character.</p>
            </div>
          )}

          {tab === "audio" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-violet-400/20 bg-violet-500/[.06] p-4">
                <p className="label">SCENE VOICEOVER · {active.title}</p>
                <p className="mb-3 text-xs text-zinc-400">MP3/WAV/M4A voiceover attach karo. Audio playback aur export ke mix mein include hogi; waveform aur mouth movement audio level se drive honge.</p>
                <div className="flex flex-wrap gap-2"><label className="cursor-pointer rounded-xl border border-fuchsia-400/40 px-4 py-2 text-xs">＋ Attach Voiceover<input type="file" accept="audio/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void attachAudio(f);e.target.value="";}}/></label>{audioNames[active.id]&&<><span className="self-center text-xs text-violet-200">♫ {audioNames[active.id]}</span><button onClick={removeAudio} className="text-xs text-red-300">Remove</button></>}</div>
                <div className="mt-4 flex h-12 items-center gap-[3px] overflow-hidden rounded-lg bg-black/30 px-3">{Array.from({length:90},(_,i)=><i key={i} className="w-1 shrink-0 rounded-full bg-violet-400/70" style={{height:`${8+((i*17)%34)}px`}}/>)}</div>
              </div>
              <div className="rounded-2xl border border-white/10 p-4"><p className="label">BACKGROUND MUSIC</p><p className="mb-3 text-xs text-zinc-400">{bgmName||"No BGM attached"} · Entire short ke neeche chalega.</p><div className="flex gap-2"><label className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs">＋ Add BGM<input type="file" accept="audio/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void attachBgm(f);e.target.value="";}}/></label><button onClick={()=>{bgmBufferRef.current=null;void deleteAudioAsset("bgm");setBgmName("");}} className="rounded-xl border border-red-400/20 px-3 py-2 text-xs text-red-300">Remove BGM</button></div></div>
              <div className="rounded-2xl border border-white/10 p-4"><p className="label">SOUND EFFECT · SELECTED SCENE</p><p className="mb-3 text-xs text-zinc-400">{sfxName[active.id]||"No SFX on this scene"}</p><div className="flex gap-2"><label className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs">✦ Add SFX<input type="file" accept="audio/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void attachSfx(f);e.target.value="";}}/></label><button onClick={()=>{sfxBuffersRef.current.delete(active.id);void deleteAudioAsset(`sfx:${active.id}`);setSfxName(n=>{const x={...n};delete x[active.id];return x;});}} className="rounded-xl border border-red-400/20 px-3 py-2 text-xs text-red-300">Remove</button></div></div>
              <label className="flex items-center gap-3 text-xs"><input type="checkbox" checked={loopPlayback} onChange={e=>setLoopPlayback(e.target.checked)}/>Loop playback and background music</label>
              <p className="text-xs text-zinc-500">Audio tracks are mixed into the WebM export. Voice preview from the browser is not embedded in the exported file.</p>
            </div>
          )}
          {tab === "subtitles" && (
            <div className="space-y-4"><p className="text-sm font-bold">Subtitles & Captions</p>
              <label className="flex items-center gap-3 text-xs"><input type="checkbox" checked={captions} onChange={e=>setCaptions(e.target.checked)}/>Show subtitles in preview and export</label>
              <label className="block max-w-sm"><span className="label">CAPTION STYLE</span><select className="field" value={subtitleStyle} onChange={e=>setSubtitleStyle(e.target.value as typeof subtitleStyle)}><option value="karaoke">Karaoke word highlight</option><option value="bold">Bold captions</option><option value="minimal">Minimal captions</option></select></label>
              <div className="rounded-xl border border-white/10 bg-black/20 p-5 text-center"><span className="text-[10px] text-zinc-500">PREVIEW</span><p className="mt-4 text-lg font-extrabold">{active.text.split(/\s+/).slice(0,8).map((w,i)=><span key={i} className={subtitleStyle==="karaoke"&&i===2?"rounded bg-fuchsia-600 px-1":" "}>{w} </span>)}</p></div>
              <p className="text-xs text-zinc-500">Current renderer supports animated word-by-word highlight. Style selection is a preview preference; the existing canvas caption renderer remains unchanged.</p>
            </div>
          )}
          {tab === "export" && (
            <div className="space-y-5 text-sm">
              <label className="flex items-center gap-3"><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} />Word-by-word captions dikhao</label>
              <label className="flex items-center gap-3"><input type="checkbox" checked={voicePreview} onChange={(e) => setVoicePreview(e.target.checked)} />Preview me selected browser voice (sirf preview, export me nahi aati)</label>
              <div className="grid gap-3 rounded-2xl border border-white/10 bg-white/[.03] p-4 md:grid-cols-2">
                <label className="block"><span className="label">VOICE / SPEAKER</span><select className="field" value={selectedVoice} onChange={(e) => setSelectedVoice(e.target.value)} disabled={!voiceOptions.length}><option value="">Default browser voice</option>{voiceOptions.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}{v.default ? " · Default" : ""}</option>)}</select><span className="mt-1 block text-xs text-zinc-500">{voiceOptions.length ? `${voiceOptions.length} browser voices detected. Hindi/English options device ke hisaab se vary karenge.` : "Is browser/device ne abhi speech voices provide nahi ki hain."}</span></label>
                <label className="block"><span className="label">SPEECH RATE · {voiceRate.toFixed(2)}×</span><input className="w-full accent-fuchsia-500" type="range" min="0.7" max="1.3" step="0.05" value={voiceRate} onChange={(e) => setVoiceRate(Number(e.target.value))} /></label>
                <label className="block"><span className="label">VOICE PITCH · {voicePitch.toFixed(2)}</span><input className="w-full accent-fuchsia-500" type="range" min="0.7" max="1.4" step="0.05" value={voicePitch} onChange={(e) => setVoicePitch(Number(e.target.value))} /></label>
                <button type="button" onClick={() => { if (!("speechSynthesis" in window)) return; window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(active.text || "Namaste! ReelMind AI mein aapka swagat hai."); const v = voiceOptions.find((x) => x.voiceURI === selectedVoice); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "hi-IN"; u.rate = voiceRate; u.pitch = voicePitch; window.speechSynthesis.speak(u); }} className="self-end rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 px-4 py-2 text-sm font-bold hover:bg-fuchsia-500/20">▶ Test selected voice</button>
              </div>
              <label className="block max-w-xs"><span className="label">QUALITY</span><select className="field" value={quality} onChange={(e) => setQuality(Number(e.target.value))}><option value={0.667}>720p (fast, phone-safe)</option><option value={1}>1080p (heavy)</option></select></label>
              <ol className="list-decimal space-y-1 pl-5 text-zinc-400">
                <li>Script banao ya dialogue edit karo.</li>
                <li>Har scene me ElevenLabs/TTS ki audio attach karo (lip-sync audio se hota hai).</li>
                <li>Export WebM dabao, video khatam hone tak tab khula rakho.</li>
              </ol>
              <p className="text-xs leading-5 text-zinc-500">Ye 2D vector animation hai jo browser me render hoti hai. Project text/characters autosave hote hain; audio files refresh ke baad dobara attach karni padti hain.</p>
            </div>
          )}
        </section>
      </div>
      <section className="mx-auto mb-8 w-full max-w-7xl px-4">
        <div className="glass overflow-hidden rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between"><b className="text-xs tracking-wider">TIMELINE</b><button onClick={addScene} className="rounded-lg border border-white/15 px-3 py-1 text-xs">＋ Add Scene</button></div>
          <div className="space-y-2 overflow-x-auto">
            <div className="flex min-w-[600px] items-stretch gap-2"><span className="w-24 shrink-0 self-center text-[10px] text-zinc-500">VISUALS</span>{project.scenes.map((s,i)=><button key={s.id} onClick={()=>selectScene(s)} style={{flex:Math.max(.5,s.duration)}} className={`min-w-0 rounded-lg border p-2 text-left text-[10px] ${s.id===active.id?"border-fuchsia-400 bg-fuchsia-500/15":"border-white/10 bg-white/[.03]"}`}>Scene {i+1}: {s.title}<div className="text-zinc-500">{s.duration}s</div></button>)}</div>
            <div className="flex min-w-[600px] items-stretch gap-2"><span className="w-24 shrink-0 self-center text-[10px] text-zinc-500">SUBTITLES</span>{project.scenes.map(s=><div key={s.id} style={{flex:Math.max(.5,s.duration)}} className="min-w-0 truncate rounded-lg border border-sky-400/20 bg-sky-500/10 p-2 text-[9px] text-sky-100">{s.text}</div>)}</div>
            <div className="flex min-w-[600px] items-stretch gap-2"><span className="w-24 shrink-0 self-center text-[10px] text-zinc-500">VOICEOVER</span>{project.scenes.map(s=><div key={s.id} style={{flex:Math.max(.5,s.duration)}} className="min-w-0 rounded-lg border border-violet-400/20 bg-violet-500/10 p-2 text-[9px] text-violet-100">{audioNames[s.id]||"＋ Add voiceover"}</div>)}</div>
            <div className="flex min-w-[600px] items-center gap-2"><span className="w-24 shrink-0 text-[10px] text-zinc-500">BGM & SFX</span><div className="w-full rounded-lg border border-cyan-400/20 bg-cyan-500/10 p-2 text-[9px] text-cyan-100">♫ {bgmName||"No BGM"} · ✦ {Object.values(sfxName).join(", ")||"No SFX"}</div></div>
          </div>
        </div>
      </section>
    </main>
  );
}
