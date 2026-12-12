"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { drawCharacter, renderFrame, sceneAt, totalDuration, VH, VW } from "../../lib/shorts/engine";
import { buildLocalScript, toScenes, type RawScene, type ScriptStyle } from "../../lib/shorts/script";
import { BACKGROUND_PRESETS } from "../../lib/shorts/backgrounds";
import { BGS, CAMERAS, FXS, HAIR_STYLES, MOODS, characterPresets, starterCharacters, starterScenes, uid, type Character, type Mood, type Project, type Scene } from "../../lib/shorts/types";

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
function CharacterAvatar({ character, size = "small", mood = "happy", fullBody = false }: { character: Character; size?: "small" | "large"; mood?: Mood; fullBody?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas=ref.current, ctx=canvas?.getContext("2d"); if(!canvas||!ctx)return;
    const w=canvas.width,h=canvas.height;
    const baseY=size==="large"?(fullBody?365:390):110; const scale=size==="large"?(fullBody?.47:.54):.22;
    let raf=0; const start=performance.now();
    const paint=(now:number)=>{
      const g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,"#40305d");g.addColorStop(1,"#17283d");ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      const t=(now-start)/1000;
      drawCharacter(ctx,character,w/2,baseY,scale,t,0,mood,1,false);
      if(size==="large") raf=requestAnimationFrame(paint);
    };
    paint(performance.now());
    return ()=>{if(raf)cancelAnimationFrame(raf);};
  },[character,size,mood,fullBody]);
  return <canvas ref={ref} width={size==="large"?540:120} height={size==="large"?(fullBody?560:440):120} className="h-full w-full" aria-label={character.name}/>;
}
async function compressCharacterArtwork(file: File, chromaKey = false): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024) throw new Error("Unsupported image");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 768 / bitmap.width, 1152 / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  if (chromaKey) {
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = frame.data;
    for (let i = 0; i < px.length; i += 4) {
      const r=px[i], g=px[i+1], b=px[i+2];
      if (g > 105 && g > r * 1.38 && g > b * 1.28 && g - Math.max(r,b) > 42) px[i+3] = 0;
    }
    ctx.putImageData(frame,0,0);
  }
  let data = canvas.toDataURL("image/webp", .86);
  if (data.length > 1_100_000) data = canvas.toDataURL("image/webp", .68);
  if (data.length > 1_500_000) throw new Error("Image too large after compression");
  return data;
}
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
type StoredAudioAsset = { key: string; name: string; blob: Blob };
const AUDIO_DB = "reelmind-shorts-audio-v1";
const AUDIO_STORE = "assets";
const VOICE_GROUPS = [
  { id: "hi", label: "Hindi · हिंदी" },
  { id: "bho", label: "Bhojpuri · भोजपुरी" },
  { id: "en-in", label: "Indian English" },
  { id: "other-in", label: "Other Indian languages" },
  { id: "international", label: "International voices" },
] as const;
type VoiceGroup = "all" | typeof VOICE_GROUPS[number]["id"];
function voiceMatchesGroup(v: SpeechSynthesisVoice, group: VoiceGroup) {
  const lang = v.lang.toLowerCase();
  if (group === "all") return true;
  if (group === "hi") return lang.startsWith("hi");
  if (group === "bho") return lang.startsWith("bho") || /bhojpuri/i.test(v.name);
  if (group === "en-in") return lang === "en-in";
  if (group === "other-in") return lang.endsWith("-in") && !lang.startsWith("hi") && lang !== "en-in" && !lang.startsWith("bho");
  return !lang.endsWith("-in") && !lang.startsWith("hi") && !lang.startsWith("bho");
}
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
  const [voiceLanguageFilter, setVoiceLanguageFilter] = useState<VoiceGroup>("all");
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
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [micMessage, setMicMessage] = useState("");
  const [topic, setTopic] = useState("");
  const [style, setStyle] = useState<ScriptStyle>("emotional");
  const [aiBusy, setAiBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [selectedCharacterId, setSelectedCharacterId] = useState(starterCharacters[3].id);
  const [customizerTab, setCustomizerTab] = useState<"appearance"|"voice"|"poses">("appearance");
  const [previewMood, setPreviewMood] = useState<Mood>("happy");
  const [previewMode, setPreviewMode] = useState<"half"|"full">("half");
  const [showPresetLibrary, setShowPresetLibrary] = useState(false);
  const [presetFilter, setPresetFilter] = useState("All");
  const [characterPrompt, setCharacterPrompt] = useState("");
  const [characterAiBusy, setCharacterAiBusy] = useState(false);
  const [backgroundSearch, setBackgroundSearch] = useState("");
  const [backgroundCategory, setBackgroundCategory] = useState("All");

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
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micChunksRef = useRef<Blob[]>([]);
  const ampRef = useRef(0);
  const playingRef = useRef(false);
  const voiceRef = useRef(voicePreview);

  const total = totalDuration(project);
  const active = project.scenes.find((s) => s.id === activeId) ?? project.scenes[0];
  const selectedCharacter = project.characters.find((c) => c.id === selectedCharacterId) ?? project.characters[0];
  const presetCategories = ["All","Students","Professions","Family","Creative","Fantasy","Animals"];
  const backgroundCategories = ["All", ...Array.from(new Set(BACKGROUND_PRESETS.map((item) => item.category)))];
  const visibleBackgrounds = BACKGROUND_PRESETS.filter((item) => (backgroundCategory === "All" || item.category === backgroundCategory) && (item.name.toLowerCase().includes(backgroundSearch.toLowerCase()) || item.category.toLowerCase().includes(backgroundSearch.toLowerCase())));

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
      setSelectedVoice((current) => current && all.some((v) => v.voiceURI === current) ? current : (all.find((v) => v.lang.toLowerCase().startsWith("hi")) ?? all.find((v) => v.lang.toLowerCase() === "en-in") ?? all[0])?.voiceURI ?? "");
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
    const redrawPremiumArt = () => draw(tRef.current);
    window.addEventListener("reelmind-character-art-loaded", redrawPremiumArt);
    return () => window.removeEventListener("reelmind-character-art-loaded", redrawPremiumArt);
  }, [draw]);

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
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(info.scene.text);
          const chosen = voiceOptions.find((v) => v.voiceURI === voicePrefsRef.current.selectedVoice);
          const speaker = proj.characters.find((c) => c.id === info.scene.speakerId);
          const speakerVoice = voiceOptions.find((v) => v.voiceURI === speaker?.voiceURI) ?? chosen;
          if (speakerVoice) { u.voice = speakerVoice; u.lang = speakerVoice.lang; } else { u.lang = "hi-IN"; }
          u.rate = speaker?.voiceRate ?? voicePrefsRef.current.voiceRate; u.pitch = speaker?.voicePitch ?? voicePrefsRef.current.voicePitch; window.speechSynthesis.speak(u);
        }
      }
      draw(t, amp);
      if (performance.now() - lastUi > 120) { lastUi = performance.now(); setUiT(t); }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); if (micRecorderRef.current && micRecorderRef.current.state !== "inactive") micRecorderRef.current.stop(); micStreamRef.current?.getTracks().forEach((track) => track.stop()); }, []);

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
  const generatePremiumArtwork = async () => {
    if (characterPrompt.trim().length < 8 || characterAiBusy) return;
    setCharacterAiBusy(true); setStatus("Premium character artwork generate ho raha hai. Ismein thoda samay lag sakta hai...");
    try {
      const response = await fetch("/api/character-image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:characterPrompt,name:selectedCharacter.name})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Image generation failed");
      const file = new File([Uint8Array.from(atob(data.image),ch=>ch.charCodeAt(0))], "reelmind-character.png", {type:data.mimeType||"image/png"});
      const artwork = await compressCharacterArtwork(file,true);
      patchChar(selectedCharacter.id,{renderMode:"realistic",artwork,artworkExpressions:{}});
      setStatus("Premium artwork generated and applied. Transparent background processed; upload expression variants for mood-specific faces.");
    } catch(error) {
      setStatus(error instanceof Error ? error.message : "Premium artwork generation failed.");
    } finally { setCharacterAiBusy(false); }
  };

  const generateCharacterFromPrompt = async () => {
    if (!characterPrompt.trim() || characterAiBusy) return;
    setCharacterAiBusy(true); setStatus("AI character design ban raha hai...");
    try {
      const response = await fetch("/api/character-design", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({prompt:characterPrompt,name:selectedCharacter.name}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI character design unavailable");
      const next = { name:String(data.name||"AI Character").slice(0,24), kind:data.kind, look:{...selectedCharacter.look,...data.look}, defaultPose:data.defaultPose };
      if (projectRef.current.characters.length >= 24) patchChar(selectedCharacter.id,next);
      else {
        const created: Character = { id:uid("c"), ...next };
        setProject(p=>({...p,characters:[...p.characters,created]}));
        setSelectedCharacterId(created.id);
      }
      setCharacterPrompt("");
      setStatus("AI character design ready! Character rig preview mein apply ho gaya.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "AI character design failed. Please retry.");
    } finally { setCharacterAiBusy(false); }
  };

  const addChar = (preset?: typeof characterPresets[number]) => {
    if (projectRef.current.characters.length >= 24) { setStatus("Ek project mein maximum 24 characters add kar sakte ho."); return; }
    const next: Character = preset ? { id: uid("c"), name: preset.name, kind: preset.kind, look: { ...preset.look } } : { id: uid("c"), name: `Custom Character ${projectRef.current.characters.length + 1}`, kind: "custom", look: { ...starterCharacters[0].look, accent: "#06b6d4", outfit: "#0e7490" } };
    setProject((p) => ({ ...p, characters: [...p.characters, next] }));
    setSelectedCharacterId(next.id); setTab("characters");
    setStatus(`${next.name} character add ho gaya.`);
  };

  const attachAudioToScene = async (file: File, sceneId: string) => {
    try {
      const kit = ensureAudio(); const buf = await kit.ctx.decodeAudioData(await file.arrayBuffer());
      buffersRef.current.set(sceneId, buf); setAudioNames((n) => ({ ...n, [sceneId]: file.name }));
      await saveAudioAsset(`voice:${sceneId}`, file);
      patchScene(sceneId, { duration: Math.ceil((buf.duration + 0.4) * 10) / 10 });
      setStatus(`Voiceover attached: ${file.name} (${buf.duration.toFixed(1)}s). It will be included in preview and export.`);
    } catch { setStatus("Audio decode nahi hui. MP3, WAV, M4A ya browser-recorded WebM try karo."); }
  };
  const attachAudio = (file: File) => attachAudioToScene(file, active.id);

  const startVoiceRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicMessage("Is browser mein microphone recording supported nahi hai. Chrome/Edge ka latest version try karo.");
      return;
    }
    try {
      const sceneId = active.id;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      micStreamRef.current = stream;
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      micChunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) micChunksRef.current.push(event.data); };
      recorder.onerror = () => { setMicMessage("Recording mein error aaya. Microphone permission aur device check karo."); };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        micStreamRef.current = null;
        setIsRecordingVoice(false);
        const type = recorder.mimeType || "audio/webm";
        const blob = new Blob(micChunksRef.current, { type });
        micChunksRef.current = [];
        if (blob.size < 1000) { setMicMessage("Recording bahut chhoti thi. Dialogue dobara record karo."); return; }
        const ext = type.includes("ogg") ? "ogg" : "webm";
        const file = new File([blob], `my-voice-${sceneId}.${ext}`, { type });
        setMicMessage("Recording saved. Preview mein suno; export mein bhi include hogi.");
        void attachAudioToScene(file, sceneId);
      };
      micRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecordingVoice(true);
      setMicMessage("Recording… apna dialogue bolo. Stop dabane par audio scene se attach ho jayegi.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Microphone permission nahi mili.";
      setMicMessage(message.includes("NotAllowed") ? "Microphone permission blocked hai. Browser address bar se Microphone → Allow karo." : "Microphone start nahi hua. Device aur permission check karo.");
    }
  };
  const stopVoiceRecording = () => {
    if (micRecorderRef.current && micRecorderRef.current.state !== "inactive") micRecorderRef.current.stop();
    else { micStreamRef.current?.getTracks().forEach((track) => track.stop()); micStreamRef.current = null; setIsRecordingVoice(false); }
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
            <button disabled={exporting} onClick={() => { const missing=project.scenes.filter(s=>!buffersRef.current.has(s.id)); if(missing.length){setStatus(`${missing.length} scene(s) mein voiceover missing hai. Audio tab mein har dialogue record ya attach karo; browser TTS export mein include nahi hoti.`);setTab("audio");return;} void startPlayback(0,true); }} className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 py-3 text-sm font-bold hover:bg-fuchsia-500/20 disabled:opacity-50">{exporting ? "Exporting…" : "⬇ Export WebM"}</button>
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
              <div className="rounded-2xl border border-fuchsia-400/20 bg-fuchsia-500/[.04] p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div><p className="text-xs font-extrabold tracking-wide">150+ CINEMATIC BACKGROUNDS</p><p className="text-[10px] text-zinc-400">15 categories · choose a scene background for this shot</p></div>
                  <span className="rounded-full border border-fuchsia-400/30 px-2 py-1 text-[10px] text-fuchsia-200">{visibleBackgrounds.length} results</span>
                </div>
                <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr]">
                  <input className="field" value={backgroundSearch} onChange={e=>setBackgroundSearch(e.target.value)} placeholder="Search backgrounds..." />
                  <select className="field" value={backgroundCategory} onChange={e=>setBackgroundCategory(e.target.value)}>{backgroundCategories.map(cat=><option key={cat} value={cat}>{cat}</option>)}</select>
                </div>
                <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
                  {visibleBackgrounds.map(item=><button key={item.id} type="button" onClick={()=>patchScene(active.id,{backgroundPresetId:item.id})} className={`overflow-hidden rounded-xl border text-left transition ${active.backgroundPresetId===item.id?"border-fuchsia-300 ring-2 ring-fuchsia-500/30":"border-white/10 hover:border-white/30"}`}>
                    <span className="block h-12" style={{background:`linear-gradient(135deg, ${item.colors[0]}, ${item.colors[1]} 58%, ${item.colors[2]})`}} />
                    <span className="block truncate px-2 py-1.5 text-[10px] font-semibold">{item.name}</span>
                    <span className="block truncate px-2 pb-2 text-[9px] text-zinc-500">{item.category}</span>
                  </button>)}
                </div>
                <button type="button" onClick={()=>patchScene(active.id,{backgroundPresetId:undefined})} className="mt-2 rounded-lg border border-white/15 px-3 py-2 text-[10px]">Use classic background instead</button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Select label="SEATING / FURNITURE" value={active.seat??"none"} options={["none","chair","bench","sofa"] as const} onChange={(v)=>patchScene(active.id,{seat:v})} />
                <div className="self-end rounded-xl border border-white/10 bg-white/[.03] p-3 text-[10px] text-zinc-400">Choose Chair, Bench or Sofa. Both scene characters will be placed in a seated pose.</div>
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

          {tab === "characters" && selectedCharacter && (
            <div className="grid gap-4 xl:grid-cols-[220px_minmax(280px,1fr)_270px]">
              <aside className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                <div><p className="text-[10px] font-bold tracking-widest text-zinc-400">SAVED CHARACTERS</p><p className="mt-1 text-sm font-bold">Your Cast ({project.characters.length}/24)</p></div>
                <button onClick={() => addChar()} disabled={project.characters.length>=24} className="gradient-button w-full rounded-xl px-3 py-2.5 text-xs font-bold disabled:opacity-40">＋ Create New Character</button>
                <div className="max-h-[440px] space-y-2 overflow-y-auto pr-1">
                  {project.characters.map(c=><div key={c.id} className={`flex items-center gap-2 rounded-xl border p-2 ${selectedCharacter.id===c.id?"border-fuchsia-400 bg-fuchsia-500/10":"border-white/10 bg-white/[.025]"}`}>
                    <button onClick={()=>setSelectedCharacterId(c.id)} className="h-[66px] w-[66px] shrink-0 overflow-hidden rounded-lg bg-violet-950"><CharacterAvatar character={c}/></button>
                    <button onClick={()=>setSelectedCharacterId(c.id)} className="min-w-0 flex-1 text-left"><span className="block truncate text-xs font-bold">{c.name}</span><span className="mt-1 block text-[9px] text-zinc-400">{c.kind??"Custom"} · {c.id===active.speakerId?"Speaker":c.id===active.listenerId?"Listener":"Character"}</span></button>
                    <div className="flex flex-col gap-1"><button title="Duplicate" onClick={()=>{const copy:Character={...c,id:uid("c"),name:c.name+" Copy",look:{...c.look}};setProject(p=>({...p,characters:[...p.characters,copy]}));setSelectedCharacterId(copy.id);}} className="rounded p-1 text-xs">▢</button><button title="Delete" onClick={()=>{if(project.characters.length<=1)return;const remaining=project.characters.filter(x=>x.id!==c.id);setProject(p=>({...p,characters:remaining,scenes:p.scenes.map(s=>({...s,speakerId:s.speakerId===c.id?remaining[0].id:s.speakerId,listenerId:s.listenerId===c.id?"":s.listenerId}))}));setSelectedCharacterId(remaining[0].id);}} className="rounded p-1 text-xs text-red-300">⌫</button></div>
                  </div>)}
                </div>
                <button onClick={()=>setShowPresetLibrary(v=>!v)} className="w-full rounded-xl border border-dashed border-fuchsia-400/40 px-3 py-2 text-xs font-bold text-fuchsia-200">{showPresetLibrary?"Hide":"＋ Browse Character Presets"} · 21+</button>
                {showPresetLibrary&&<div className="space-y-2"><div className="flex flex-wrap gap-1">{presetCategories.map(cat=><button key={cat} onClick={()=>setPresetFilter(cat)} className={`rounded-full px-2 py-1 text-[9px] ${presetFilter===cat?"gradient-button":"border border-white/10 text-zinc-400"}`}>{cat}</button>)}</div><div className="grid grid-cols-2 gap-2">{characterPresets.filter(p=>presetFilter==="All"||p.category===presetFilter).map(p=><button key={p.name} onClick={()=>addChar(p)} disabled={project.characters.length>=24} className="rounded-lg border border-white/10 bg-white/[.03] p-2 text-left text-[10px] disabled:opacity-40"><span className="mb-1 block text-lg">{({student:"🎒",teacher:"📚",doctor:"🩺",police:"👮",farmer:"🌾",grandfather:"👴",grandmother:"👵",business:"💼",artist:"🎨",athlete:"🏅",chef:"👨‍🍳",astronaut:"🚀",royal:"👑",hero:"🦸",villain:"🦹",robot:"🤖",cat:"🐱",dog:"🐶",fairy:"🧚",custom:"✨"} as Record<string,string>)[p.kind]}</span><b>{p.name}</b><span className="mt-1 block text-[9px] text-fuchsia-300">＋ Add</span></button>)}</div></div>}
              </aside>
              <section className="min-w-0 space-y-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-bold tracking-widest text-zinc-400">CHARACTER PREVIEW & RIGGING STAGE</p><p className="mt-1 text-sm font-bold">Character Preview — {selectedCharacter.name}</p></div><div className="flex gap-1 rounded-lg border border-white/10 p-1"><button onClick={()=>setPreviewMode("half")} className={`rounded-md px-2 py-1 text-[10px] ${previewMode==="half"?"gradient-button":""}`}>Half-Body</button><button onClick={()=>setPreviewMode("full")} className={`rounded-md px-2 py-1 text-[10px] ${previewMode==="full"?"gradient-button":""}`}>Full-Body</button></div></div>
                <div className="relative flex h-[350px] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-slate-700 to-slate-900"><div className="absolute inset-0 opacity-20" style={{backgroundImage:"linear-gradient(rgba(255,255,255,.15) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.15) 1px,transparent 1px)",backgroundSize:"24px 24px"}}/><div className="relative z-10 h-full w-full max-w-[430px]"><CharacterAvatar character={selectedCharacter} size="large" mood={previewMood} fullBody={previewMode==="full"}/></div><div className="pointer-events-none absolute inset-[8%] border border-dashed border-white/20"/></div>
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold">Lip-Sync & Eye-Blink Test</p><span className="text-[10px] text-emerald-300">● Auto Blink Preview</span></div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[.03] p-2"><span className="text-[10px] text-zinc-300">Preview Stage · Character rig</span><button onClick={()=>{if(!("speechSynthesis" in window))return;window.speechSynthesis.cancel();const v=voiceOptions.find(x=>x.voiceURI===selectedCharacter.voiceURI);const lang=(v?.lang??"hi-IN").toLowerCase();const sample=lang.startsWith("bho")?"का हाल बा? हम "+selectedCharacter.name+" हईं।":lang.startsWith("hi")?"नमस्ते! मैं "+selectedCharacter.name+" हूँ। ReelMind में आपका स्वागत है।":"Hello! I am "+selectedCharacter.name+". Welcome to ReelMind.";const u=new SpeechSynthesisUtterance(sample);if(v){u.voice=v;u.lang=v.lang;}else u.lang="hi-IN";u.rate=selectedCharacter.voiceRate??1;u.pitch=selectedCharacter.voicePitch??1;window.speechSynthesis.speak(u);}} className="rounded-lg border border-violet-400/30 px-3 py-2 text-[10px] text-violet-200">♫ Test Character Voice</button></div>
                <div><p className="mb-2 text-[10px] font-bold text-zinc-400">EXPRESSION QUICK-SWITCHES</p><div className="flex flex-wrap gap-2">{([{m:"happy",label:"😊 Happy"},{m:"sad",label:"😢 Sad"},{m:"surprised",label:"😮 Surprised"},{m:"angry",label:"😠 Angry"},{m:"calm",label:"😌 Confessional"}] as const).map(x=><button key={x.m} onClick={()=>setPreviewMood(x.m)} className={`rounded-lg border px-3 py-2 text-[10px] ${previewMood===x.m?"border-fuchsia-400 bg-fuchsia-500/15":"border-white/10"}`}>{x.label}</button>)}</div></div>
              </section>
              <aside className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                <p className="text-[10px] font-bold tracking-widest text-zinc-400">CHARACTER CUSTOMIZER</p>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 p-1">{([{id:"appearance",label:"Appearance"},{id:"voice",label:"Default Voice"},{id:"poses",label:"Poses & Gestures"}] as const).map(x=><button key={x.id} onClick={()=>setCustomizerTab(x.id)} className={`rounded-md px-1 py-2 text-[9px] ${customizerTab===x.id?"bg-violet-500/30 text-white":"text-zinc-400"}`}>{x.label}</button>)}</div>
                {customizerTab==="appearance"&&<div className="space-y-3">
                   <div className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/[.06] p-3"><p className="label">CHARACTER RENDER MODE</p><div className="mt-2 grid grid-cols-2 gap-2"><button type="button" onClick={()=>patchChar(selectedCharacter.id,{renderMode:"cartoon"})} className={`rounded-lg border px-3 py-2 text-xs font-bold ${selectedCharacter.renderMode!=="realistic"?"border-fuchsia-400 bg-fuchsia-500/20 text-white":"border-white/10 text-zinc-400"}`}>🎨 Cartoon</button><button type="button" onClick={()=>patchChar(selectedCharacter.id,{renderMode:"realistic"})} className={`rounded-lg border px-3 py-2 text-xs font-bold ${selectedCharacter.renderMode==="realistic"?"border-fuchsia-400 bg-fuchsia-500/20 text-white":"border-white/10 text-zinc-400"}`}>📸 Realistic</button></div><p className="mt-2 text-[9px] leading-4 text-zinc-400">{selectedCharacter.renderMode==="realistic"?(selectedCharacter.artwork?"Realistic artwork active.":"Realistic mode selected — upload character artwork below to activate the photo-based look."):"Cartoon rig active. Select Realistic and upload artwork to use an image-based character."}</p></div>
                  <label className="block"><span className="label">CHARACTER NAME</span><input className="field" value={selectedCharacter.name} onChange={e=>patchChar(selectedCharacter.id,{name:e.target.value.slice(0,24)})}/></label>
                  <div className="rounded-xl border border-violet-400/25 bg-violet-500/[.07] p-3">
                    <p className="label">✦ AI CHARACTER GENERATOR</p>
                    <textarea className="field mt-2 min-h-20" maxLength={700} value={characterPrompt} onChange={e=>setCharacterPrompt(e.target.value)} placeholder="Example: 22 saal ka Indian college student, curly black hair, round glasses, olive hoodie, friendly confident personality..."/>
                    <button type="button" onClick={()=>void generateCharacterFromPrompt()} disabled={characterAiBusy||characterPrompt.trim().length<8} className="gradient-button mt-2 w-full rounded-lg px-3 py-2.5 text-[11px] font-bold disabled:opacity-40">{characterAiBusy?"Designing character…":"✦ Generate Character with AI"}</button>
                    <p className="mt-2 text-[9px] leading-4 text-zinc-500">Gemini AI character ka look, colours, profession, hairstyle aur rig pose design karta hai. Neeche wala Generate Premium button image model se artwork banata hai; uploaded voice track se mouth movement drive hota hai.</p>
                  </div>
                  <div className="rounded-xl border border-fuchsia-400/25 bg-fuchsia-500/[.06] p-3">
                    <p className="label">REALISTIC CHARACTER STUDIO · FREE UPLOAD</p>
                    <p className="mb-2 text-[10px] leading-4 text-zinc-400">Apni photo ya kisi free image generator se banayi hui full-body character image upload karo. Upload aur scene preview ke liye koi paid API nahi chahiye. Transparent PNG/WebP best rahega. Same face, hair aur outfit ke saath expression images add kar sakte ho.</p>
                    <label className="block cursor-pointer rounded-lg border border-fuchsia-400/40 px-3 py-2 text-center text-[10px] font-bold text-fuchsia-100 hover:bg-fuchsia-500/10">＋ Upload Premium Character (PNG / WebP)
                      <input type="file" accept="image/png,image/webp,image/jpeg" className="hidden" onChange={async e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;try{const art=await compressCharacterArtwork(file);patchChar(selectedCharacter.id,{renderMode:"realistic",artwork:art,artworkExpressions:{}});setStatus("Realistic character artwork added. Vector look settings are preserved; upload expression variants for mood changes.");}catch{setStatus("Image process nahi hui. PNG, WebP ya JPG image try karo (max 12 MB).");}}}/>
                    </label>
                    <button type="button" onClick={()=>void generatePremiumArtwork()} disabled={characterAiBusy||characterPrompt.trim().length<8} className="gradient-button mt-2 w-full rounded-lg px-3 py-2.5 text-[10px] font-bold disabled:opacity-40">{characterAiBusy?"Generating artwork…":"✦ Generate Premium 3D-style Artwork"}</button>
                    <p className="mt-1 text-[9px] leading-4 text-amber-200/75">Image generation may consume Gemini API quota/billing. Requires GEMINI_API_KEY and image-model access on Vercel.</p>
                    {selectedCharacter.artwork&&<div className="mt-2 flex items-center justify-between gap-2"><span className="text-[10px] text-emerald-300">✓ Premium artwork active</span><button onClick={()=>patchChar(selectedCharacter.id,{renderMode:"cartoon",artwork:undefined,artworkExpressions:undefined})} className="text-[10px] text-red-300">Remove artwork</button></div>}
                    <label className="mt-3 block cursor-pointer rounded-lg border border-white/15 px-3 py-2 text-center text-[10px] hover:bg-white/5">＋ Add “{previewMood}” expression image
                      <input type="file" accept="image/png,image/webp,image/jpeg" className="hidden" onChange={async e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;try{const art=await compressCharacterArtwork(file);patchChar(selectedCharacter.id,{artworkExpressions:{...(selectedCharacter.artworkExpressions??{}),[previewMood]:art}});setStatus(previewMood+" expression artwork added.");}catch{setStatus("Expression image process nahi hui. PNG/WebP/JPG try karo.");}}}/>
                    </label>
                    <p className="mt-2 text-[9px] text-zinc-500">{Object.keys(selectedCharacter.artworkExpressions??{}).length} mood expression(s) added · Missing expressions use the main artwork.</p>
                    <p className="mt-1 text-[9px] text-amber-200/80">Note: Uploaded artwork is image-based. For true talking lip-sync and editable 3D rigging, a multi-mouth/expression rig or AI animation provider is still required.</p>
                  </div>
                  <div><p className="label">Hairstyle</p><div className="grid grid-cols-5 gap-1">{HAIR_STYLES.map((h,i)=><button key={h} onClick={()=>patchLook(selectedCharacter,{hairStyle:h})} className={`rounded-lg border p-2 text-base ${selectedCharacter.look.hairStyle===h?"border-fuchsia-400 bg-fuchsia-500/15":"border-white/10"}`}>{["💇","💇‍♂️","👩","👱","🧢"][i]}</button>)}</div></div>
                  <div><p className="label">Hair Color</p><div className="flex flex-wrap gap-2">{["#211813","#171717","#70452b","#b7b7b7","#9333ea","#db2777"].map(col=><button key={col} onClick={()=>patchLook(selectedCharacter,{hair:col})} className="h-6 w-6 rounded-full border border-white/40" style={{background:col}}/>)}</div></div>
                  <div><p className="label">Outfit & Clothes</p><div className="flex flex-wrap gap-1">{([{v:"tee",l:"Casual Tee"},{v:"jacket",l:"Jacket"},{v:"traditional",l:"Traditional"},{v:"uniform",l:"Uniform"},{v:"dress",l:"Dress"},{v:"armor",l:"Hero Suit"}] as const).map(x=><button key={x.v} onClick={()=>patchLook(selectedCharacter,{outfitStyle:x.v})} className={`rounded-lg border px-2 py-1.5 text-[9px] ${selectedCharacter.look.outfitStyle===x.v?"border-fuchsia-400 bg-fuchsia-500/15":"border-white/10"}`}>{x.l}</button>)}</div><div className="mt-2 flex flex-wrap gap-2">{["#a855f7","#1f2937","#dc2626","#16a34a","#0ea5e9","#f97316","#ec4899"].map(col=><button key={col} onClick={()=>patchLook(selectedCharacter,{outfit:col})} className="h-6 w-6 rounded-full border border-white/40" style={{background:col}}/>)}</div></div>
                  <div><p className="label">Accessories & Face</p><div className="grid grid-cols-3 gap-1">{([{v:"none",l:"No Accessory"},{v:"headband",l:"Headband"},{v:"earrings",l:"Earrings"},{v:"scarf",l:"Scarf"},{v:"crown",l:"Crown"},{v:"mask",l:"Mask"}] as const).map(x=><button key={x.v} onClick={()=>patchLook(selectedCharacter,{accessory:x.v})} className={`rounded-lg border px-1 py-2 text-[9px] ${(selectedCharacter.look.accessory??"none")===x.v?"border-fuchsia-400 bg-fuchsia-500/15":"border-white/10"}`}>{x.l}</button>)}</div></div>
                  <div><p className="label">Skin Tone</p><div className="flex flex-wrap gap-2">{["#f4cfae","#e8b88f","#c98c65","#a96845","#70452b"].map(col=><button key={col} onClick={()=>patchLook(selectedCharacter,{skin:col})} className="h-7 w-7 rounded-full border border-white/30" style={{background:col}}/>)}</div></div>
                  <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={selectedCharacter.look.glasses} onChange={e=>patchLook(selectedCharacter,{glasses:e.target.checked})}/> Glasses / Chashma</label>
                </div>}
                {customizerTab==="voice"&&<div className="space-y-3"><p className="text-xs font-bold">AI Voice: {selectedCharacter.name}</p><label className="block"><span className="label">VOICE LANGUAGE</span><select className="field" value={voiceLanguageFilter} onChange={e=>setVoiceLanguageFilter(e.target.value as VoiceGroup)}><option value="all">All installed voices</option>{VOICE_GROUPS.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}</select></label><label className="block"><span className="label">CHARACTER VOICE · DEVICE LIBRARY</span><select className="field" value={selectedCharacter.voiceURI??""} onChange={e=>patchChar(selectedCharacter.id,{voiceURI:e.target.value})}><option value="">Use Studio default voice</option>{(voiceLanguageFilter==="all"?VOICE_GROUPS:VOICE_GROUPS.filter(g=>g.id===voiceLanguageFilter)).map(group=><optgroup key={group.id} label={group.label}>{voiceOptions.filter(v=>voiceMatchesGroup(v,group.id)).map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}{v.localService?" · on-device":" · network"}</option>)}</optgroup>)}</select><span className="mt-1 block text-[10px] text-zinc-500">{voiceOptions.length} voices detected on this device. Language availability depends on Chrome/Windows installed speech voices.</span><button type="button" onClick={()=>{const list=window.speechSynthesis?.getVoices()??[];setVoiceOptions(list);setStatus(`${list.length} installed speech voices refreshed.`);}} className="mt-2 rounded-lg border border-white/15 px-3 py-2 text-[10px]">↻ Refresh device voices</button></label>{voiceLanguageFilter==="bho"&&!voiceOptions.some(v=>voiceMatchesGroup(v,"bho"))&&<p className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-2 text-[10px] text-amber-200">Is device par Bhojpuri TTS voice installed nahi hai. Bhojpuri dialogue ke liye apni recording Audio tab mein record/attach karo, ya compatible Bhojpuri TTS provider connect karo.</p>}<p className="rounded-lg border border-fuchsia-400/20 bg-fuchsia-500/[.05] p-2 text-[10px] text-zinc-300">Apni real voice ko dialogue ke saath record karne ke liye Audio tab → Record My Voice use karo. Voice sample upload ko cloned TTS samajhna sahi nahi hoga.</p><label className="block"><span className="label">PITCH · {selectedCharacter.voicePitch??1}x</span><input className="w-full accent-fuchsia-500" type="range" min=".5" max="2" step=".05" value={selectedCharacter.voicePitch??1} onChange={e=>patchChar(selectedCharacter.id,{voicePitch:Number(e.target.value)})}/></label><label className="block"><span className="label">SPEED · {selectedCharacter.voiceRate??1}x</span><input className="w-full accent-fuchsia-500" type="range" min=".6" max="1.5" step=".05" value={selectedCharacter.voiceRate??1} onChange={e=>patchChar(selectedCharacter.id,{voiceRate:Number(e.target.value)})}/></label><p className="text-[10px] text-zinc-500">Browser/device ke installed voices available hain. Exported video mein actual voice lane ke liye attached voiceover zaroori hai.</p></div>}
                {customizerTab==="poses"&&<div className="space-y-3"><p className="text-xs font-bold">Default Poses & Gestures</p><div className="grid grid-cols-2 gap-2">{([{v:"idle",l:"😐 Idle / Breathing"},{v:"explaining",l:"🗣 Explaining"},{v:"shocked",l:"😮 Shocked / Gasp"},{v:"thinking",l:"🤔 Thinking"},{v:"hands-hips",l:"🙌 Hands on Hips"},{v:"expressive",l:"😊 Expressive"},{v:"walking",l:"🚶 Walk"},{v:"running",l:"🏃 Run"},{v:"sitting",l:"🪑 Sit"},{v:"jumping",l:"⬆ Jump"},{v:"waving",l:"👋 Wave"},{v:"dancing",l:"💃 Dance"}] as const).map(x=><button key={x.v} onClick={()=>patchChar(selectedCharacter.id,{defaultPose:x.v})} className={`rounded-lg border p-2 text-[10px] ${(selectedCharacter.defaultPose??"idle")===x.v?"border-fuchsia-400 bg-fuchsia-500/15":"border-white/10"}`}>{x.l}</button>)}</div><p className="text-[10px] text-zinc-500">Pose profile is saved with this character and appears in the rig preview.</p></div>}
                <button onClick={()=>setStatus(`${selectedCharacter.name} saved automatically and synced to this story.`)} className="gradient-button w-full rounded-lg px-2 py-2 text-[10px] font-bold">Save Character & Sync to Story</button>
              </aside>
            </div>
          )}{tab === "audio" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-fuchsia-400/25 bg-fuchsia-500/[.06] p-4">
                <p className="label">RECORD YOUR OWN VOICE · {active.title}</p>
                <p className="mb-3 text-xs text-zinc-300">Scene speaker: <b>{nameOf(active.speakerId)}</b> · Dialogue: “{active.text}”</p>
                <div className="flex flex-wrap gap-2"><button type="button" disabled={isRecordingVoice} onClick={()=>void startVoiceRecording()} className="gradient-button rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-40">● Record My Voice</button><button type="button" disabled={!isRecordingVoice} onClick={stopVoiceRecording} className="rounded-xl border border-red-400/40 px-4 py-2 text-xs text-red-200 disabled:opacity-40">■ Stop & Save</button></div>
                {micMessage&&<p className="mt-2 text-[10px] text-zinc-300">{micMessage}</p>}
                <p className="mt-2 text-[10px] text-zinc-500">Recording browser microphone se hoti hai. Stop karte hi voiceover current scene ke saath save hoti hai aur WebM export mein mix hoti hai. Har scene ka dialogue alag record karo.</p>
              </div>
              <div className="rounded-2xl border border-violet-400/20 bg-violet-500/[.06] p-4">
                <p className="label">SCENE VOICEOVER · {active.title}</p>
                <p className="mb-3 text-xs text-zinc-400">MP3/WAV/M4A voiceover attach karo. Audio playback aur export ke mix mein include hogi; waveform aur mouth movement audio level se drive honge.</p>
                <div className="flex flex-wrap gap-2"><label className="cursor-pointer rounded-xl border border-fuchsia-400/40 px-4 py-2 text-xs">＋ Attach Voiceover<input type="file" accept="audio/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void attachAudio(f);e.target.value="";}}/></label>{audioNames[active.id]&&<><span className="self-center text-xs text-violet-200">♫ {audioNames[active.id]}</span><button onClick={removeAudio} className="text-xs text-red-300">Remove</button></>}</div>
                <div className="mt-4 flex h-12 items-center gap-[3px] overflow-hidden rounded-lg bg-black/30 px-3">{Array.from({length:90},(_,i)=><i key={i} className="w-1 shrink-0 rounded-full bg-violet-400/70" style={{height:`${8+((i*17)%34)}px`}}/>)}</div>
              </div>
              <div className="rounded-2xl border border-white/10 p-4"><p className="label">BACKGROUND MUSIC</p><p className="mb-3 text-xs text-zinc-400">{bgmName||"No BGM attached"} · Entire short ke neeche chalega.</p><div className="flex gap-2"><label className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs">＋ Add BGM<input type="file" accept="audio/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void attachBgm(f);e.target.value="";}}/></label><button onClick={()=>{bgmBufferRef.current=null;void deleteAudioAsset("bgm");setBgmName("");}} className="rounded-xl border border-red-400/20 px-3 py-2 text-xs text-red-300">Remove BGM</button></div></div>
              <div className="rounded-2xl border border-white/10 p-4"><p className="label">SOUND EFFECT · SELECTED SCENE</p><p className="mb-3 text-xs text-zinc-400">{sfxName[active.id]||"No SFX on this scene"}</p><div className="flex gap-2"><label className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs">✦ Add SFX<input type="file" accept="audio/*" className="hidden" onChange={e=>{const f=e.target.files?.[0];if(f)void attachSfx(f);e.target.value="";}}/></label><button onClick={()=>{sfxBuffersRef.current.delete(active.id);void deleteAudioAsset(`sfx:${active.id}`);setSfxName(n=>{const x={...n};delete x[active.id];return x;});}} className="rounded-xl border border-red-400/20 px-3 py-2 text-xs text-red-300">Remove</button></div></div>
              <label className="flex items-center gap-3 text-xs"><input type="checkbox" checked={loopPlayback} onChange={e=>setLoopPlayback(e.target.checked)}/>Loop playback and background music</label>
              <p className="text-xs text-amber-200">Important: Browser TTS is only for live preview; it is not captured in video export. Exported dialogue audio must be recorded with “Record My Voice” or attached as a scene voiceover. BGM/SFX are mixed separately.</p>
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
                <li>Har scene ka dialogue mic se record karo ya generated TTS audio attach karo.</li>
                <li>Export WebM dabao, video khatam hone tak tab khula rakho.</li>
              </ol>
              <p className="text-xs leading-5 text-zinc-500">Ye 2D vector animation hai jo browser me render hoti hai. Project text, characters aur scene audio isi browser ke local storage/IndexedDB mein save hote hain. Audio doosre device/browser mein automatically sync nahi hoti; browser data clear karne se local audio delete ho sakti hai.</p>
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
