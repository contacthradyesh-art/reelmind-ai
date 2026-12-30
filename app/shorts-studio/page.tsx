"use client";

import { webPhotoBackgrounds } from "../../lib/shorts/web-photos";
import { smartAct } from "../../lib/shorts/smart";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import StudioSwitcher from "../../components/StudioSwitcher";
import { drawCharacter, preloadPhotoBackgrounds, renderFrame, sceneAt, setAspect, totalDuration, VH, VW } from "../../lib/shorts/engine";
import { aspectDims, type Aspect } from "../../lib/shorts/canvas";
import FormatToggle from "../../components/shorts/FormatToggle";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";
import CaptionPicker from "../../components/shorts/CaptionPicker";
import ContextBar, { type Selection } from "../../components/shorts/ContextBar";
import Character3DStudio from "../../components/shorts/Character3DStudio";
import RealisticCharacterStudio from "../../components/shorts/RealisticCharacterStudio";
import ElementsPanel from "../../components/shorts/ElementsPanel";
import { drawBust3D } from "../../lib/shorts/char3d";
import PagesStrip from "../../components/shorts/PagesStrip";
import TemplatesPanel, { type AutoOpts } from "../../components/shorts/TemplatesPanel";
import ToolRail, { type Tool } from "../../components/shorts/ToolRail";
import { pickPhotoBackground } from "../../lib/shorts/auto-background";
import { hitElement, hitHandle } from "../../lib/shorts/elements";
import LyricsPanel from "../../components/shorts/LyricsPanel";
import { fitDurations } from "../../lib/shorts/lyrics";
import { captionBox, DEFAULT_CAPTION, ensureCaptionFont, type CaptionConfig, type CaptionEdit } from "../../lib/shorts/captions";
import { HISTORY_TOPICS } from "../../lib/shorts/history-templates";
import { PHOTO_BACKGROUNDS, PHOTO_CATEGORIES } from "../../lib/shorts/photo-backgrounds";
import { buildHistoryScript, buildLocalScript, toScenes, type RawScene, type ScriptStyle } from "../../lib/shorts/script";
import { BACKGROUND_PRESETS } from "../../lib/shorts/backgrounds";
import WorldPanel from "../../components/shorts/WorldPanel";
import SfxLibrary from "../../components/shorts/SfxLibrary";
import { synthSfx } from "../../lib/shorts/sfx";
import { autoDirect, pickSetForTopic } from "../../lib/shorts/world3d";
import StudioGuide from "../../components/shorts/StudioGuide";
import ModelImport from "../../components/shorts/ModelImport";
import { restoreModels } from "../../lib/shorts/model3d";
import YouTubePanel from "../../components/shorts/YouTubePanel";
import Timeline from "../../components/shorts/Timeline";
import AudioTab from "../../components/shorts/AudioTab";
import { BGS, CAMERAS, FXS, HAIR_STYLES, MOODS, characterPresets, starterCharacters, starterScenes, uid, type Character, type Mood, type Project, type Scene, type SceneElement } from "../../lib/shorts/types";
import { loadWorkspaceProject, saveWorkspaceProject } from "../../lib/workspace/project-library";

const KEY = "reelmind-shorts-v1";
type AudioKit = { ctx: AudioContext; analyser: AnalyserNode; dest: MediaStreamAudioDestinationNode };
type Tab = Tool;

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
      if(character.renderMode==="3d"&&drawBust3D(ctx,character,t,mood,w/2,h/2,Math.min(w,h)*(size==="large"?1:1.05))){ /* 3D portrait */ } else drawCharacter(ctx,character,w/2,baseY,scale,t,0,mood,1,false);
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
function peaksOf(b: AudioBuffer, n = 80): number[] {
  const d = b.getChannelData(0); const step = Math.floor(d.length / n) || 1;
  return Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * step; j < Math.min(d.length, (i + 1) * step); j += Math.max(1, Math.floor(step / 40))) m = Math.max(m, Math.abs(d[j])); return Math.min(1, m * 1.6); });
}
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
type StoredAudioAsset = { key: string; name: string; blob: Blob };
type ShortsSettings = { captions: boolean; quality: number; voicePreview: boolean; selectedVoice: string; voiceRate: number; voicePitch: number; safeZone: boolean; loopPlayback: boolean; subtitleStyle: "karaoke" | "bold" | "minimal"; captionConfig?: CaptionConfig };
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
async function listAudioAssets(): Promise<StoredAudioAsset[]> {
  const db = await openAudioDb();
  const assets = await new Promise<StoredAudioAsset[]>((resolve, reject) => {
    const request = db.transaction(AUDIO_STORE, "readonly").objectStore(AUDIO_STORE).getAll() as IDBRequest<StoredAudioAsset[]>;
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return assets;
}
async function replaceAudioAssets(assets: StoredAudioAsset[]): Promise<void> {
  const db = await openAudioDb();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(AUDIO_STORE, "readwrite");
    const store = transaction.objectStore(AUDIO_STORE);
    store.clear();
    assets.forEach((asset) => store.put(asset));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? new Error("Audio restore was interrupted."));
  });
  db.close();
}
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not encode audio backup."));
    reader.onerror = () => reject(reader.error ?? new Error("Could not encode audio backup."));
    reader.readAsDataURL(blob);
  });
}
function dataUrlToBlob(dataUrl: string): Blob {
  const [header, encoded] = dataUrl.split(",", 2);
  const mime = header.match(/^data:([^;]+)/)?.[1] ?? "application/octet-stream";
  const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: mime });
}


export default function ShortsStudioPage() {
  const [project, setProject] = useState<Project>({ characters: starterCharacters, scenes: starterScenes });
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState("Untitled 2D Short");
  const [activeId, setActiveId] = useState(starterScenes[0].id);
  const [tab, setTab] = useState<Tab>("templates");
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
  const [safeZone, setSafeZone] = useState(false);
  const [loopPlayback, setLoopPlayback] = useState(false);
  const [bgmName, setBgmName] = useState("");
  const [sfxName, setSfxName] = useState<Record<string, string>>({});
  const [capCfg, setCapCfg] = useState<CaptionConfig>(DEFAULT_CAPTION);
  const voicePrefsRef = useRef({ selectedVoice, voiceRate, voicePitch });
  const [uiT, setUiT] = useState(0);
  const [status, setStatus] = useState("Studio ready hai. Play dabao ya script banao.");
  const [audioNames, setAudioNames] = useState<Record<string, string>>({});
  const [audioSources, setAudioSources] = useState<Record<string, string>>({});
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [peaks, setPeaks] = useState<Record<string, number[]>>({});
  const [aiVoice, setAiVoice] = useState("Kore");
  const [genBusy, setGenBusy] = useState<string | null>(null);
  const [, setHistVer] = useState(0);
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
  const [autoBg, setAutoBg] = useState(true);
  const [pinPreview, setPinPreview] = useState(true);
  const [autoBusy, setAutoBusy] = useState(false);
  const [autoLog, setAutoLog] = useState<string[]>([]);
  const [lastWebm, setLastWebm] = useState<Blob | null>(null);
  const [convertPct, setConvertPct] = useState<number | null>(null);
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const [bgMode, setBgMode] = useState<"photo" | "gradient">("photo");
  const [photoCategory, setPhotoCategory] = useState("All");
  const [photoLimit, setPhotoLimit] = useState(60);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const projectRef = useRef(project);
  const optsRef = useRef<{ captions: boolean; quality: number; caption: CaptionConfig; captionEdit?: CaptionEdit | null; selectedElementId?: string | null; guides?: { snapX?: boolean; snapY?: boolean } | null }>({ captions, quality, caption: capCfg });

  useEffect(() => { void ensureCaptionFont(capCfg.font).then(() => window.dispatchEvent(new Event("reelmind-character-art-loaded"))); }, [capCfg.font]);
  const histRef = useRef<{ undo: Project[]; redo: Project[]; last: number }>({ undo: [], redo: [], last: 0 });
  const actionsRef = useRef({ undo: () => {}, redo: () => {}, toggle: () => {} });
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
  const charIds = project.characters.map((c) => c.id).join();
  useEffect(() => { void restoreModels(charIds.split(",")).then((n) => { if (n) setProject((p) => ({ ...p })); }); }, [charIds]);
  setAspect(project.aspect);
  const land = project.aspect === "16:9";
  const changeAspect = (a: Aspect) => {
    if ((project.aspect ?? "9:16") === a) return;
    const o = aspectDims(project.aspect), n = aspectDims(a);
    applyProject((pr) => ({ ...pr, aspect: a, scenes: pr.scenes.map((sc) => (sc.elements?.length ? { ...sc, elements: sc.elements.map((e) => ({ ...e, x: (e.x / o.w) * n.w, y: (e.y / o.h) * n.h })) } : sc)) }));
    setCapCfg((c) => ({ ...c, offX: 0, offY: 0 }));
    setStatus(a === "16:9" ? "16:9 YouTube format ready. Backgrounds aur characters apne aap fit ho gaye." : "9:16 Shorts format ready.");
  };
  const capEditRef = useRef<CaptionEdit>({});
  const elGuideRef = useRef<{ snapX?: boolean; snapY?: boolean }>({});
  type Drag = { mode: "move" | "scale" | "rotate" | "caption"; id?: string; sx: number; sy: number; ox: number; oy: number; osize?: number; d0?: number };
  const dragRef = useRef<Drag | null>(null);
  const lastTap = useRef<{ id: string; t: number } | null>(null);
  const scratchRef = useRef<CanvasRenderingContext2D | null>(null);
  const [selection, setSelection] = useState<{ kind: "caption" } | { kind: "element"; id: string } | null>(null);
  const clampN = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const getScratch = () => (scratchRef.current ??= document.createElement("canvas").getContext("2d"));
  const toCanvas = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * VW, y: ((e.clientY - r.top) / r.height) * VH }; };

  const canvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (exporting) return;
    const ctx = getScratch(); if (!ctx) return;
    const pt = toCanvas(e); const els = active.elements ?? [];
    const selEl = selection?.kind === "element" ? els.find((x) => x.id === selection.id) : undefined;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (selEl) {
      const part = hitHandle(ctx, selEl, pt.x, pt.y, e.pointerType === "touch" ? 72 : 56);
      if (part) { dragRef.current = { mode: part, id: selEl.id, sx: pt.x, sy: pt.y, ox: selEl.x, oy: selEl.y, osize: selEl.size, d0: Math.max(30, Math.hypot(pt.x - selEl.x, pt.y - selEl.y)) }; return; }
    }
    const hit = hitElement(ctx, els, pt.x, pt.y);
    if (hit) {
      const el = els.find((x) => x.id === hit)!;
      setSelection({ kind: "element", id: hit });
      dragRef.current = { mode: "move", id: hit, sx: pt.x, sy: pt.y, ox: el.x, oy: el.y };
      const now = Date.now();
      if (lastTap.current?.id === hit && now - lastTap.current.t < 380 && el.kind !== "shape") setTab("elements");
      lastTap.current = { id: hit, t: now }; return;
    }
    if (captions && pt.x >= captionBox.x && pt.x <= captionBox.x + captionBox.w && pt.y >= captionBox.y && pt.y <= captionBox.y + captionBox.h) {
      setSelection({ kind: "caption" }); dragRef.current = { mode: "caption", sx: pt.x, sy: pt.y, ox: capCfg.offX, oy: capCfg.offY }; return;
    }
    setSelection(null); dragRef.current = null;
  };
  const canvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current; if (!d) return;
    const pt = toCanvas(e), dx = pt.x - d.sx, dy = pt.y - d.sy;
    if (d.mode === "caption") {
      const maxX = Math.max(0, (VW - captionBox.w) / 2 - 10), maxUp = Math.max(0, captionBox.cy - captionBox.h / 2 - 10), maxDown = Math.max(0, VH - captionBox.cy - captionBox.h / 2 - 10);
      let nx = clampN(d.ox + dx, -maxX, maxX), ny = clampN(d.oy + dy, -maxUp, maxDown);
      const snapX = Math.abs(nx) < 22, snapY = Math.abs(ny) < 22; if (snapX) nx = 0; if (snapY) ny = 0;
      capEditRef.current.snapX = snapX; capEditRef.current.snapY = snapY;
      setCapCfg((c) => ({ ...c, offX: Math.round(nx), offY: Math.round(ny) }));
    } else if (d.mode === "move") {
      let nx = clampN(d.ox + dx, 0, VW), ny = clampN(d.oy + dy, 0, VH);
      const snapX = Math.abs(nx - VW / 2) < 16, snapY = Math.abs(ny - VH / 2) < 16; if (snapX) nx = VW / 2; if (snapY) ny = VH / 2;
      elGuideRef.current = { snapX, snapY }; patchEl(d.id!, { x: Math.round(nx), y: Math.round(ny) }, true);
    } else if (d.mode === "scale") {
      const dist = Math.hypot(pt.x - d.ox, pt.y - d.oy); patchEl(d.id!, { size: Math.round(clampN((d.osize! * dist) / d.d0!, 24, 1100)) }, true);
    } else {
      let r = ((Math.atan2(pt.y - d.oy, pt.x - d.ox) * 180) / Math.PI + 90 + 540) % 360 - 180;
      for (const sn of [-180, -135, -90, -45, 0, 45, 90, 135, 180]) if (Math.abs(r - sn) < 4) r = sn;
      patchEl(d.id!, { rot: Math.round(r) }, true);
    }
  };
  const canvasUp = () => {
    if (!dragRef.current) return; dragRef.current = null;
    elGuideRef.current = {}; capEditRef.current.snapX = false; capEditRef.current.snapY = false; setCapCfg((c) => ({ ...c }));
  };

  // ---- elements (text / stickers / shapes) on the active scene
  const setEls = (fn: (els: SceneElement[]) => SceneElement[], coalesce = false) =>
    applyProject((pr) => ({ ...pr, scenes: pr.scenes.map((sc) => (sc.id === active.id ? { ...sc, elements: fn(sc.elements ?? []) } : sc)) }), coalesce ? "coalesce" : "push");
  const patchEl = (id: string, patch: Partial<SceneElement>, coalesce = false) => setEls((es) => es.map((x) => (x.id === id ? { ...x, ...patch } : x)), coalesce);
  const addEl = (el: SceneElement) => { setEls((es) => [...es, el]); setSelection({ kind: "element", id: el.id }); };
  const delEl = (id: string) => { setEls((es) => es.filter((x) => x.id !== id)); setSelection(null); };
  const dupEl = (id: string) => { const src = (active.elements ?? []).find((x) => x.id === id); if (!src) return; const c = { ...src, id: Math.random().toString(36).slice(2, 9), x: src.x + 40, y: src.y + 40 }; setEls((es) => [...es, c]); setSelection({ kind: "element", id: c.id }); };
  const layerEl = (id: string, dir: 1 | -1) => setEls((es) => { const i = es.findIndex((x) => x.id === id), j = i + dir; if (i < 0 || j < 0 || j >= es.length) return es; const n = [...es]; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const selectedElement = selection?.kind === "element" ? (active.elements ?? []).find((x) => x.id === selection.id) : undefined;
  const ctxSelection: Selection = selection?.kind === "caption" ? { kind: "caption" } : selectedElement ? { kind: "element", el: selectedElement } : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.key === "Escape") { setSelection(null); return; }
      if (!selectedElement) return;
      const step = e.shiftKey ? 24 : 6;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); delEl(selectedElement.id); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") { e.preventDefault(); dupEl(selectedElement.id); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); patchEl(selectedElement.id, { x: selectedElement.x - step }, true); }
      else if (e.key === "ArrowRight") { e.preventDefault(); patchEl(selectedElement.id, { x: selectedElement.x + step }, true); }
      else if (e.key === "ArrowUp") { e.preventDefault(); patchEl(selectedElement.id, { y: selectedElement.y - step }, true); }
      else if (e.key === "ArrowDown") { e.preventDefault(); patchEl(selectedElement.id, { y: selectedElement.y + step }, true); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedElement, active.id]);
  const selectedCharacter = project.characters.find((c) => c.id === selectedCharacterId) ?? project.characters[0];
  const presetCategories = ["All","Students","Professions","Family","Creative","Fantasy","Animals"];
  const backgroundCategories = ["All", ...Array.from(new Set(BACKGROUND_PRESETS.map((item) => item.category)))];
  const visibleBackgrounds = BACKGROUND_PRESETS.filter((item) => (backgroundCategory === "All" || item.category === backgroundCategory) && (item.name.toLowerCase().includes(backgroundSearch.toLowerCase()) || item.category.toLowerCase().includes(backgroundSearch.toLowerCase())));

  useEffect(() => { try { const raw = localStorage.getItem("reelmind-caption-cfg"); if (raw) setCapCfg({ ...DEFAULT_CAPTION, ...JSON.parse(raw) }); } catch { /* ignore */ } }, []);
  useEffect(() => { try { localStorage.setItem("reelmind-caption-cfg", JSON.stringify(capCfg)); } catch { /* ignore */ } }, [capCfg]);

  const visiblePhotos = PHOTO_BACKGROUNDS.filter((item) => (photoCategory === "All" || item.category === photoCategory) && (item.name.toLowerCase().includes(backgroundSearch.toLowerCase()) || item.category.toLowerCase().includes(backgroundSearch.toLowerCase())));

  const draw = useCallback((t: number, amp?: number) => {
    const c = canvasRef.current; const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    renderFrame(ctx, projectRef.current, t, { amp, captions: optsRef.current.captions, quality: optsRef.current.quality, caption: optsRef.current.caption, captionEdit: optsRef.current.captionEdit, selectedElementId: optsRef.current.selectedElementId, guides: optsRef.current.guides });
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
    let live = true;
    (async () => {
      try {
        const id = new URLSearchParams(window.location.search).get("project");
        const workspaceProject = id ? await loadWorkspaceProject(id) : undefined;
        const payload = workspaceProject?.studio === "shorts" && workspaceProject.payload && typeof workspaceProject.payload === "object"
          ? workspaceProject.payload as { project?: Project; settings?: Partial<ShortsSettings>; audioAssets?: StoredAudioAsset[] }
          : undefined;
        let nextProject: Project | undefined = payload?.project;
        if (!nextProject) {
          const raw = localStorage.getItem(KEY);
          if (raw) nextProject = JSON.parse(raw) as Project;
        }
        if (!live) return;
        if (nextProject && Array.isArray(nextProject.characters) && nextProject.characters.length && Array.isArray(nextProject.scenes) && nextProject.scenes.length) {
          setProject(nextProject);
          setActiveId(nextProject.scenes[0].id);
        }
        if (payload?.settings) {
          if (typeof payload.settings.captions === "boolean") setCaptions(payload.settings.captions);
          if (typeof payload.settings.quality === "number") setQuality(payload.settings.quality);
          if (typeof payload.settings.voicePreview === "boolean") setVoicePreview(payload.settings.voicePreview);
          if (typeof payload.settings.selectedVoice === "string") setSelectedVoice(payload.settings.selectedVoice);
          if (typeof payload.settings.voiceRate === "number") setVoiceRate(payload.settings.voiceRate);
          if (typeof payload.settings.voicePitch === "number") setVoicePitch(payload.settings.voicePitch);
          if (typeof payload.settings.safeZone === "boolean") setSafeZone(payload.settings.safeZone);
          if (typeof payload.settings.loopPlayback === "boolean") setLoopPlayback(payload.settings.loopPlayback);
          if (payload.settings.captionConfig) setCapCfg({ ...DEFAULT_CAPTION, ...(payload.settings.captionConfig as Partial<CaptionConfig>) }); else if (payload.settings.subtitleStyle) setCapCfg({ ...DEFAULT_CAPTION, style: payload.settings.subtitleStyle as CaptionConfig["style"] });
        }
        if (payload?.audioAssets) await replaceAudioAssets(payload.audioAssets);
        if (workspaceProject) {
          setProjectId(workspaceProject.id);
          setProjectName(workspaceProject.name);
        }
      } catch (error) {
        if (live) setStatus(error instanceof Error ? `Could not restore project: ${error.message}` : "Could not restore project.");
      } finally {
        if (live) setLoaded(true);
      }
    })();
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const redrawPremiumArt = () => draw(tRef.current);
    window.addEventListener("reelmind-character-art-loaded", redrawPremiumArt);
    return () => window.removeEventListener("reelmind-character-art-loaded", redrawPremiumArt);
  }, [draw]);

  useEffect(() => {
    projectRef.current = project; capEditRef.current.show = selection?.kind === "caption"; optsRef.current = { captions, quality, caption: capCfg, captionEdit: exporting ? null : capEditRef.current, selectedElementId: !exporting && selection?.kind === "element" ? selection.id : null, guides: exporting ? null : elGuideRef.current }; voiceRef.current = voicePreview; voicePrefsRef.current = { selectedVoice, voiceRate, voicePitch };
    if (loaded) { try { localStorage.setItem(KEY, JSON.stringify(project)); } catch { /* storage full */ } }
    if (!playingRef.current) draw(tRef.current);
  }, [project, captions, quality, capCfg, selection, exporting, voicePreview, selectedVoice, voiceRate, voicePitch, loaded, draw]);

  useEffect(() => {
    if (!loaded || !projectId) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        const assets = await listAudioAssets();
        if (cancelled) return;
        await saveWorkspaceProject({
          id: projectId,
          name: projectName,
          studio: "shorts",
          updatedAt: Date.now(),
          payload: {
            project,
            settings: { captions, quality, voicePreview, selectedVoice, voiceRate, voicePitch, safeZone, loopPlayback, captionConfig: capCfg, subtitleStyle: (["karaoke", "bold", "minimal"] as string[]).includes(capCfg.style) ? capCfg.style : "karaoke" },
            audioAssets: assets
          }
        });
      })().catch((error) => setStatus(error instanceof Error ? `Save failed: ${error.message}` : "Could not save local project."));
    }, 500);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [loaded, projectId, projectName, project, captions, quality, voicePreview, selectedVoice, voiceRate, voicePitch, safeZone, loopPlayback, capCfg, audioNames, bgmName, sfxName]);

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
        const names: Record<string, string> = {}; const sources: Record<string, string> = {}; const pk: Record<string, number[]> = {};
        for (const scene of projectRef.current.scenes) {
          const stored = await readAudioAsset(`voice:${scene.id}`);
          if (stored) {
            const buffer = await kit.ctx.decodeAudioData(await stored.blob.arrayBuffer());
            if (cancelled) return;
            buffersRef.current.set(scene.id, buffer); names[scene.id] = stored.name; sources[scene.id] = stored.name.startsWith("ai-voice-") ? "Gemini · " + (JSON.parse(localStorage.getItem(KEY) || "{}").audioSources?.[scene.id] || "AI Voice") : stored.name.startsWith("my-voice-") ? "My Voice · Recording" : "Uploaded Voice"; pk[scene.id] = peaksOf(buffer);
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
          setAudioNames(names); setAudioSources(sources); setPeaks(pk);
          if (Object.keys(names).length || bgm || Object.keys(sfxName).length) setStatus("Saved audio tracks restored from this device.");
        }
      } catch {
        if (!cancelled) setStatus("Project loaded. Some saved audio could not be restored; please re-attach it.");
      }
    };
    void hydrateAudio();
    return () => { cancelled = true; };
  }, [loaded, projectId]);

  const stopPlayback = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    sourcesRef.current.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } });
    sourcesRef.current = [];
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    playingRef.current = false; setPlaying(false);
  };

  const startPlayback = async (from: number, record: boolean) => {
    if (record) optsRef.current = { ...optsRef.current, captionEdit: null, selectedElementId: null, guides: null };
    stopPlayback();
    const proj = projectRef.current; const end = totalDuration(proj);
    await preloadPhotoBackgrounds(proj);
    await ensureCaptionFont(optsRef.current.caption.font);
    const kit = ensureAudio(); await kit.ctx.resume();
    const startAt = kit.ctx.currentTime + 0.12;
    let acc = 0;
    if (bgmBufferRef.current) {
      const music = kit.ctx.createBufferSource(); music.buffer = bgmBufferRef.current; music.loop = loopPlayback;
      const gain = kit.ctx.createGain(); gain.gain.value = proj.lyrics?.length ? 0.9 : 0.24; music.connect(gain); gain.connect(kit.analyser);
      const dur = bgmBufferRef.current.duration; const off = (proj.songStart ?? 0) + from;
      music.start(startAt, music.loop ? off % dur : Math.min(off, Math.max(0, dur - 0.05))); sourcesRef.current.push(music);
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
      const mime = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
      const isMp4 = !!mime?.startsWith("video/mp4") && /avc1/.test(mime); const long = end > 150;
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: long ? 4_000_000 : optsRef.current.quality > 0.9 ? 10_000_000 : 6_000_000 });
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: isMp4 ? "video/mp4" : "video/webm" }); const url = URL.createObjectURL(blob);
        const a = document.createElement("a"); a.href = url; a.download = `reelmind-${proj.aspect === "16:9" ? "youtube" : "short"}.${isMp4 ? "mp4" : "webm"}`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        setExporting(false); setLastWebm(isMp4 ? null : blob);
        setStatus(isMp4 ? "Export ho gaya! MP4 download ho rahi hai." : "Export ho gaya! WebM download hui. Export tab me 'MP4 me convert' se MP4 bhi bana sakte ho.");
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
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "z") { e.preventDefault(); if (e.shiftKey) actionsRef.current.redo(); else actionsRef.current.undo(); }
      else if ((e.ctrlKey || e.metaKey) && k === "y") { e.preventDefault(); actionsRef.current.redo(); }
      else if (e.code === "Space" && tag !== "BUTTON") { e.preventDefault(); actionsRef.current.toggle(); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pushHistory = (coalesce = false) => {
    const h = histRef.current, now = Date.now();
    if (coalesce && now - h.last < 1000) return;
    h.last = now; h.undo.push(projectRef.current); if (h.undo.length > 60) h.undo.shift(); h.redo = []; setHistVer((v) => v + 1);
  };
  const applyProject = (fn: (p: Project) => Project, hist: "push" | "coalesce" | "none" = "push") => {
    if (hist !== "none") pushHistory(hist === "coalesce");
    const next = fn(projectRef.current); projectRef.current = next; setProject(next);
  };
  const undo = () => {
    const h = histRef.current, prev = h.undo.pop(); if (!prev) return;
    h.redo.push(projectRef.current); projectRef.current = prev; setProject(prev);
    if (!prev.scenes.some((x) => x.id === activeId)) setActiveId(prev.scenes[0].id);
    setHistVer((v) => v + 1); setStatus("Undo ho gaya.");
  };
  const redo = () => {
    const h = histRef.current, next = h.redo.pop(); if (!next) return;
    h.undo.push(projectRef.current); projectRef.current = next; setProject(next);
    if (!next.scenes.some((x) => x.id === activeId)) setActiveId(next.scenes[0].id);
    setHistVer((v) => v + 1); setStatus("Redo ho gaya.");
  };
  const patchScene = (id: string, patch: Partial<Scene>) => applyProject((p) => ({ ...p, scenes: p.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)) }), "coalesce");
  const patchChar = (id: string, patch: Partial<Character>) => applyProject((p) => ({ ...p, characters: p.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), "coalesce");
  const patchLook = (c: Character, patch: Partial<Character["look"]>) => patchChar(c.id, { look: { ...c.look, ...patch } });

  const selectScene = (s: Scene) => {
    setSelection(null);
    if (playingRef.current) stopPlayback();
    setActiveId(s.id);
    let acc = 0; for (const x of projectRef.current.scenes) { if (x.id === s.id) break; acc += x.duration; }
    tRef.current = acc + Math.min(1.2, s.duration * 0.6); setUiT(tRef.current); draw(tRef.current);
  };
  const seek = (v: number) => {
    if (playingRef.current) stopPlayback();
    const t = Math.max(0, Math.min(v, Math.max(0, totalDuration(projectRef.current) - 0.01)));
    tRef.current = t; setUiT(t); const i = sceneAt(projectRef.current, t); if (i) setActiveId(i.scene.id); draw(t);
  };
  const togglePlay = () => { if (playingRef.current) stopPlayback(); else void startPlayback(tRef.current >= totalDuration(projectRef.current) - 0.05 ? 0 : tRef.current, false); };
  const copyAudio = async (from: string, to: string) => {
    const b = buffersRef.current.get(from);
    if (b) { buffersRef.current.set(to, b); setAudioNames((n) => ({ ...n, [to]: n[from] })); setAudioSources((n) => ({ ...n, [to]: n[from] })); setPeaks((pk) => ({ ...pk, [to]: pk[from] })); }
    const sf = sfxBuffersRef.current.get(from); if (sf) sfxBuffersRef.current.set(to, sf);
    try {
      const a = await readAudioAsset(`voice:${from}`); if (a) await saveAudioAsset(`voice:${to}`, new File([a.blob], a.name));
      const f = await readAudioAsset(`sfx:${from}`); if (f) await saveAudioAsset(`sfx:${to}`, new File([f.blob], f.name));
    } catch { /* audio copy is best-effort */ }
  };
  const addScene = () => {
    const last = projectRef.current.scenes[projectRef.current.scenes.length - 1];
    const s: Scene = { ...last, id: uid("s"), title: `Scene ${projectRef.current.scenes.length + 1}`, text: "Yahan naya dialogue likho.", duration: 4 };
    applyProject((p) => ({ ...p, scenes: [...p.scenes, s] })); setActiveId(s.id); setStatus("Naya scene add hua. Story tab mein dialogue likho.");
  };
  const dupScene = () => {
    const s = { ...active, id: uid("s"), title: `${active.title} copy` };
    applyProject((p) => { const i = p.scenes.findIndex((x) => x.id === active.id); const n = [...p.scenes]; n.splice(i + 1, 0, s); return { ...p, scenes: n }; });
    setActiveId(s.id); void copyAudio(active.id, s.id);
  };
  const delScene = () => {
    if (projectRef.current.scenes.length < 2) return;
    const rest = projectRef.current.scenes.filter((s) => s.id !== active.id);
    applyProject((p) => ({ ...p, scenes: rest })); setActiveId(rest[0].id); setStatus("Scene delete hua. Galti se hua ho to Undo dabao.");
  };
  const moveScene = (d: -1 | 1) => applyProject((p) => { const i = p.scenes.findIndex((s) => s.id === active.id), j = i + d; if (j < 0 || j >= p.scenes.length) return p; const n = [...p.scenes]; [n[i], n[j]] = [n[j], n[i]]; return { ...p, scenes: n }; });
  const reorderScene = (from: number, to: number) => applyProject((p) => { const n = [...p.scenes]; const [m] = n.splice(from, 1); n.splice(to, 0, m); return { ...p, scenes: n }; });
  const resizeScene = (id: string, duration: number, first: boolean) => {
    if (first) pushHistory();
    applyProject((p) => ({ ...p, scenes: p.scenes.map((s) => (s.id === id ? { ...s, duration } : s)) }), "none");
  };
  const splitScene = () => {
    const info = sceneAt(projectRef.current, tRef.current); if (!info) return;
    const s = info.scene;
    if (buffersRef.current.has(s.id)) { setStatus("Voiceover wale scene ko split nahi kar sakte. Pehle voiceover hatao."); return; }
    if (info.local < 1 || s.duration - info.local < 1) { setStatus("Playhead ko scene ke beech mein rakho (kinaron se kam se kam 1 second door)."); return; }
    const words = s.text.split(/\s+/).filter(Boolean);
    const k = Math.max(1, Math.min(Math.max(1, words.length - 1), Math.round((words.length * info.local) / s.duration)));
    const a: Scene = { ...s, duration: Math.round(info.local * 10) / 10, text: words.slice(0, k).join(" ") };
    const b: Scene = { ...s, id: uid("s"), title: `${s.title} 2`, duration: Math.round((s.duration - info.local) * 10) / 10, text: words.slice(k).join(" ") };
    applyProject((p) => ({ ...p, scenes: p.scenes.flatMap((x) => (x.id === s.id ? [a, b] : [x])) })); setActiveId(b.id); setStatus("Scene do hisson mein split ho gaya.");
  };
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
      buffersRef.current.set(sceneId, buf); setPeaks((pk) => ({ ...pk, [sceneId]: peaksOf(buf) })); setAudioNames((n) => ({ ...n, [sceneId]: file.name }));
      setAudioSources((n) => ({ ...n, [sceneId]: file.name.startsWith("ai-voice-") ? `Gemini · ${aiVoice}` : file.name.startsWith("my-voice-") ? "My Voice · Recording" : "Uploaded Voice" }));
      await saveAudioAsset(`voice:${sceneId}`, file);
      patchScene(sceneId, { duration: Math.ceil((buf.duration + 0.4) * 10) / 10 });
      setStatus(`Voiceover attached: ${file.name} (${buf.duration.toFixed(1)}s). It will be included in preview and export.`);
    } catch { setStatus("Audio decode nahi hui. MP3, WAV, M4A ya browser-recorded WebM try karo."); }
  };
  const attachAudio = (file: File) => attachAudioToScene(file, active.id);

  const startVoiceRecording = async (sceneId: string) => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicMessage("Is browser mein microphone recording supported nahi hai. Chrome/Edge ka latest version try karo.");
      return;
    }
    try {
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
        setRecordingId(null);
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
      setRecordingId(sceneId);
      setMicMessage("Recording… apna dialogue bolo. Stop dabane par audio scene se attach ho jayegi.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Microphone permission nahi mili.";
      setMicMessage(message.includes("NotAllowed") ? "Microphone permission blocked hai. Browser address bar se Microphone → Allow karo." : "Microphone start nahi hua. Device aur permission check karo.");
    }
  };
  const stopVoiceRecording = () => {
    if (micRecorderRef.current && micRecorderRef.current.state !== "inactive") micRecorderRef.current.stop();
    else { micStreamRef.current?.getTracks().forEach((track) => track.stop()); micStreamRef.current = null; setRecordingId(null); }
  };
  const removeAudio = (id: string) => { buffersRef.current.delete(id); void deleteAudioAsset(`voice:${id}`); setAudioNames((n) => { const c = { ...n }; delete c[id]; return c; }); setAudioSources((n) => { const c = { ...n }; delete c[id]; return c; }); setPeaks((pk) => { const c = { ...pk }; delete c[id]; return c; }); };
  const attachBgm = async (file: File) => { try { const kit = ensureAudio(); bgmBufferRef.current = await kit.ctx.decodeAudioData(await file.arrayBuffer()); await saveAudioAsset("bgm", file); setBgmName(file.name); setStatus(`Background music added: ${file.name}`); } catch { setStatus("BGM decode nahi hui. MP3/WAV try karo."); } };
  const attachSfx = async (file: File) => { try { const kit = ensureAudio(); sfxBuffersRef.current.set(active.id, await kit.ctx.decodeAudioData(await file.arrayBuffer())); await saveAudioAsset(`sfx:${active.id}`, file); setSfxName(n => ({ ...n, [active.id]: file.name })); setStatus(`SFX added: ${file.name}`); } catch { setStatus("SFX decode nahi hui. MP3/WAV try karo."); } };
  const removeBgm = () => { bgmBufferRef.current = null; void deleteAudioAsset("bgm"); setBgmName(""); setStatus("Background music hata di."); };
  const previewScene = (sc: Scene) => {
    const buf = buffersRef.current.get(sc.id);
    if (buf) { const kit = ensureAudio(); void kit.ctx.resume(); const src = kit.ctx.createBufferSource(); src.buffer = buf; src.connect(kit.analyser); src.start(); sourcesRef.current.push(src); return; }
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const sp = projectRef.current.characters.find((c) => c.id === sc.speakerId);
    const v = voiceOptions.find((x) => x.voiceURI === sp?.voiceURI) ?? voiceOptions.find((x) => x.voiceURI === selectedVoice);
    const u = new SpeechSynthesisUtterance(sc.text); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "hi-IN";
    u.rate = sp?.voiceRate ?? voiceRate; u.pitch = sp?.voicePitch ?? voicePitch; window.speechSynthesis.speak(u);
  };
  const generateVoice = async (sceneId: string): Promise<boolean> => {
    const sc = projectRef.current.scenes.find((x) => x.id === sceneId); if (!sc || !sc.text.trim()) return false;
    setGenBusy(sceneId); setStatus(`"${sc.title}" ki AI voice ban rahi hai...`);
    try {
      const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: sc.text, voice: aiVoice, mood: sc.mood }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI voice nahi ban payi.");
      await attachAudioToScene(new File([Uint8Array.from(atob(data.audio), (ch) => ch.charCodeAt(0))], `ai-voice-${aiVoice}-${sceneId}.wav`, { type: "audio/wav" }), sceneId);
      return true;
    } catch (error) { setStatus(error instanceof Error ? error.message : "AI voice nahi ban payi."); return false; }
    finally { setGenBusy(null); }
  };
  const generateAllVoices = async () => {
    for (const sc of projectRef.current.scenes) { if (buffersRef.current.has(sc.id)) continue; if (!(await generateVoice(sc.id))) return; }
    setStatus("Saare scenes ki voice ready hai. Ab Export WebM dabao.");
  };

  const blankProject = () => {
    const sc = toScenes([{ title: "Scene 1", text: "Yahan apna dialogue likho.", mood: "calm", bg: "studio", fx: "none", camera: "static", speaker: project.characters[0]?.name }], project.characters, { autoBackground: false });
    if (sc.length) { applyScenes(sc); setTab("story"); setStatus("Blank video ready. Script tab me dialogue likho, ya Text tool se kuch bhi jodo."); }
  };
  const autoAllBg = () => {
    const used = new Set<string>(); let prev: string | undefined;
    applyProject((pr) => ({ ...pr, scenes: pr.scenes.map((sc, i) => { const c = pickPhotoBackground({ title: sc.title, text: sc.text, mood: sc.mood, topic, style, index: i, used, prevSlug: prev }); prev = c.slug; return { ...sc, backgroundPresetId: c.id, set3d: undefined }; }) }));
    setStatus("Har scene ke liye background apne aap lag gaya.");
  };
  /** One tap: backgrounds and acting matched to each line, soft transitions and slow camera moves. */
  const makeAesthetic = () => {
    applyProject((pr) => {
      const used = new Set<string>(); let prev: string | undefined;
      const scenes = smartAct(pr.scenes).map((sc, i) => {
        const c = pickPhotoBackground({ title: sc.title, text: sc.text, mood: sc.mood, topic, style, index: i, used, prevSlug: prev }); prev = c.slug;
        return { ...sc, backgroundPresetId: c.id, set3d: undefined, transition: i ? ("fade" as const) : ("none" as const), camera: i % 2 ? ("pull" as const) : ("push" as const) };
      });
      return { ...pr, scenes };
    });
    setStatus("Aesthetic reel taiyaar. Play dabakar dekho; pasand na aaye to Undo (↶).");
  };
  const loadWebPhotos = async () => {
    setStatus("Asli photos dhoondh raha hoon...");
    try {
      const ids = await webPhotoBackgrounds(project.scenes, { topic, style, landscape: project.aspect === "16:9" });
      applyProject((pr) => ({ ...pr, scenes: pr.scenes.map((sc) => ids.has(sc.id) ? { ...sc, backgroundPresetId: ids.get(sc.id), set3d: undefined } : sc) }));
      setStatus(ids.size ? "Asli photos lag gayi (Photos: Pixabay)." : "Koi photo nahi mili.");
    } catch (e) {
      setStatus((e as Error).message === "no-key" ? "Pixabay key nahi hai. Vercel me PIXABAY_API_KEY jodo." : "Photos load nahi hui. Internet check karke dobara dabao.");
    }
  };
  const applyAllBg = () => { const id = active.backgroundPresetId; applyProject((pr) => ({ ...pr, scenes: pr.scenes.map((sc) => ({ ...sc, backgroundPresetId: id })) })); setStatus("Ye background sab scenes me lag gaya."); };
  /** Writes the scenes with Gemini when a key is set, otherwise falls back to the built-in templates. */
  const generateScenes = async (topicText: string, st: ScriptStyle, count: number): Promise<{ scenes: Scene[]; ai: boolean }> => {
    try {
      const res = await fetch("/api/script", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic: topicText, style: st, names: project.characters.map((c) => c.name), count }) });
      if (res.ok) { const d = (await res.json()) as { scenes: RawScene[] }; const sc = toScenes(d.scenes, project.characters, { topic: topicText, style: st, autoBackground: autoBg }); if (sc.length) return { scenes: sc, ai: true }; }
    } catch { /* fall back below */ }
    return { scenes: buildLocalScript(topicText, st, project.characters, autoBg), ai: false };
  };

  const makeScript = async (styleOverride?: ScriptStyle) => {
    const st = styleOverride ?? style; if (styleOverride) setStyle(styleOverride);
    if (!topic.trim()) { setStatus("Pehle topic likho."); return; }
    setAiBusy(true);
    const { scenes, ai } = await generateScenes(topic, st, 5);
    setStatus(ai ? "AI script ready! Ab edit karo ya play dabao." : "Template script ban gayi (Gemini key add karoge to AI script milegi).");
    applyScenes(scenes); setAiBusy(false);
  };

  /** One click: topic -> script -> scenes -> backgrounds -> cast -> Hindi voice -> ready to play. */
  const autoVideo = async (o: AutoOpts) => {
    if (!topic.trim()) { setStatus("Pehle topic likho."); return; }
    const log = (line: string, replaceLast = false) => setAutoLog((l) => (replaceLast ? [...l.slice(0, -1), line] : [...l, line]));
    setAutoBusy(true); setAutoLog([]); setStyle(o.style);
    try {
      const count = { short: 6, medium: 16, long: 30 }[o.length];
      log("✍️ Script likh raha hu…");
      const { scenes, ai } = await generateScenes(topic, o.style, count);
      log(`✅ ${scenes.length} scenes ban gaye${ai ? " (AI script)" : " (template — AI script ke liye Gemini key lagao)"}`, true);
      applyProject((pr) => ({ ...pr, characters: pr.characters.map((c) => ({ ...c, renderMode: o.cast === "3d" ? "3d" : c.renderMode === "3d" ? "cartoon" : c.renderMode })) }));
      const use3dSet = o.cast === "3d" && o.world;
      applyScenes(use3dSet ? autoDirect(scenes, pickSetForTopic(topic), "day") : scenes);
      log(use3dSet ? "🏠 3D characters, 3D set, camera aur transitions lag gaye" : o.cast === "3d" ? "🧊 3D characters aur backgrounds lag gaye" : "🎨 Characters aur backgrounds lag gaye");
      setCaptions(true); setTab("story");
      await new Promise((r) => setTimeout(r, 200));
      if (o.voice) {
        const list = projectRef.current.scenes; let done = 0, failed = 0;
        log(`🎙 AI voice: 0/${list.length}`);
        for (const sc of list) {
          let ok = await generateVoice(sc.id);
          if (!ok) { await new Promise((r) => setTimeout(r, 3500)); ok = await generateVoice(sc.id); }
          ok ? done++ : failed++; log(`🎙 AI voice: ${done}/${list.length}${failed ? ` (${failed} fail)` : ""}`, true);
          await new Promise((r) => setTimeout(r, 350));
        }
        if (failed) log("⚠️ Kuch scenes ki voice nahi bani. Audio tab se baaki scenes ki voice banao.");
      }
      // Pro finish: transitions, scene-change sounds, bold Hindi captions and 1080p export.
      const moves = ["zoom", "slide", "fade", "wipe"] as const;
      applyProject((pr) => ({ ...pr, scenes: pr.scenes.map((s, i) => ({ ...s, transition: i ? moves[(i - 1) % moves.length] : "none" })) }));
      setCapCfg((c) => ({ ...c, style: "karaoke", font: "baloo", color: "#ffd23f", size: "l" }));
      setQuality(1);
      try {
        const kit = ensureAudio(); const list = projectRef.current.scenes;
        for (let i = 1; i < list.length; i++) {
          const file = await synthSfx(i === list.length - 1 ? "ding" : "whoosh");
          sfxBuffersRef.current.set(list[i].id, await kit.ctx.decodeAudioData(await file.arrayBuffer()));
          await saveAudioAsset(`sfx:${list[i].id}`, file);
          setSfxName((n) => ({ ...n, [list[i].id]: file.name }));
        }
        log("✨ Transitions, sound effects, bade captions aur 1080p lag gaye");
      } catch { log("⚠️ Sound effects nahi lag paaye, baaki video ready hai."); }
      seek(0); log("🎬 Taiyar! Play dabao, phir Export.");
      setStatus("Poori video ready hai. Play karke dekho, phir Export.");
    } catch (e) { log("❌ " + (e instanceof Error ? e.message : "Kuch gadbad hui. Dobara try karo.")); }
    finally { setAutoBusy(false); }
  };

  const convertToMp4 = async () => {
    if (!lastWebm) return;
    try {
      setConvertPct(0); setStatus("MP4 me convert ho raha hai… (video ki length ke barabar ya zyada time lag sakta hai)");
      let ff = ffmpegRef.current;
      if (!ff) {
        ff = new FFmpeg(); ff.on("progress", ({ progress: v }) => setConvertPct(Math.min(99, Math.round(v * 100))));
        const base = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd";
        await ff.load({ coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"), wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm") });
        ffmpegRef.current = ff;
      }
      await ff.writeFile("input.webm", await fetchFile(lastWebm));
      await ff.exec(["-i", "input.webm", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-c:a", "aac", "output.mp4"]);
      const data = (await ff.readFile("output.mp4")) as Uint8Array;
      const url = URL.createObjectURL(new Blob([data as BlobPart], { type: "video/mp4" }));
      const a = document.createElement("a"); a.href = url; a.download = `reelmind-${project.aspect === "16:9" ? "youtube" : "short"}.mp4`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      setStatus("MP4 ready! Download ho rahi hai."); setLastWebm(null);
    } catch { setStatus("MP4 convert nahi ho payi (internet ya browser ki dikkat). WebM file CapCut me bhi khul jaati hai."); }
    finally { setConvertPct(null); }
  };

  const applyScenes = (scenes: Scene[]) => {
    buffersRef.current.clear(); setAudioNames({}); setAudioSources({});
    for (const scene of projectRef.current.scenes) { void deleteAudioAsset(`voice:${scene.id}`); void deleteAudioAsset(`sfx:${scene.id}`); }
    pushHistory(); setProject((p) => ({ ...p, scenes })); setActiveId(scenes[0].id); tRef.current = 0; setUiT(0);
  };

  const loadHistory = (id: string) => {
    const scenes = buildHistoryScript(id, project.characters);
    if (!scenes) return;
    applyScenes(scenes); setTopic(HISTORY_TOPICS.find((t) => t.id === id)?.title ?? ""); setStyle("history");
    setStatus("History scenes ready! Parchment aur chalkboard background lag gaye hain. Play dabao.");
  };

  useEffect(() => { actionsRef.current = { undo, redo, toggle: () => { if (!exporting) togglePlay(); } }; });
  const names = project.characters.map((c) => c.id);
  const nameOf = (id: string) => project.characters.find((c) => c.id === id)?.name ?? "—";
  const saveNamedProject = async () => {
    const name = window.prompt("Project name", projectName)?.trim();
    if (!name) return;
    const id = projectId ?? crypto.randomUUID();
    try {
      await saveWorkspaceProject({
        id, name, studio: "shorts", updatedAt: Date.now(),
        payload: {
          project,
          settings: { captions, quality, voicePreview, selectedVoice, voiceRate, voicePitch, safeZone, loopPlayback, captionConfig: capCfg, subtitleStyle: (["karaoke", "bold", "minimal"] as string[]).includes(capCfg.style) ? capCfg.style : "karaoke" },
          audioAssets: await listAudioAssets()
        }
      });
      setProjectName(name);
      setProjectId(id);
      setStatus("Project saved to your local workspace.");
    } catch (error) {
      setStatus(error instanceof Error ? `Save failed: ${error.message}` : "Could not save this project.");
    }
  };
  const startNewProject = async () => {
    if (!window.confirm("Start a new 2D Shorts project? Saved projects stay in the local workspace.")) return;
    try {
      await replaceAudioAssets([]);
      buffersRef.current.clear();
      sfxBuffersRef.current.clear();
      bgmBufferRef.current = null;
      setProject({ characters: starterCharacters, scenes: starterScenes });
      setActiveId(starterScenes[0].id);
      setAudioNames({});
      setAudioSources({});
      setSfxName({});
      setBgmName("");
      setPeaks({});
      setProjectId(null);
      setProjectName("Untitled 2D Short");
      setStatus("New 2D Shorts project created.");
    } catch (error) {
      setStatus(error instanceof Error ? `Could not create project: ${error.message}` : "Could not create project.");
    }
  };
  const exportProjectBackup = async () => {
    try {
      const assets = await Promise.all((await listAudioAssets()).map(async ({ key, name, blob }) => ({
        key, name, type: blob.type, dataUrl: await blobToDataUrl(blob)
      })));
      const payload = {
        format: "reelmind-shorts",
        version: 1,
        title: projectName,
        project,
        settings: { captions, quality, voicePreview, selectedVoice, voiceRate, voicePitch, safeZone, loopPlayback, captionConfig: capCfg, subtitleStyle: (["karaoke", "bold", "minimal"] as string[]).includes(capCfg.style) ? capCfg.style : "karaoke" },
        audioAssets: assets
      };
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${projectName.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "shorts-project"}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("Complete project backup downloaded, including voice, music and sound effects.");
    } catch (error) {
      setStatus(error instanceof Error ? `Backup failed: ${error.message}` : "Could not create project backup.");
    }
  };
  const importProjectBackup = async (file?: File) => {
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text()) as {
        format?: string; title?: string; project?: Project; settings?: Partial<ShortsSettings>;
        audioAssets?: Array<{ key: string; name: string; dataUrl: string }>;
      };
      if (imported.format !== "reelmind-shorts" || !imported.project || !Array.isArray(imported.project.characters) || !Array.isArray(imported.project.scenes) || !imported.project.characters.length || !imported.project.scenes.length || !Array.isArray(imported.audioAssets)) {
        throw new Error("This is not a valid 2D Shorts Studio backup.");
      }
      const assets = imported.audioAssets.map((asset) => {
        if (typeof asset.key !== "string" || typeof asset.name !== "string" || typeof asset.dataUrl !== "string" || !asset.dataUrl.startsWith("data:")) throw new Error("Backup contains invalid audio data.");
        return { key: asset.key, name: asset.name, blob: dataUrlToBlob(asset.dataUrl) };
      });
      await replaceAudioAssets(assets);
      const name = imported.title || "Imported 2D Short";
      const id = crypto.randomUUID();
      const settings = imported.settings ?? {};
      await saveWorkspaceProject({
        id, name, studio: "shorts", updatedAt: Date.now(),
        payload: { project: imported.project, settings, audioAssets: assets }
      });
      setProject(imported.project);
      setActiveId(imported.project.scenes[0].id);
      if (imported.settings) {
        if (typeof imported.settings.captions === "boolean") setCaptions(imported.settings.captions);
        if (typeof imported.settings.quality === "number") setQuality(imported.settings.quality);
        if (typeof imported.settings.voicePreview === "boolean") setVoicePreview(imported.settings.voicePreview);
        if (typeof imported.settings.selectedVoice === "string") setSelectedVoice(imported.settings.selectedVoice);
        if (typeof imported.settings.voiceRate === "number") setVoiceRate(imported.settings.voiceRate);
        if (typeof imported.settings.voicePitch === "number") setVoicePitch(imported.settings.voicePitch);
        if (typeof imported.settings.safeZone === "boolean") setSafeZone(imported.settings.safeZone);
        if (typeof imported.settings.loopPlayback === "boolean") setLoopPlayback(imported.settings.loopPlayback);
        if (imported.settings.captionConfig) setCapCfg({ ...DEFAULT_CAPTION, ...(imported.settings.captionConfig as Partial<CaptionConfig>) }); else if (imported.settings.subtitleStyle) setCapCfg({ ...DEFAULT_CAPTION, style: imported.settings.subtitleStyle as CaptionConfig["style"] });
      }
      setProjectName(name);
      setProjectId(id);
      setStatus("Backup imported with its voice, music and sound effects.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not import this backup.");
    }
  };

  return (
    <main className="studio site-bg min-h-screen text-white">
      <nav className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-3 gap-y-3 px-3 py-3 md:flex-nowrap md:py-4">
        <div className="order-1 flex items-center gap-3"><Link href="/" className="flex items-center gap-3 whitespace-nowrap font-bold"><span className="gradient-button grid h-9 w-9 place-items-center rounded-xl">R</span>ReelMind <span className="gradient-text">AI</span></Link><input aria-label="Project name" value={projectName} onChange={(e) => setProjectName(e.target.value)} className="hidden w-36 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm font-semibold text-zinc-200 outline-none transition hover:border-white/15 focus:border-fuchsia-300 focus:bg-black/30 xl:block" /></div>
        <div className="order-3 w-full md:order-2 md:w-auto"><StudioSwitcher active="shorts" /></div>
        <button type="button" onClick={() => setTab("export")} className="order-2 gradient-button md:order-4 rounded-xl px-4 py-2 text-xs font-bold">⬇ Export</button>
        <div className="order-4 flex w-full items-center gap-2 overflow-x-auto md:order-3 md:w-auto md:overflow-visible"><button type="button" onClick={undo} disabled={histRef.current.undo.length === 0} title="Undo" className="btn-ghost rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-40">↶</button><button type="button" onClick={redo} disabled={histRef.current.redo.length === 0} title="Redo" className="btn-ghost rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-40">↷</button><button onClick={() => void startNewProject()} className="btn-ghost rounded-xl px-3 py-2 text-xs font-semibold">New</button><button onClick={() => void saveNamedProject()} className="btn-ghost rounded-xl px-3 py-2 text-xs font-semibold">Save</button><button onClick={() => void exportProjectBackup()} className="btn-ghost rounded-xl px-3 py-2 text-xs font-semibold">Backup</button><label className="btn-ghost cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold">Import<input type="file" accept="application/json,.json" className="hidden" onChange={e=>{void importProjectBackup(e.target.files?.[0]);e.target.value="";}}/></label></div>
      </nav>
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-3 pb-28 lg:grid lg:grid-cols-[84px_minmax(320px,400px)_minmax(0,1fr)] lg:items-start lg:gap-4 lg:pb-8">
        <section id="preview-box" className={`glass h-fit min-w-0 rounded-3xl p-2.5 sm:p-4 lg:col-start-3 lg:row-start-1 lg:static ${pinPreview ? "sticky top-1 z-30" : ""}`}>
          <div className="mb-3 hidden items-center justify-between text-xs text-zinc-400 lg:flex"><span className="font-bold tracking-widest text-fuchsia-300">REELMIND STUDIO</span><span className="flex items-center gap-3"><FormatToggle compact aspect={project.aspect ?? "9:16"} onChange={changeAspect} /><span>{Math.round(VW * quality)}×{Math.round(VH * quality)}</span> <label className="flex items-center gap-1"><input type="checkbox" checked={safeZone} onChange={e=>setSafeZone(e.target.checked)}/> Safe zone</label></span></div>
          <div className={ctxSelection ? "mb-2" : "hidden"}><ContextBar selection={ctxSelection} capCfg={capCfg} setCapCfg={setCapCfg} onPatch={(pt) => selectedElement && patchEl(selectedElement.id, pt)} onDup={() => selectedElement && dupEl(selectedElement.id)} onDel={() => selectedElement && delEl(selectedElement.id)} onLayer={(d) => selectedElement && layerEl(selectedElement.id, d)} onMore={(t) => setTab(t)} onDeselect={() => setSelection(null)} /></div>
          <div className="workspace rounded-2xl lg:py-3"><div className="relative mx-auto w-fit"><canvas ref={canvasRef} width={Math.round(VW * quality)} height={Math.round(VH * quality)} className={`mx-auto rounded-2xl border border-white/10 bg-black shadow-2xl ${land ? "w-full max-w-[560px] lg:h-[calc(100dvh-400px)] lg:min-h-[260px] lg:w-auto lg:max-w-full" : "aspect-[9/16] h-[28vh] w-auto lg:h-[calc(100dvh-400px)] lg:min-h-[320px]"}`} style={{ touchAction: "none", cursor: selection ? "grab" : "default", aspectRatio: land ? "16 / 9" : undefined }} onPointerDown={canvasDown} onPointerMove={canvasMove} onPointerUp={canvasUp} onPointerCancel={canvasUp} />{safeZone && !land && <div className="pointer-events-none absolute inset-[8%] border border-dashed border-white/40"><div className="absolute inset-x-0 top-[12%] border-t border-dashed border-white/25"/><div className="absolute inset-x-0 bottom-[18%] border-t border-dashed border-white/25"/></div>}</div></div>
          <input type="range" min={0} max={total} step={0.05} value={Math.min(uiT, total)} aria-label="Timeline" className="mt-3 w-full accent-fuchsia-500 lg:mt-4"
            onChange={(e) => seek(Number(e.target.value))} />
          <div className="mt-1 flex items-center justify-between text-xs text-zinc-400"><span>{fmt(uiT)}</span><button type="button" onClick={() => setPinPreview((v) => !v)} className="rounded-full border border-white/15 px-2.5 py-0.5 text-[10px] lg:hidden">{pinPreview ? "📌 Pinned" : "📍 Pin preview"}</button><span>{fmt(total)}</span></div>
          <div className="mt-1.5 grid grid-cols-2 gap-2 lg:mt-3">
            <button disabled={exporting} onClick={() => (playing ? stopPlayback() : startPlayback(tRef.current >= total - 0.05 ? 0 : tRef.current, false))} className="gradient-button rounded-xl py-2 text-sm font-bold disabled:opacity-50 lg:py-3">{playing && !exporting ? "⏸ Pause" : "▶ Play"}</button>
            <button data-dl="1" disabled={exporting} onClick={() => { const missing=project.scenes.filter(s=>!buffersRef.current.has(s.id)); if(missing.length&&!window.confirm(`${missing.length} scene(s) mein voiceover nahi hai. Bina voice ke (sirf BGM/SFX ke saath) export karna hai? Cancel dabake Audio tab mein voice add kar sakte ho.`)){setStatus("Audio tab mein record, attach ya AI voice se voice add karo.");setTab("audio");return;} void startPlayback(0,true); }} className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 py-2 lg:py-2.5 text-sm font-bold hover:bg-fuchsia-500/20 disabled:opacity-50">{exporting ? "Exporting…" : "⬇ Video download karo"}</button>
          </div>
          <p className="mt-1.5 line-clamp-1 text-[11px] leading-4 text-zinc-400 lg:mt-3 lg:line-clamp-none lg:text-xs lg:leading-5">{status}</p>
        </section>

        <div className="min-w-0 lg:col-start-3 lg:row-start-2">
          <PagesStrip project={project} activeId={active.id} caption={capCfg} onSelect={selectScene} onAdd={addScene} onDup={dupScene} onDel={delScene} onReorder={reorderScene} />
        </div>
        <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1"><ToolRail tab={tab} setTab={setTab} /></div>
        <section id="tool-panel" className="glass min-w-0 rounded-3xl p-4 md:p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-h-[calc(100dvh-96px)] lg:overflow-y-auto">
          <StudioGuide tab={tab} setTab={setTab} voiced={project.scenes.filter((s) => audioNames[s.id]).length} total={project.scenes.length} />
          {(tab === "templates" || tab === "story" || tab === "backgrounds") && (
            <div className="mb-4 space-y-2 rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/10 p-3">
              <button type="button" onClick={makeAesthetic} className="gradient-button w-full rounded-xl px-3 py-3 text-sm font-bold">✨ Aesthetic Reel banao</button>
              <p className="text-[11px] text-zinc-300">Har line ke hisab se background, expression aur transition lagta hai.</p>
              <button type="button" onClick={autoAllBg} className="w-full rounded-xl border border-white/15 px-3 py-2 text-xs font-bold hover:bg-white/5">🖼 Sirf background text ke hisab se badlo</button>
                    <button type="button" onClick={loadWebPhotos} className="w-full rounded-xl border border-white/15 px-3 py-2 text-xs font-bold hover:bg-white/5">📷 Asli photos lagao (Pixabay)</button>
                    <p className="text-[11px] text-zinc-300">{status}</p>
            </div>
          )}

          {tab === "templates" && (
            <TemplatesPanel topic={topic} setTopic={setTopic} busy={aiBusy} onHistory={loadHistory} onBlank={blankProject} aspect={project.aspect ?? "9:16"} onAspect={changeAspect} onAuto={(o) => void autoVideo(o)} autoBusy={autoBusy} autoLog={autoLog}
              onStyle={(st) => { if (!topic.trim()) { setStatus("Pehle topic likho (upar wale box me)."); return; } void makeScript(st); }} />
          )}
          {tab === "backgrounds" && (
            <div className="space-y-5">
              <div><p className="text-sm font-bold">🖼 Backgrounds</p><p className="mt-1 text-xs text-zinc-400">Your pick applies to the selected scene (see the pages under the video).</p></div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={autoAllBg} className="gradient-button rounded-xl px-4 py-2.5 text-xs font-bold">✨ Auto-pick for every scene</button>
                <button type="button" onClick={applyAllBg} className="btn-ghost rounded-xl px-4 py-2.5 text-xs font-semibold">Use this one for all scenes</button>
              </div>
              <div className="rounded-2xl border border-fuchsia-400/20 bg-fuchsia-500/[.04] p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div><p className="text-xs font-extrabold tracking-wide">650+ SCENE BACKGROUNDS</p><p className="text-[10px] text-zinc-400">500 photo backgrounds + 150 gradient scenes · pick one for this shot</p></div>
                  <span className="rounded-full border border-fuchsia-400/30 px-2 py-1 text-[10px] text-fuchsia-200">{visibleBackgrounds.length} results</span>
                </div>
                <div className="mb-3 grid grid-cols-2 gap-2">
                  <button type="button" onClick={()=>setBgMode("photo")} className={`rounded-lg border px-3 py-2 text-[11px] font-bold ${bgMode==="photo"?"border-fuchsia-300 bg-fuchsia-500/20":"border-white/15"}`}>Photo backgrounds ({PHOTO_BACKGROUNDS.length})</button>
                  <button type="button" onClick={()=>setBgMode("gradient")} className={`rounded-lg border px-3 py-2 text-[11px] font-bold ${bgMode==="gradient"?"border-fuchsia-300 bg-fuchsia-500/20":"border-white/15"}`}>Scene gradients ({BACKGROUND_PRESETS.length})</button>
                </div>
                {bgMode==="photo" ? (<>
                  <div className="mb-3 grid grid-cols-1 gap-2">
                    <input className="field" value={backgroundSearch} onChange={e=>{setBackgroundSearch(e.target.value);setPhotoLimit(60);}} placeholder="Search photo backgrounds..." />
                    <select className="field" value={photoCategory} onChange={e=>{setPhotoCategory(e.target.value);setPhotoLimit(60);}}>{["All",...PHOTO_CATEGORIES].map(cat=><option key={cat} value={cat}>{cat}</option>)}</select>
                  </div>
                  <div className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto pr-1">
                    {visiblePhotos.slice(0,photoLimit).map(item=><button key={item.id} type="button" title={item.name} onClick={()=>patchScene(active.id,{backgroundPresetId:item.id})} className={`overflow-hidden rounded-lg border transition ${active.backgroundPresetId===item.id?"border-fuchsia-300 ring-2 ring-fuchsia-500/40":"border-white/10 hover:border-white/40"}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.thumb} alt={item.name} loading="lazy" className="block aspect-[9/16] w-full object-cover" />
                    </button>)}
                    {photoLimit<visiblePhotos.length && <button type="button" onClick={()=>setPhotoLimit(n=>n+60)} className="col-span-full rounded-lg border border-white/15 px-3 py-2 text-[11px] font-semibold">Show more ({visiblePhotos.length-photoLimit} left)</button>}
                  </div>
                </>) : (<>
                <div className="mb-3 grid grid-cols-1 gap-2">
                  <input className="field" value={backgroundSearch} onChange={e=>setBackgroundSearch(e.target.value)} placeholder="Search backgrounds..." />
                  <select className="field" value={backgroundCategory} onChange={e=>setBackgroundCategory(e.target.value)}>{backgroundCategories.map(cat=><option key={cat} value={cat}>{cat}</option>)}</select>
                </div>
                <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1">
                  {visibleBackgrounds.map(item=><button key={item.id} type="button" onClick={()=>patchScene(active.id,{backgroundPresetId:item.id})} className={`overflow-hidden rounded-xl border text-left transition ${active.backgroundPresetId===item.id?"border-fuchsia-300 ring-2 ring-fuchsia-500/30":"border-white/10 hover:border-white/30"}`}>
                    <span className="block h-12" style={{background:`linear-gradient(135deg, ${item.colors[0]}, ${item.colors[1]} 58%, ${item.colors[2]})`}} />
                    <span className="block truncate px-2 py-1.5 text-[10px] font-semibold">{item.name}</span>
                    <span className="block truncate px-2 pb-2 text-[9px] text-zinc-500">{item.category}</span>
                  </button>)}
                </div>
                </>)}
                <button type="button" onClick={()=>patchScene(active.id,{backgroundPresetId:undefined})} className="mt-2 rounded-lg border border-white/15 px-3 py-2 text-[10px]">Use classic background instead</button>
              </div>
            </div>
          )}
          {tab === "elements" && (
            <ElementsPanel els={active.elements ?? []} selectedId={selection?.kind === "element" ? selection.id : null} onAdd={addEl}
              onSelect={(id) => setSelection(id ? { kind: "element", id } : null)} onPatch={(id, pt) => patchEl(id, pt)} onDelete={delEl} onDuplicate={dupEl} onLayer={layerEl} />
          )}
          {tab === "story" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-white/10 bg-white/[.03] p-4">
                <p className="label">AI SCRIPT GENERATOR</p>
                <div className="grid gap-3">
                  <input className="field" placeholder="Topic: jaise exam ka pressure, dosti, paisa..." value={topic} onChange={(e) => setTopic(e.target.value)} />
                  <select className="field" value={style} onChange={(e) => setStyle(e.target.value as ScriptStyle)}>{(["emotional", "funny", "motivation", "story", "history"] as ScriptStyle[]).map((s) => <option key={s}>{s}</option>)}</select>
                  <button onClick={() => void makeScript()} disabled={aiBusy} className="gradient-button rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-50">{aiBusy ? "Soch raha…" : "✨ Script banao"}</button>
                </div>
                <label className="mt-3 flex items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={autoBg} onChange={(e) => setAutoBg(e.target.checked)} /> Auto background: har scene ke hisab se photo background apne aap lage</label>
                <div className="mt-3">
                  <p className="mb-2 text-[11px] font-bold tracking-wide text-amber-200">📜 READY HISTORY SCENES (Hindi, exam prep)</p>
                  <div className="flex flex-wrap gap-2">
                    {HISTORY_TOPICS.map((t) => <button key={t.id} type="button" onClick={() => loadHistory(t.id)} className="rounded-full border border-amber-300/30 bg-amber-500/10 px-3 py-1.5 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/20">{t.title}</button>)}
                  </div>
                </div>
              </div>
              <div className="grid gap-3">
                <label className="block"><span className="label">SCENE TITLE</span><input className="field" value={active.title} onChange={(e) => patchScene(active.id, { title: e.target.value.slice(0, 24) })} /></label>
                <label className="block"><span className="label">DURATION (sec){audioNames[active.id] ? " · audio se set" : ""}</span><input type="number" min={2} max={20} step={0.5} className="field" value={active.duration} onChange={(e) => patchScene(active.id, { duration: Math.min(20, Math.max(2, Number(e.target.value) || 2)) })} /></label>
                <label className="block"><span className="label">SPEAKER</span><select className="field" value={active.speakerId} onChange={(e) => patchScene(active.id, { speakerId: e.target.value })}>{names.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}</select></label>
                <label className="block"><span className="label">LISTENER</span><select className="field" value={active.listenerId} onChange={(e) => patchScene(active.id, { listenerId: e.target.value })}><option value="">— koi nahi —</option>{names.filter((id) => id !== active.speakerId).map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}</select></label>
              </div>
              <label className="block"><span className="label">DIALOGUE (Hinglish / हिंदी)</span><textarea rows={3} className="field" value={active.text} onChange={(e) => patchScene(active.id, { text: e.target.value })} /></label>
              <div className="grid grid-cols-2 gap-3">
                <Select label="MOOD" value={active.mood} options={MOODS} onChange={(v) => patchScene(active.id, { mood: v })} />
                <Select label="BACKGROUND" value={active.bg} options={BGS} onChange={(v) => patchScene(active.id, { bg: v })} />
                <Select label="EFFECT" value={active.fx} options={FXS} onChange={(v) => patchScene(active.id, { fx: v })} />
                <Select label="CAMERA" value={active.camera} options={CAMERAS} onChange={(v) => patchScene(active.id, { camera: v })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Select label="SEATING / FURNITURE" value={active.seat??"none"} options={["none","chair","bench","sofa"] as const} onChange={(v)=>patchScene(active.id,{seat:v})} />
                <div className="self-end rounded-xl border border-white/10 bg-white/[.03] p-3 text-[10px] text-zinc-400">Choose Chair, Bench or Sofa. Both scene characters will be placed in a seated pose.</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-xs font-bold hover:bg-white/5">🎙 Voice audio attach<input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void attachAudio(f); e.target.value = ""; }} /></label>
                {audioNames[active.id] && <button onClick={() => removeAudio(active.id)} className="rounded-xl border border-red-400/30 px-3 py-2 text-xs text-red-300">✕ {audioNames[active.id]}</button>}
                <span className="mx-1 h-5 w-px bg-white/15" />
                <button onClick={() => moveScene(-1)} className="rounded-xl border border-white/15 px-3 py-2 text-xs">↑</button>
                <button onClick={() => moveScene(1)} className="rounded-xl border border-white/15 px-3 py-2 text-xs">↓</button>
                <button onClick={dupScene} className="rounded-xl border border-white/15 px-3 py-2 text-xs">Duplicate</button>
                <button onClick={delScene} className="rounded-xl border border-red-400/30 px-3 py-2 text-xs text-red-300">Delete</button>
              </div>
            </div>
          )}

          {tab === "characters" && selectedCharacter && (
            <div className="grid gap-4">
              <div className="space-y-2 rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/10 p-3">
                <p className="text-sm font-bold">⚡ Ek tap me</p>
                <button type="button" onClick={() => applyProject((pr) => ({ ...pr, scenes: smartAct(pr.scenes) }))} className="gradient-button w-full rounded-xl px-3 py-2.5 text-xs font-bold">✨ Smart Acting: sab scenes</button>
                <p className="text-[11px] text-zinc-300">Dialogue padhkar expression, pose aur camera set hota hai. Pasand na aaye to Undo (↶) dabao.</p>
                <div className="grid grid-cols-2 gap-2">
                  {([["sitting", "🪑 Sabko bithao"], ["idle", "🧍 Sabko khada karo"]] as const).map(([pose, label]) => <button key={pose} type="button" onClick={() => applyProject((pr) => ({ ...pr, characters: pr.characters.map((c) => ({ ...c, renderMode: "3d" as const })), scenes: pr.scenes.map((s) => ({ ...s, set3d: s.set3d || "classroom", pose3d: pose, listenerPose3d: pose, walk: undefined })) }))} className="rounded-xl border border-white/15 px-2 py-2 text-xs font-bold hover:bg-white/5">{label}</button>)}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(["3d", "cartoon"] as const).map((m) => <button key={m} type="button" onClick={() => applyProject((pr) => ({ ...pr, characters: pr.characters.map((c) => ({ ...c, renderMode: m })) }))} className="rounded-xl border border-white/15 px-2 py-2 text-xs font-bold hover:bg-white/5">{m === "3d" ? "🧊 Sab 3D" : "🎨 Sab 2D"}</button>)}
                </div>
              </div>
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
                <ModelImport key={selectedCharacter.id} charId={selectedCharacter.id} name={selectedCharacter.name} onChange={(has) => { if (has) patchChar(selectedCharacter.id, { renderMode: "3d" }); else setProject((p) => ({ ...p })); }} />
              {selectedCharacter.renderMode === "3d" ? (
                <Character3DStudio character={selectedCharacter} scene={active} onChar={(pt) => patchChar(selectedCharacter.id, pt)} onLook={(pt) => patchLook(selectedCharacter, pt)} onScene={(pt) => patchScene(active.id, pt)} />
              ) : selectedCharacter.renderMode === "realistic" && selectedCharacter.artwork ? (
                <RealisticCharacterStudio character={selectedCharacter} onChar={(pt) => patchChar(selectedCharacter.id, pt)} />
              ) : (
              <section className="min-w-0 space-y-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-bold tracking-widest text-zinc-400">CHARACTER PREVIEW & RIGGING STAGE</p><p className="mt-1 text-sm font-bold">Character Preview — {selectedCharacter.name}</p></div><div className="flex gap-1 rounded-lg border border-white/10 p-1"><button onClick={()=>setPreviewMode("half")} className={`rounded-md px-2 py-1 text-[10px] ${previewMode==="half"?"gradient-button":""}`}>Half-Body</button><button onClick={()=>setPreviewMode("full")} className={`rounded-md px-2 py-1 text-[10px] ${previewMode==="full"?"gradient-button":""}`}>Full-Body</button></div></div>
                <div className="relative flex h-[350px] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-slate-700 to-slate-900"><div className="absolute inset-0 opacity-20" style={{backgroundImage:"linear-gradient(rgba(255,255,255,.15) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.15) 1px,transparent 1px)",backgroundSize:"24px 24px"}}/><div className="relative z-10 h-full w-full max-w-[430px]"><CharacterAvatar character={selectedCharacter} size="large" mood={previewMood} fullBody={previewMode==="full"}/></div><div className="pointer-events-none absolute inset-[8%] border border-dashed border-white/20"/></div>
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold">Lip-Sync & Eye-Blink Test</p><span className="text-[10px] text-emerald-300">● Auto Blink Preview</span></div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[.03] p-2"><span className="text-[10px] text-zinc-300">Preview Stage · Character rig</span><button onClick={()=>{if(!("speechSynthesis" in window))return;window.speechSynthesis.cancel();const v=voiceOptions.find(x=>x.voiceURI===selectedCharacter.voiceURI);const lang=(v?.lang??"hi-IN").toLowerCase();const sample=lang.startsWith("bho")?"का हाल बा? हम "+selectedCharacter.name+" हईं।":lang.startsWith("hi")?"नमस्ते! मैं "+selectedCharacter.name+" हूँ। ReelMind में आपका स्वागत है।":"Hello! I am "+selectedCharacter.name+". Welcome to ReelMind.";const u=new SpeechSynthesisUtterance(sample);if(v){u.voice=v;u.lang=v.lang;}else u.lang="hi-IN";u.rate=selectedCharacter.voiceRate??1;u.pitch=selectedCharacter.voicePitch??1;window.speechSynthesis.speak(u);}} className="rounded-lg border border-violet-400/30 px-3 py-2 text-[10px] text-violet-200">♫ Test Character Voice</button></div>
                <div><p className="mb-2 text-[10px] font-bold text-zinc-400">EXPRESSION QUICK-SWITCHES</p><div className="flex flex-wrap gap-2">{([{m:"happy",label:"😊 Happy"},{m:"sad",label:"😢 Sad"},{m:"surprised",label:"😮 Surprised"},{m:"angry",label:"😠 Angry"},{m:"calm",label:"😌 Confessional"}] as const).map(x=><button key={x.m} onClick={()=>setPreviewMood(x.m)} className={`rounded-lg border px-3 py-2 text-[10px] ${previewMood===x.m?"border-fuchsia-400 bg-fuchsia-500/15":"border-white/10"}`}>{x.label}</button>)}</div></div>
              </section>
              )}
              <aside className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                <p className="text-[10px] font-bold tracking-widest text-zinc-400">CHARACTER CUSTOMIZER</p>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 p-1">{([{id:"appearance",label:"Appearance"},{id:"voice",label:"Default Voice"},{id:"poses",label:"Poses & Gestures"}] as const).map(x=><button key={x.id} onClick={()=>setCustomizerTab(x.id)} className={`rounded-md px-1 py-2 text-[9px] ${customizerTab===x.id?"bg-violet-500/30 text-white":"text-zinc-400"}`}>{x.label}</button>)}</div>
                {customizerTab==="appearance"&&<div className="space-y-3">
                   <div className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/[.06] p-3"><p className="label">CHARACTER RENDER MODE</p><div className="mt-2 grid grid-cols-3 gap-2"><button type="button" onClick={()=>patchChar(selectedCharacter.id,{renderMode:"cartoon"})} className={`rounded-lg border px-3 py-2 text-xs font-bold ${(selectedCharacter.renderMode!=="realistic"&&selectedCharacter.renderMode!=="3d")?"border-fuchsia-400 bg-fuchsia-500/20 text-white":"border-white/10 text-zinc-400"}`}>🎨 Cartoon</button><button type="button" onClick={()=>patchChar(selectedCharacter.id,{renderMode:"realistic"})} className={`rounded-lg border px-3 py-2 text-xs font-bold ${selectedCharacter.renderMode==="realistic"?"border-fuchsia-400 bg-fuchsia-500/20 text-white":"border-white/10 text-zinc-400"}`}>📸 Realistic</button><button type="button" onClick={()=>patchChar(selectedCharacter.id,{renderMode:"3d"})} className={`rounded-lg border px-3 py-2 text-xs font-bold ${selectedCharacter.renderMode==="3d"?"border-fuchsia-400 bg-fuchsia-500/20 text-white":"border-white/10 text-zinc-400"}`}>🧊 Real 3D</button></div><p className="mt-2 text-[9px] leading-4 text-zinc-400">{selectedCharacter.renderMode==="3d"?"Real 3D character active: poora 3D body, poses aur lip-sync. Neeche 3D Studio me sab kuch badlo.":selectedCharacter.renderMode==="realistic"?(selectedCharacter.artwork?"Realistic artwork active.":"Realistic mode selected — upload character artwork below to activate the photo-based look."):"Cartoon rig active. Select Realistic and upload artwork to use an image-based character."}</p></div>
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
                  <div><p className="label">Custom Colours</p><div className="grid grid-cols-4 gap-2">{([["skin","Skin"],["hair","Hair"],["outfit","Outfit"],["accent","Accent"]] as const).map(([k,l])=><label key={k} className="block text-center text-[9px] text-zinc-400"><input type="color" value={selectedCharacter.look[k]} onChange={e=>patchLook(selectedCharacter,{[k]:e.target.value} as Partial<Character["look"]>)} className="h-9 w-full cursor-pointer rounded-lg border border-white/15 bg-transparent"/>{l}</label>)}</div></div>
                  <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={selectedCharacter.look.glasses} onChange={e=>patchLook(selectedCharacter,{glasses:e.target.checked})}/> Glasses / Chashma</label>
                </div>}
                {customizerTab==="voice"&&<div className="space-y-3"><p className="text-xs font-bold">AI Voice: {selectedCharacter.name}</p><label className="block"><span className="label">VOICE LANGUAGE</span><select className="field" value={voiceLanguageFilter} onChange={e=>setVoiceLanguageFilter(e.target.value as VoiceGroup)}><option value="all">All installed voices</option>{VOICE_GROUPS.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}</select></label><label className="block"><span className="label">CHARACTER VOICE · DEVICE LIBRARY</span><select className="field" value={selectedCharacter.voiceURI??""} onChange={e=>patchChar(selectedCharacter.id,{voiceURI:e.target.value})}><option value="">Use Studio default voice</option>{(voiceLanguageFilter==="all"?VOICE_GROUPS:VOICE_GROUPS.filter(g=>g.id===voiceLanguageFilter)).map(group=><optgroup key={group.id} label={group.label}>{voiceOptions.filter(v=>voiceMatchesGroup(v,group.id)).map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}{v.localService?" · on-device":" · network"}</option>)}</optgroup>)}</select><span className="mt-1 block text-[10px] text-zinc-500">{voiceOptions.length} voices detected on this device. Language availability depends on Chrome/Windows installed speech voices.</span><button type="button" onClick={()=>{const list=window.speechSynthesis?.getVoices()??[];setVoiceOptions(list);setStatus(`${list.length} installed speech voices refreshed.`);}} className="mt-2 rounded-lg border border-white/15 px-3 py-2 text-[10px]">↻ Refresh device voices</button></label>{voiceLanguageFilter==="bho"&&!voiceOptions.some(v=>voiceMatchesGroup(v,"bho"))&&<p className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-2 text-[10px] text-amber-200">Is device par Bhojpuri TTS voice installed nahi hai. Bhojpuri dialogue ke liye apni recording Audio tab mein record/attach karo, ya compatible Bhojpuri TTS provider connect karo.</p>}<p className="rounded-lg border border-fuchsia-400/20 bg-fuchsia-500/[.05] p-2 text-[10px] text-zinc-300">Apni real voice ko dialogue ke saath record karne ke liye Audio tab → Record My Voice use karo. Voice sample upload ko cloned TTS samajhna sahi nahi hoga.</p><label className="block"><span className="label">PITCH · {selectedCharacter.voicePitch??1}x</span><input className="w-full accent-fuchsia-500" type="range" min=".5" max="2" step=".05" value={selectedCharacter.voicePitch??1} onChange={e=>patchChar(selectedCharacter.id,{voicePitch:Number(e.target.value)})}/></label><label className="block"><span className="label">SPEED · {selectedCharacter.voiceRate??1}x</span><input className="w-full accent-fuchsia-500" type="range" min=".6" max="1.5" step=".05" value={selectedCharacter.voiceRate??1} onChange={e=>patchChar(selectedCharacter.id,{voiceRate:Number(e.target.value)})}/></label><p className="text-[10px] text-zinc-500">Browser/device ke installed voices available hain. Exported video mein actual voice lane ke liye attached voiceover zaroori hai.</p></div>}
                {customizerTab==="poses"&&<div className="space-y-3"><p className="text-xs font-bold">Default Poses & Gestures</p><div className="grid grid-cols-2 gap-2">{([{v:"idle",l:"😐 Idle / Breathing"},{v:"explaining",l:"🗣 Explaining"},{v:"shocked",l:"😮 Shocked / Gasp"},{v:"thinking",l:"🤔 Thinking"},{v:"hands-hips",l:"🙌 Hands on Hips"},{v:"expressive",l:"😊 Expressive"},{v:"walking",l:"🚶 Walk"},{v:"running",l:"🏃 Run"},{v:"sitting",l:"🪑 Sit"},{v:"jumping",l:"⬆ Jump"},{v:"waving",l:"👋 Wave"},{v:"dancing",l:"💃 Dance"}] as const).map(x=><button key={x.v} onClick={()=>patchChar(selectedCharacter.id,{defaultPose:x.v})} className={`rounded-lg border p-2 text-[10px] ${(selectedCharacter.defaultPose??"idle")===x.v?"border-fuchsia-400 bg-fuchsia-500/15":"border-white/10"}`}>{x.l}</button>)}</div><p className="text-[10px] text-zinc-500">Pose profile is saved with this character and appears in the rig preview.</p></div>}
                <div className="grid grid-cols-2 gap-2"><button onClick={()=>{patchScene(active.id,{speakerId:selectedCharacter.id,listenerId:active.listenerId===selectedCharacter.id?"":active.listenerId});setStatus(`${selectedCharacter.name} ab "${active.title}" scene ka speaker hai.`);}} className="gradient-button rounded-lg px-2 py-2 text-[10px] font-bold">🎤 Is scene ka Speaker banao</button><button onClick={()=>{if(active.speakerId===selectedCharacter.id){setStatus("Speaker aur listener alag hone chahiye.");return;}patchScene(active.id,{listenerId:selectedCharacter.id});setStatus(`${selectedCharacter.name} ab "${active.title}" scene ka listener hai.`);}} className="rounded-lg border border-white/20 px-2 py-2 text-[10px] font-bold">👂 Listener banao</button></div><p className="text-center text-[9px] text-zinc-500">Character ke badlav apne aap save hote hain. Scene: {active.title}</p>
              </aside>
            </div>
          )}{tab === "audio" && (
            <AudioTab scenes={project.scenes} nameOf={nameOf} activeId={active.id} onSelect={selectScene} audioNames={audioNames} audioSources={audioSources} peaks={peaks} recordingId={recordingId} micMessage={micMessage}
              onRecord={(id) => { const sc = project.scenes.find((x) => x.id === id); if (sc) selectScene(sc); void startVoiceRecording(id); }} onStop={stopVoiceRecording}
              onAttach={(f, id) => void attachAudioToScene(f, id)} onRemove={removeAudio} onPreview={previewScene} onGenerate={(id) => void generateVoice(id)} onGenerateAll={() => void generateAllVoices()} genBusy={genBusy}
              aiVoice={aiVoice} setAiVoice={setAiVoice} voiceGroups={VOICE_GROUPS} voiceFilter={voiceLanguageFilter} setVoiceFilter={(v) => setVoiceLanguageFilter(v as VoiceGroup)}
              voices={voiceOptions.filter((v) => voiceMatchesGroup(v, voiceLanguageFilter))} selectedVoice={selectedVoice} setSelectedVoice={setSelectedVoice}
              voiceRate={voiceRate} setVoiceRate={setVoiceRate} voicePitch={voicePitch} setVoicePitch={setVoicePitch}
              bgmName={bgmName} sfxName={sfxName} onBgm={(f) => void attachBgm(f)} onRemoveBgm={removeBgm} onSfx={(f) => void attachSfx(f)} loop={loopPlayback} setLoop={setLoopPlayback} />
          )}
          {tab === "audio" && (
            <div className="mt-4"><SfxLibrary onPick={(f) => void attachSfx(f)} sceneLabel={`"${active.title}" scene`} /></div>
          )}
          {tab === "world" && (
            <WorldPanel onMake3D={() => applyProject((pr) => ({ ...pr, characters: pr.characters.map((c) => ({ ...c, renderMode: "3d" as const })) }))} scene={active} index={project.scenes.findIndex((s) => s.id === active.id)} total={project.scenes.length} castIs3D={project.characters.some((c) => c.renderMode === "3d")}
              onScene={(p) => patchScene(active.id, p)} onAll={(p) => applyProject((pr) => ({ ...pr, scenes: pr.scenes.map((s) => ({ ...s, ...p })) }))} />
          )}
          {tab === "lyrics" && (
            <LyricsPanel
              lines={project.lyrics ?? []} setLines={(l) => setProject((pr) => ({ ...pr, lyrics: l }))}
              songStart={project.songStart ?? 0} songLen={project.songLen ?? 30}
              setClip={(st, len) => setProject((pr) => ({ ...pr, songStart: st, songLen: len }))}
              songName={bgmName} getBuffer={() => bgmBufferRef.current} onSong={(f) => void attachBgm(f)} onRemoveSong={removeBgm}
              now={uiT} onSeek={seek} fitLength={(len) => setProject((pr) => ({ ...pr, scenes: fitDurations(pr.scenes, len) }))}
              goStyle={() => setTab("subtitles")} setStatus={setStatus} />
          )}
          {tab === "subtitles" && (
            <div className="space-y-4"><p className="text-sm font-bold">Subtitles & Captions</p>
              <label className="flex items-center gap-3 text-xs"><input type="checkbox" checked={captions} onChange={e=>setCaptions(e.target.checked)}/>Show subtitles in preview and export</label>
              <CaptionPicker cfg={capCfg} setCfg={setCapCfg} sampleText={active.text} />
            </div>
          )}
          {tab === "export" && (
            <div className="space-y-5 text-sm">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <p className="mb-3 text-[11px] font-extrabold tracking-widest text-fuchsia-300">VIDEO FORMAT AUR FILE</p>
                <FormatToggle aspect={project.aspect ?? "9:16"} onChange={changeAspect} />
                <p className="mt-2 text-[11px] leading-5 text-zinc-400">9:16 = Shorts / Reels / WhatsApp status. 16:9 = YouTube. Export Chrome me seedha <b>MP4</b> banta hai; agar browser MP4 record nahi kar sakta to WebM milti hai aur yahin se MP4 me convert kar sakte ho.</p>
                {lastWebm && (
                  <div className="mt-3 rounded-xl border border-amber-300/30 bg-amber-500/10 p-3">
                    <p className="text-xs font-semibold text-amber-100">Aakhri export WebM thi ({(lastWebm.size / 1048576).toFixed(1)} MB)</p>
                    <button type="button" disabled={convertPct !== null} onClick={() => void convertToMp4()} className="gradient-button mt-2 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60">{convertPct !== null ? `Convert ho raha hai… ${convertPct}%` : "⬇ MP4 me convert karo"}</button>
                  </div>
                )}
              </div>
              <YouTubePanel project={project} time={() => tRef.current} />
              <label className="flex items-center gap-3"><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} />Word-by-word captions dikhao</label>
              <label className="flex items-center gap-3"><input type="checkbox" checked={voicePreview} onChange={(e) => setVoicePreview(e.target.checked)} />Preview me selected browser voice (sirf preview, export me nahi aati)</label>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[.03] p-3 text-xs text-zinc-400"><span>Voice, speed aur pitch ki settings ab <b>Audio</b> tab mein hain. Character-wise voice Characters tab mein.</span><button onClick={() => setTab("audio")} className="rounded-lg border border-fuchsia-400/40 px-3 py-1.5 font-bold text-fuchsia-200">Audio tab kholo</button></div>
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
        <Timeline scenes={project.scenes} activeId={active.id} t={uiT} total={total} playing={playing} exporting={exporting} audioNames={audioNames}
          minDur={Object.fromEntries(project.scenes.map((x) => [x.id, buffersRef.current.get(x.id)?.duration ?? 0]))} peaks={peaks} bgmName={bgmName} sfxName={sfxName}
          canUndo={histRef.current.undo.length > 0} canRedo={histRef.current.redo.length > 0}
          onSeek={seek} onSelect={selectScene} onToggle={togglePlay} onReorder={reorderScene} onResize={resizeScene} onAdd={addScene} onDup={dupScene} onDel={delScene}
          onSplit={splitScene} onMove={moveScene} onUndo={undo} onRedo={redo} onVoice={() => setTab("audio")} />
      </section>
    </main>
  );
}
