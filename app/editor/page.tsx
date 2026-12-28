"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChangeEvent, CSSProperties, DragEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";
import InteractiveCanvasOverlay from "@/components/editor/InteractiveCanvasOverlay";
import StudioSwitcher from "@/components/StudioSwitcher";
import {
  deleteNamedEditorProject,
  fileAsDataUrl,
  listSavedEditorProjects,
  loadEditorBrandKit,
  loadEditorProject,
  loadNamedEditorProject,
  saveEditorBrandKit,
  saveEditorProject,
  saveNamedEditorProject,
  type EditorBrandKit,
  type SavedEditorProject,
  type SavedEditorProjectSummary,
  type StoredEditorProject
} from "@/lib/editor/project-storage";
import { drawElement, ElementsPanel, KitGrid, LayerBar, PhotoTools, StylePanel, styleText, type BarAction, type ElementPatch, type Kit } from "@/components/editor/ElementTools";

type AnimationName = "fade" | "slide" | "pop" | "bounce" | "float" | "spin" | "shake" | "pulse";
type AspectRatio = "9:16" | "4:5" | "1:1" | "3:4" | "2:3" | "3:2" | "16:9";
const aspectOptions: Array<{ value: AspectRatio; label: string }> = [
  { value: "9:16", label: "Story · 9:16" },
  { value: "4:5", label: "Social post · 4:5" },
  { value: "1:1", label: "Square · 1:1" },
  { value: "3:4", label: "Portrait · 3:4" },
  { value: "2:3", label: "Poster · 2:3" },
  { value: "3:2", label: "Landscape · 3:2" },
  { value: "16:9", label: "Presentation · 16:9" }
];
type TextLayer = { id: string; text: string; color: string; fontFamily: string; fontSize: number; x: number; y: number; animation: AnimationName; scale: number; rotation?: number; outlineColor: string; outlineWidth: number; backgroundColor: string; opacity?: number } & ElementPatch;
const elementImages = new Map<string, HTMLImageElement>();
type Scene = { id: string; name: string; background: string; duration: number; layers: TextLayer[]; photoUrl?: string; photoName?: string; photoSide?: "left" | "right"; photoX?: number; photoY?: number; photoScale?: number; photoRotation?: number };
type ProjectState = { scenes: Scene[]; activeSceneId: string; activeLayerId: string; aspect: AspectRatio };

const makeLayer = (id: string, text: string, color: string, fontFamily: string, fontSize: number, x: number, y: number, animation: AnimationName = "pop"): TextLayer => ({ id, text, color, fontFamily, fontSize, x, y, animation, scale: 1, outlineColor: "#111111", outlineWidth: 0, backgroundColor: "transparent" });
const starterScenes: Scene[] = [
  { id: "scene-1", name: "Hey guys", background: "linear-gradient(135deg, #650d27, #8f123b)", duration: 3, photoSide: "right", layers: [makeLayer("hey", "HEY", "#ffdf35", "Anton", 94, 36, 27), makeLayer("guys", "Guys", "#fff7f5", "Bebas Neue", 64, 39, 39)] },
  { id: "scene-2", name: "Sahi kaha", background: "linear-gradient(135deg, #ffe7d9, #f7d4c7)", duration: 3, photoSide: "left", layers: [makeLayer("sahi", "Sahi Kaha", "#8e1232", "Poppins", 42, 64, 40, "fade"), makeLayer("bilkul", "BILKUL", "#c51232", "Anton", 91, 66, 51)] },
  { id: "scene-3", name: "Yaar", background: "linear-gradient(135deg, #b7cf91, #a6c27b)", duration: 3, photoSide: "left", layers: [makeLayer("yaar", "yaar", "#25351d", "Dancing Script", 90, 37, 42, "slide")] }
];

type ViralTemplate = { title: string; category: string; description: string; scene: Scene };

function buildFullReel(template: Scene): Scene[] {
  const base = template.layers;
  const title = base[0]?.text ?? template.name;
  const supporting = base[1]?.text ?? "YOUR STORY STARTS HERE";
  const clone = (name: string, idSuffix: string, duration: number, rows: Array<{ text: string; color: string; fontSize: number; y: number; animation: AnimationName }>): Scene => ({
    ...template, id: `${template.id}-${idSuffix}`, name, duration,
    layers: rows.map((row, index) => ({ ...makeLayer(`${template.id}-${idSuffix}-${index}`, row.text, row.color, base[index]?.fontFamily ?? "Anton", row.fontSize, 50, row.y, row.animation), scale: base[index]?.scale ?? 1 }))
  });
  return [
    clone("01 · Hook", "hook", 2.5, [{ text: title, color: base[0]?.color ?? "#ffffff", fontSize: base[0]?.fontSize ?? 72, y: 42, animation: "pop" }]),
    clone("02 · Main moment", "main", 4, [{ text: supporting, color: base[1]?.color ?? base[0]?.color ?? "#ffffff", fontSize: base[1]?.fontSize ?? 54, y: 42, animation: "bounce" }, { text: title, color: base[0]?.color ?? "#ffffff", fontSize: Math.max(28, (base[0]?.fontSize ?? 60) * 0.48), y: 65, animation: "fade" }]),
    clone("03 · Outro / CTA", "outro", 2.5, [{ text: "FOLLOW FOR MORE ✨", color: base[0]?.color ?? "#ffffff", fontSize: 48, y: 42, animation: "pop" }, { text: title, color: base[1]?.color ?? "#ffffff", fontSize: 34, y: 58, animation: "fade" }])
  ];
}
type TemplateRow = [text: string, color: string, font: string, size: number, y: number, animation: AnimationName];
type RawTemplate = [title: string, category: string, description: string, color1: string, color2: string, rows: TemplateRow[]];
const rawViralTemplates: RawTemplate[] = [["Beat Drop Reveal","Trending","Bold intro + reveal","#09090b","#7c3aed",[["WAIT FOR IT","#ffffff","Anton",78,37,"pop"],["THE REVEAL 🔥","#facc15","Anton",54,58,"bounce"]]],["Photo Dump","Photo","Memories in a clean frame","#fce7f3","#c4b5fd",[["little moments","#3b0764","Dancing Script",76,22,"fade"],["BIG MEMORIES","#ffffff","Anton",54,77,"slide"]]],["Cinematic Intro","Cinematic","Dark movie-title look","#020617","#334155",[["YOUR STORY","#f8fafc","Georgia",68,43,"fade"],["A FILM BY YOU","#cbd5e1","Poppins",26,53,"slide"]]],["POV Story","Story","Relatable POV opener","#0f172a","#0e7490",[["POV:","#67e8f9","Anton",92,35,"pop"],["YOU FINALLY DID IT","#ffffff","Poppins",42,52,"slide"]]],["Glow Up","Transformation","Before / after reveal","#18181b","#be185d",[["BEFORE","#fda4af","Anton",72,34,"fade"],["AFTER ✨","#ffffff","Anton",82,58,"pop"]]],["Motivation","Quotes","High-contrast motivation","#111827","#374151",[["NO EXCUSES.","#facc15","Anton",78,39,"pop"],["JUST START.","#ffffff","Anton",66,57,"slide"]]],["Hindi Shayari","Hindi","Poetry / status card","#312e81","#9d174d",[["कुछ बातें","#fef3c7","Poppins",62,38,"fade"],["दिल में रहती हैं…","#ffffff","Poppins",54,54,"float"]]],["Sad Aesthetic","Mood","Soft melancholic mood","#111827","#475569",[["some nights","#e2e8f0","Dancing Script",82,42,"fade"],["feel heavier.","#cbd5e1","Georgia",52,56,"float"]]],["Funny Meme","Meme","Big reaction caption","#fef08a","#fb923c",[["ME: SLEEP EARLY","#18181b","Anton",52,36,"pop"],["ME AT 3 AM 😂","#7f1d1d","Anton",50,58,"shake"]]],["Podcast Clip","Creator","Quote card for talking clips","#18181b","#581c87",[["LET ME TELL YOU","#e879f9","Anton",56,31,"slide"],["ONE IMPORTANT THING…","#ffffff","Poppins",42,47,"fade"]]],["Mini Vlog","Vlog","Daily recap title","#fef3c7","#fdba74",[["a day with me","#7c2d12","Dancing Script",78,36,"pop"],["MINI VLOG ☀","#431407","Anton",48,54,"slide"]]],["Travel Postcard","Travel","Destination title","#0f766e","#bae6fd",[["TAKE ME","#ffffff","Anton",76,38,"pop"],["SOMEWHERE NEW","#083344","Poppins",40,54,"slide"]]],["Fashion Lookbook","Fashion","Editorial clean type","#f5f5f4","#a8a29e",[["YOUR STYLE","#1c1917","Anton",74,38,"fade"],["YOUR RULES","#7f1d1d","Georgia",44,54,"slide"]]],["Product Showcase","Business","Minimal product promo","#eff6ff","#c7d2fe",[["MEET YOUR","#1e1b4b","Poppins",46,34,"fade"],["NEW FAVOURITE","#4338ca","Anton",64,49,"pop"],["AVAILABLE NOW","#312e81","Poppins",26,63,"slide"]]],["Food Reel","Food","Tasty title card","#7f1d1d","#f97316",[["GOOD FOOD","#fff7ed","Anton",82,40,"pop"],["GOOD MOOD 😋","#ffedd5","Poppins",38,57,"bounce"]]],["Study With Me","Study","Study motivation aesthetic","#164e63","#a7f3d0",[["FOCUS MODE","#ecfeff","Anton",72,39,"pop"],["one page at a time.","#083344","Dancing Script",52,57,"float"]]],["Gaming Hype","Gaming","Neon gamer intro","#09090b","#14532d",[["GAME ON","#4ade80","Anton",90,39,"shake"],["LEVEL UP ⚡","#ffffff","Anton",54,58,"pulse"]]],["Event Countdown","Event","Launch / event teaser","#4c0519","#be123c",[["COMING SOON","#ffffff","Anton",76,40,"pop"],["GET READY ✨","#fda4af","Poppins",40,57,"pulse"]]],["Birthday Wishes","Celebration","Bright celebration card","#7e22ce","#ec4899",[["HAPPY BIRTHDAY 🎂","#ffffff","Anton",58,40,"bounce"],["MAKE A WISH","#fef08a","Poppins",40,57,"pop"]]],["Bestie Memories","Friends","Friendship photo story","#fce7f3","#f9a8d4",[["MY PEOPLE","#831843","Anton",68,35,"pop"],["my safe place ♡","#9d174d","Dancing Script",56,54,"float"]]],["Quote of the Day","Quotes","Minimal daily quote","#f5f5f4","#d6d3d1",[["REMEMBER","#292524","Anton",62,36,"fade"],["small steps count.","#7c2d12","Dancing Script",68,53,"slide"]]]];
const extraTemplates: RawTemplate[] = [
  ["Cafe Menu", "Food", "Warm menu board for a cafe special", "#451a03", "#c2410c", [["TODAY'S SPECIAL", "#fed7aa", "Anton", 55, 34, "fade"], ["FRESH · LOCAL · GOOD", "#fff7ed", "Poppins", 25, 55, "slide"]]],
  ["Beauty Launch", "Business", "Bright beauty-product reveal", "#831843", "#f472b6", [["YOUR NEW GLOW", "#fff1f2", "Anton", 64, 36, "pop"], ["DROP 01 · OUT NOW", "#fef08a", "Poppins", 27, 58, "fade"]]],
  ["Wedding Invite", "Events", "Elegant invitation announcement", "#14532d", "#d4a373", [["SAVE THE DATE", "#fef3c7", "Georgia", 54, 35, "fade"], ["A DAY TO REMEMBER", "#ffffff", "Dancing Script", 46, 58, "float"]]],
  ["Property Tour", "Business", "Modern home listing cover", "#0f172a", "#64748b", [["FIND YOUR PLACE", "#ffffff", "Anton", 62, 38, "slide"], ["OPEN HOUSE · SUNDAY", "#bae6fd", "Poppins", 25, 58, "fade"]]],
  ["Workshop Invite", "Events", "Clear title card for a workshop", "#312e81", "#7c3aed", [["LEARN SOMETHING NEW", "#ffffff", "Anton", 50, 37, "pop"], ["LIVE WORKSHOP · JOIN US", "#ddd6fe", "Poppins", 25, 59, "fade"]]],
  ["Book Release", "Publishing", "Literary announcement with a calm mood", "#292524", "#a16207", [["A NEW CHAPTER", "#fef3c7", "Georgia", 64, 38, "fade"], ["AVAILABLE NOW", "#ffffff", "Poppins", 26, 60, "slide"]]],
  ["Wellness Check-in", "Wellness", "Soft mindful reminder", "#064e3b", "#6ee7b7", [["TAKE A BREATH", "#ecfdf5", "Dancing Script", 66, 39, "float"], ["YOU'RE DOING FINE", "#064e3b", "Poppins", 28, 61, "fade"]]],
  ["Creator Portfolio", "Creator", "Personal creator intro", "#0f172a", "#7c3aed", [["MADE BY ME", "#ffffff", "Anton", 78, 35, "pop"], ["DESIGN · VIDEO · IDEAS", "#c4b5fd", "Poppins", 24, 58, "slide"]]],
  ["School Fair", "Education", "Colorful school-event announcement", "#1e3a8a", "#38bdf8", [["SCHOOL FAIR", "#ffffff", "Anton", 72, 36, "bounce"], ["GAMES · FOOD · FUN", "#fef08a", "Poppins", 28, 59, "fade"]]],
  ["Home Refresh", "Lifestyle", "A simple interior inspiration cover", "#44403c", "#d6d3d1", [["A FRESH START", "#fafaf9", "Georgia", 62, 37, "fade"], ["SMALL CHANGES, BIG FEELING", "#fef3c7", "Poppins", 24, 60, "float"]]],
  ["Sale Weekend", "Business", "High-contrast weekend offer", "#7f1d1d", "#ef4444", [["WEEKEND SALE", "#ffffff", "Anton", 76, 35, "shake"], ["UP TO 40% OFF", "#fde047", "Poppins", 34, 60, "pop"]]],
  ["Instagram Quote", "Social", "Bright quote card for your feed", "#4c1d95", "#db2777", [["A LITTLE REMINDER", "#fef3c7", "Poppins", 28, 34, "fade"], ["YOU'VE GOT THIS", "#ffffff", "Anton", 68, 53, "pop"]]],
  ["Small Business Promo", "Social", "Simple post to introduce your business", "#0f766e", "#14b8a6", [["MADE WITH CARE", "#ffffff", "Anton", 60, 37, "slide"], ["SHOP SMALL · FEEL GOOD", "#ccfbf1", "Poppins", 27, 59, "fade"]]],
  ["New Post Announcement", "Social", "Tell followers something new is here", "#172554", "#2563eb", [["JUST DROPPED", "#ffffff", "Anton", 72, 39, "pop"], ["TAKE A LOOK →", "#bfdbfe", "Poppins", 30, 60, "fade"]]],
  ["Travel Guide", "Travel", "Destination guide teaser", "#164e63", "#67e8f9", [["A GUIDE TO", "#ecfeff", "Poppins", 36, 36, "fade"], ["SOMEWHERE SLOW", "#ffffff", "Anton", 62, 56, "slide"]]]
];
const viralTemplates: ViralTemplate[] = [...rawViralTemplates, ...extraTemplates].map((template, index) => {
  const [title, category, description, color1, color2, layerRows] = template;
  return {
    title,
    category,
    description,
    scene: {
      id: `viral-${index}`,
      name: title,
      background: `linear-gradient(135deg, ${color1}, ${color2})`,
      duration: 3,
      photoSide: index % 2 ? "left" : "right",
      layers: layerRows.map((row, layerIndex) =>
        makeLayer(`viral-${index}-${layerIndex}`, row[0], row[1], row[2], row[3], 50, row[4], row[5])
      ),
    },
  };
});
const templateCategories = ["All", ...Array.from(new Set(viralTemplates.map((template) => template.category)))];

const ratioDimensions: Record<AspectRatio, { width: number; height: number }> = {
  "9:16": { width: 1080, height: 1920 },
  "4:5": { width: 1080, height: 1350 },
  "1:1": { width: 1080, height: 1080 },
  "3:4": { width: 1080, height: 1440 },
  "2:3": { width: 1000, height: 1500 },
  "3:2": { width: 1500, height: 1000 },
  "16:9": { width: 1920, height: 1080 }
};
const iconByPanel: Record<string, string> = { Templates: "▦", Elements: "◆", Media: "▧", Text: "T", Scenes: "▤", Layouts: "▥", Stickers: "✦", Audio: "♫", "Brand Kit": "◈", Projects: "▣" };
const panelLabels: Record<string, string> = { Templates: "Templates", Elements: "Elements", Media: "Uploads", Text: "Text", Scenes: "Pages", Layouts: "Layouts", Stickers: "Stickers", Audio: "Music", "Brand Kit": "Brand", Projects: "Projects" };
const characterPacks = [
  { title: "People", items: ["🧑‍🎤", "🧑‍🚀", "🧑‍🍳", "🧑‍🎓", "🧑‍💻", "🦸", "🧙", "🧛"] },
  { title: "Cute & Animals", items: ["🐱", "🐶", "🐼", "🦊", "🐸", "🐵", "🐰", "🐻"] },
  { title: "Fantasy & Fun", items: ["🤖", "👽", "👻", "👾", "🦄", "🐉", "🧚", "🧞"] },
  { title: "Reactions", items: ["😂", "😍", "😎", "🥳", "😱", "😭", "🤔", "😈"] },
];
const fonts = ["Anton", "Poppins", "Bebas Neue", "Dancing Script", "Caveat", "Arial", "Georgia"];
const defaultBrandKit: EditorBrandKit = { name: "My brand", colors: ["#c026d3", "#facc15", "#ffffff", "#18181b"], fontFamily: "Poppins" };
const layoutNames = ["Centered title", "Photo left", "Photo right", "Quote card", "Lower third"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isAnimationName(value: unknown): value is AnimationName {
  return ["fade", "slide", "pop", "bounce", "float", "spin", "shake", "pulse"].some((animation) => animation === value);
}

function isTextLayer(value: unknown): value is TextLayer {
  return isRecord(value) && typeof value.id === "string" && typeof value.text === "string" &&
    typeof value.color === "string" && typeof value.fontFamily === "string" &&
    typeof value.fontSize === "number" && typeof value.x === "number" && typeof value.y === "number" &&
    isAnimationName(value.animation) && typeof value.scale === "number";
}

function isScene(value: unknown): value is Scene {
  return isRecord(value) && typeof value.id === "string" && typeof value.name === "string" &&
    typeof value.background === "string" && typeof value.duration === "number" &&
    Array.isArray(value.layers) && value.layers.length > 0 && value.layers.every(isTextLayer);
}

function isEditorBrandKit(value: unknown): value is EditorBrandKit {
  return isRecord(value) && typeof value.name === "string" &&
    typeof value.fontFamily === "string" && fonts.includes(value.fontFamily) && Array.isArray(value.colors) &&
    value.colors.length > 0 && value.colors.every((color) => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color));
}

function isStoredProject(value: unknown): value is StoredEditorProject {
  return isRecord(value) && Array.isArray(value.scenes) && value.scenes.length > 0 && value.scenes.every(isScene) &&
    typeof value.activeSceneId === "string" && typeof value.activeLayerId === "string" &&
    aspectOptions.some((option) => option.value === value.aspect) &&
    typeof value.musicUrl === "string" && typeof value.musicName === "string" &&
    (value.brandKit === undefined || isEditorBrandKit(value.brandKit));
}

function easeOutCubic(value: number) { return 1 - Math.pow(1 - value, 3); }
function easeOutBack(value: number) { const c1 = 1.70158; const c3 = c1 + 1; return 1 + c3 * Math.pow(value - 1, 3) + c1 * Math.pow(value - 1, 2); }

export default function EditorPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement>(null);
  const photoCache = useRef<Map<string, HTMLImageElement>>(new Map());
  const [downloadExt, setDownloadExt] = useState("mp4");
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const animationRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const dragSceneId = useRef<string | null>(null);
  const [scenes, setScenes] = useState<Scene[]>(starterScenes);
  const [activeSceneId, setActiveSceneId] = useState(starterScenes[0].id);
  const [activeLayerId, setActiveLayerId] = useState(starterScenes[0].layers[0].id);
  const [selectedTarget, setSelectedTarget] = useState<"layer" | "photo">("layer");
  const [aspect, setAspect] = useState<AspectRatio>("9:16");
  const [panel, setPanel] = useState("Templates");
  const [imageTick, setImageTick] = useState(0);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [musicUrl, setMusicUrl] = useState("");
  const [musicName, setMusicName] = useState("");
  const [projectName, setProjectName] = useState("Untitled project");
  const [savedProjectId, setSavedProjectId] = useState("");
  const [savedProjects, setSavedProjects] = useState<SavedEditorProjectSummary[]>([]);
  const [brandKit, setBrandKit] = useState<EditorBrandKit>(defaultBrandKit);
  const [templateQuery, setTemplateQuery] = useState("");
  const [templateCategory, setTemplateCategory] = useState("All");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [status, setStatus] = useState("Loading local draft…");
  const [progress, setProgress] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [history, setHistory] = useState<ProjectState[]>([]);
  const [future, setFuture] = useState<ProjectState[]>([]);
  const [hasLoadedProject, setHasLoadedProject] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      try {
        const [saved, storedBrandKit, projects] = await Promise.all([
          loadEditorProject(),
          loadEditorBrandKit(),
          listSavedEditorProjects()
        ]);
        if (cancelled) return;
        const linkedProjectId = new URLSearchParams(window.location.search).get("project");
        const linkedProject = linkedProjectId ? await loadNamedEditorProject(linkedProjectId) : undefined;
        if (cancelled) return;
        const searchParams = new URLSearchParams(window.location.search);
        const requestedAspect = aspectOptions.find((option) => option.value === searchParams.get("size"))?.value;
        const requestedCategory = searchParams.get("category");
        if (requestedCategory && templateCategories.includes(requestedCategory)) setTemplateCategory(requestedCategory);
        setPanel(searchParams.get("start") === "blank" ? "Scenes" : "Templates");
        if (storedBrandKit && isEditorBrandKit(storedBrandKit)) setBrandKit(storedBrandKit);
        setSavedProjects(projects);
        const projectToRestore = linkedProject ?? saved;
        if (projectToRestore?.scenes?.length) {
          const restoredScenes = projectToRestore.scenes as Scene[];
          setScenes(restoredScenes);
          setActiveSceneId(projectToRestore.activeSceneId || restoredScenes[0].id);
          setActiveLayerId(projectToRestore.activeLayerId || restoredScenes[0].layers[0]?.id || "");
          setAspect(aspectOptions.some((option) => option.value === projectToRestore.aspect) ? projectToRestore.aspect : "9:16");
          setMusicUrl(projectToRestore.musicUrl || "");
          setMusicName(projectToRestore.musicName || "");
          setProjectName(projectToRestore.name || "Untitled project");
          setSavedProjectId(linkedProject?.id || projectToRestore.id || "");
          if (projectToRestore.brandKit && isEditorBrandKit(projectToRestore.brandKit)) setBrandKit(projectToRestore.brandKit);
          setStatus(linkedProject ? `Opened "${linkedProject.name}" from this device.` : "Draft restored from this device.");
        }
        if (requestedAspect) setAspect(requestedAspect);
      } catch (error) {
        console.warn("ReelMind local draft restore failed:", error);
        if (!cancelled) setStatus("Local autosave is unavailable in this browser session.");
      } finally {
        if (!cancelled) setHasLoadedProject(true);
      }
    };
    void restore();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!hasLoadedProject) return;
    const timeout = window.setTimeout(() => {
      const project: StoredEditorProject = {
        scenes, activeSceneId, activeLayerId, aspect, musicUrl, musicName, savedAt: Date.now(),
        id: savedProjectId || undefined,
        name: projectName,
        brandKit
      };
      setStatus("Saving draft on this device…");
      void Promise.all([saveEditorProject(project), saveEditorBrandKit(brandKit)])
        .then(() => setStatus("Saved locally · " + new Date(project.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })))
        .catch((error) => {
          console.warn("ReelMind local draft save failed:", error);
          setStatus("Autosave failed. Keep this tab open and export a backup.");
        });
    }, 700);
    return () => window.clearTimeout(timeout);
  }, [hasLoadedProject, scenes, activeSceneId, activeLayerId, aspect, musicUrl, musicName, projectName, savedProjectId, brandKit]);

  const activeScene = scenes.find((scene) => scene.id === activeSceneId) ?? scenes[0];
  const activeLayer = activeScene.layers.find((layer) => layer.id === activeLayerId) ?? activeScene.layers[0];
  const totalDuration = useMemo(() => scenes.reduce((sum, scene) => sum + scene.duration, 0), [scenes]);
  const dimensions = ratioDimensions[aspect];
  const visibleTemplates = viralTemplates.filter((template) =>
    (templateCategory === "All" || template.category === templateCategory) &&
    `${template.title} ${template.category} ${template.description}`.toLowerCase().includes(templateQuery.trim().toLowerCase())
  );

  const remember = () => {
    setHistory((items) => [...items.slice(-39), { scenes, activeSceneId, activeLayerId, aspect }]);
    setFuture([]);
    setDownloadUrl("");
  };
  const patchScene = (patch: Partial<Scene>) => { remember(); setScenes((items) => items.map((scene) => scene.id === activeSceneId ? { ...scene, ...patch } : scene)); };
  const patchLayer = (patch: Partial<TextLayer>) => {
    remember();
    setScenes((items) => items.map((scene) => scene.id === activeSceneId ? { ...scene, layers: scene.layers.map((layer) => layer.id === activeLayerId ? { ...layer, ...patch } : layer) } : scene));
  };
  const applyTemplate = (template: Scene[]) => {
    remember();
    const baseId = Date.now();
    const nextScenes = template.map((scene, index) => ({
      ...scene,
      id: `scene-${baseId}-${index}`,
      layers: scene.layers.map((layer, layerIndex) => ({ ...layer, id: `layer-${baseId}-${index}-${layerIndex}` }))
    }));
    setScenes(nextScenes);
    setActiveSceneId(nextScenes[0]?.id ?? "");
    setActiveLayerId(nextScenes[0]?.layers[0]?.id ?? "");
    setPanel("Scenes");
    setMobilePanelOpen(false);
  };
  const undo = () => {
    if (!history.length) return;
    const previous = history[history.length - 1];
    setFuture((items) => [...items, { scenes, activeSceneId, activeLayerId, aspect }]);
    setHistory((items) => items.slice(0, -1));
    setScenes(previous.scenes); setActiveSceneId(previous.activeSceneId); setActiveLayerId(previous.activeLayerId); setAspect(previous.aspect);
    setDownloadUrl("");
  };
  const redo = () => {
    if (!future.length) return;
    const next = future[future.length - 1];
    setHistory((items) => [...items, { scenes, activeSceneId, activeLayerId, aspect }]);
    setFuture((items) => items.slice(0, -1));
    setScenes(next.scenes); setActiveSceneId(next.activeSceneId); setActiveLayerId(next.activeLayerId); setAspect(next.aspect);
    setDownloadUrl("");
  };

  const loadPhoto = useCallback((scene: Scene) => {
    if (!scene.photoUrl) return null;
    const existing = photoCache.current.get(scene.photoUrl);
    if (existing) return existing;
    const image = new Image();
    image.onload = () => {
      photoCache.current.set(scene.photoUrl!, image);
      setScenes((items) => items.map((item) => item.id === scene.id ? { ...item } : item));
    };
    image.src = scene.photoUrl;
    photoCache.current.set(scene.photoUrl, image);
    return image;
  }, [setScenes]);

  const colorFromGradient = (value: string) => value.match(/#[0-9a-fA-F]{3,8}/g) ?? ["#32124a", "#9d174d"];
  const fillBackground = useCallback((ctx: CanvasRenderingContext2D, scene: Scene, width: number, height: number) => {
    const colors = colorFromGradient(scene.background);
    if (scene.background.startsWith("linear-gradient")) {
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, colors[0]); gradient.addColorStop(1, colors[1] ?? colors[0]);
      ctx.fillStyle = gradient;
    } else ctx.fillStyle = scene.background;
    ctx.fillRect(0, 0, width, height);
  }, []);

  const drawScene = useCallback((scene: Scene, elapsed: number, ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.clearRect(0, 0, width, height);
    fillBackground(ctx, scene, width, height);
    const image = loadPhoto(scene);
    if (image?.complete && image.naturalWidth) {
      const maxWidth = width * 0.54;
      const maxHeight = height * 0.72;
      const scale = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
      const imageWidth = image.naturalWidth * scale;
      const imageHeight = image.naturalHeight * scale;
      const photoScale = scene.photoScale ?? 1;
      const photoCenterX = width * ((scene.photoX ?? (scene.photoSide === "left" ? 30 : 70)) / 100);
      const photoCenterY = height * ((scene.photoY ?? 50) / 100);
      ctx.save(); ctx.globalAlpha = 0.96;
      ctx.translate(photoCenterX, photoCenterY); ctx.rotate(((scene.photoRotation ?? 0) * Math.PI) / 180); ctx.scale(photoScale, photoScale);
      ctx.drawImage(image, -imageWidth / 2, -imageHeight / 2, imageWidth, imageHeight);
      ctx.restore();
    } else if (!scene.photoUrl && !scene.layers.some((l) => l.shape || l.src)) {
      // Empty image slot: subtle dashed frame signals where the creator can place a photo.
      const slotWidth = width * 0.34;
      const slotHeight = height * 0.36;
      const x = scene.photoSide === "left" ? width * 0.06 : width * 0.94 - slotWidth;
      const y = height * 0.47 - slotHeight / 2;
      ctx.save(); ctx.strokeStyle = "rgba(255,255,255,.32)"; ctx.lineWidth = Math.max(2, width / 500);
      ctx.setLineDash([width / 90, width / 70]); ctx.strokeRect(x, y, slotWidth, slotHeight);
      ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.font = `500 ${Math.max(18, width / 42)}px Arial`; ctx.textAlign = "center";
      ctx.fillText("ADD PHOTO", x + slotWidth / 2, y + slotHeight / 2); ctx.restore();
    }
    scene.layers.forEach((layer) => {
      // Animate relative to this scene time, for both preview and canvas export.
      const enter = Math.min(1, Math.max(0, elapsed / 0.8));
      let alpha = 1; let offsetY = 0; let scale = 1;
      if (layer.animation === "fade") alpha = easeOutCubic(enter);
      if (layer.animation === "slide") offsetY = (1 - easeOutCubic(enter)) * height * 0.12;
      let offsetX = 0; let rotation = 0;
      if (layer.animation === "pop") scale = 0.45 + 0.55 * easeOutBack(enter);
      if (layer.animation === "bounce") offsetY += -Math.abs(Math.sin(elapsed * 7)) * height * 0.035;
      if (layer.animation === "float") offsetY += Math.sin(elapsed * 2.6) * height * 0.025;
      if (layer.animation === "spin") rotation = elapsed * Math.PI * 2;
      if (layer.animation === "shake") offsetX = Math.sin(elapsed * 24) * width * 0.012;
      if (layer.animation === "pulse") scale *= 1 + Math.sin(elapsed * 5) * 0.1;
      ctx.save(); ctx.globalAlpha = alpha * (layer.opacity ?? 1);
      ctx.translate(width * layer.x / 100 + offsetX, height * layer.y / 100 + offsetY);
      ctx.rotate(rotation + (((layer.rotation ?? 0) * Math.PI) / 180)); ctx.scale(scale * (layer.scale ?? 1), scale * (layer.scale ?? 1)); ctx.fillStyle = layer.color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (layer.shape || layer.src) {
        let pic = layer.src ? elementImages.get(layer.src) : undefined;
        if (layer.src && !pic) { pic = new Image(); pic.onload = () => setImageTick((n) => n + 1); pic.src = layer.src; elementImages.set(layer.src, pic); }
        drawElement(ctx, { ...layer, w: layer.w ?? 400, h: layer.h ?? 400 }, width / 1080, pic); ctx.restore(); return;
      }
      const size = layer.fontSize * (width / 1080);
      ctx.font = `900 ${size}px "${layer.fontFamily}"`;
      ctx.shadowColor = "rgba(0,0,0,.24)"; ctx.shadowBlur = width / 70;
      const lines = layer.text.split("\n"); const lineHeight = size * 1.08;
      styleText(ctx, layer, size);
      const paint = ctx.fillStyle;
      lines.forEach((line, index) => { const lineY = (index - (lines.length - 1) / 2) * lineHeight; if (layer.backgroundColor && layer.backgroundColor !== "transparent") { const metrics = ctx.measureText(line); ctx.fillStyle = layer.backgroundColor; ctx.fillRect(-metrics.width / 2 - size * 0.16, lineY - lineHeight * 0.43, metrics.width + size * 0.32, lineHeight * 0.86); ctx.fillStyle = paint; } if (layer.outlineWidth > 0) { ctx.lineJoin = "round"; ctx.strokeStyle = layer.outlineColor; ctx.lineWidth = layer.outlineWidth * (width / 1080); ctx.strokeText(line, 0, lineY, width * 0.88); } ctx.fillText(line, 0, lineY, width * 0.88); });
      ctx.restore();
    });
  }, [fillBackground, loadPhoto, imageTick]);

  useEffect(() => {
    const canvas = canvasRef.current; const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || isPlaying || isExporting) return;
    drawScene(activeScene, 1, ctx, canvas.width, canvas.height);
  }, [activeScene, aspect, drawScene, isExporting, isPlaying]);

  useEffect(() => {
    const link = document.createElement("link");
    link.href = "https://fonts.googleapis.com/css2?family=Anton&family=Bebas+Neue&family=Caveat:wght@400;700&family=Dancing+Script:wght@400;700&family=Poppins:wght@400;700;800;900&display=swap";
    link.rel = "stylesheet"; document.head.appendChild(link);
    return () => { document.head.removeChild(link); };
  }, []);

  const addScene = () => {
    const id = `scene-${Date.now()}`; const layerId = `layer-${Date.now()}`;
    remember();
    setScenes((items) => [...items, { id, name: `Scene ${items.length + 1}`, background: "linear-gradient(135deg, #251044, #831843)", duration: 3, photoSide: "right", layers: [makeLayer(layerId, "Your text", brandKit.colors[0] ?? "#ffffff", brandKit.fontFamily, 70, 50, 50)] }]);
    setActiveSceneId(id); setActiveLayerId(layerId); setPanel("Scenes");
  };
  const deleteScene = (id: string) => {
    if (scenes.length <= 1) return;
    remember();
    const remaining = scenes.filter((scene) => scene.id !== id);
    setScenes(remaining);
    if (activeSceneId === id) { setActiveSceneId(remaining[0].id); setActiveLayerId(remaining[0].layers[0]?.id ?? ""); }
  };
  const addText = () => {
    const id = `layer-${Date.now()}`; remember();
    setScenes((items) => items.map((scene) => scene.id === activeSceneId ? { ...scene, layers: [...scene.layers, makeLayer(id, "New text", brandKit.colors[0] ?? "#ffffff", brandKit.fontFamily, 58, 50, 60, "fade")] } : scene));
    setActiveLayerId(id); setPanel("Text");
  };
  const addCharacter = (character: string, animation: AnimationName = "bounce") => {
    const id = `character-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    remember();
    setScenes((items) => items.map((scene) => scene.id === activeSceneId ? { ...scene, layers: [...scene.layers, makeLayer(id, character, "#ffffff", "Arial", 116, 50, 55, animation)] } : scene));
    setActiveLayerId(id);
    setPanel("Stickers");
    setStatus(`${character} sticker added. Drag or resize it on the canvas.`);
  };
  const applyLayout = (layout: typeof layoutNames[number]) => {
    const colors = brandKit.colors.length ? brandKit.colors : defaultBrandKit.colors;
    const layers = activeScene.layers.map((layer, index) => {
      const position = (x: number, y: number) => ({ ...layer, x, y });
      if (layout === "Photo left") return position(68, 34 + index * 14);
      if (layout === "Photo right") return position(32, 34 + index * 14);
      if (layout === "Lower third") return position(50, 76 - (activeScene.layers.length - index - 1) * 9);
      if (layout === "Quote card") return {
        ...position(50, 42 + index * 13),
        color: colors[index % colors.length],
        backgroundColor: "rgba(0,0,0,0.55)"
      };
      return position(50, 38 + index * 14);
    });
    patchScene({
      layers,
      ...(layout === "Photo left" ? { photoSide: "left" as const } : {}),
      ...(layout === "Photo right" ? { photoSide: "right" as const } : {})
    });
    setStatus(`${layout} layout applied to the active scene.`);
  };
  const currentProject = (id = savedProjectId, name = projectName): StoredEditorProject => ({
    scenes,
    activeSceneId,
    activeLayerId,
    aspect,
    musicUrl,
    musicName,
    savedAt: Date.now(),
    id: id || undefined,
    name: name.trim() || "Untitled project",
    brandKit
  });
  const applyStoredProject = (project: StoredEditorProject) => {
    const importedScenes = project.scenes.filter(isScene);
    if (!importedScenes.length || importedScenes.length !== project.scenes.length) {
      throw new Error("Project file has invalid or missing scene data.");
    }
    setScenes(importedScenes);
    setActiveSceneId(importedScenes.some((scene) => scene.id === project.activeSceneId) ? project.activeSceneId : importedScenes[0].id);
    setActiveLayerId(importedScenes.flatMap((scene) => scene.layers).some((layer) => layer.id === project.activeLayerId) ? project.activeLayerId : importedScenes[0].layers[0]?.id ?? "");
    setAspect(aspectOptions.some((option) => option.value === project.aspect) ? project.aspect : "9:16");
    setMusicUrl(project.musicUrl || "");
    setMusicName(project.musicName || "");
    setProjectName(project.name || "Untitled project");
    setBrandKit(project.brandKit && isEditorBrandKit(project.brandKit) ? project.brandKit : defaultBrandKit);
    setHistory([]);
    setFuture([]);
    setDownloadUrl("");
    setPlayhead(0);
  };
  const openSavedProject = async (id: string) => {
    try {
      const project = await loadNamedEditorProject(id);
      if (!project) throw new Error("Saved project could not be found.");
      applyStoredProject(project);
      setSavedProjectId(project.id);
      setStatus(`Opened "${project.name}" from this device.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not open this saved project.");
    }
  };
  const saveProjectToLibrary = async (asCopy = false) => {
    const id = !asCopy && savedProjectId ? savedProjectId : `project-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const name = projectName.trim() || "Untitled project";
    const project: SavedEditorProject = { ...currentProject(id, name), id, name };
    try {
      await saveNamedEditorProject(project);
      setSavedProjectId(id);
      setSavedProjects(await listSavedEditorProjects());
      setStatus(`"${name}" saved on this device.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save this project.");
    }
  };
  const startNewProject = async () => {
    if (!window.confirm("Start a new project? Your current draft stays saved on this device.")) return;
    const id = savedProjectId || `project-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const name = projectName.trim() || "Untitled project";
    try {
      await saveNamedEditorProject({ ...currentProject(id, name), id, name });
      setSavedProjects(await listSavedEditorProjects());
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not preserve the current project.");
      return;
    }
    const timestamp = Date.now();
    const nextScenes = starterScenes.map((scene, index) => ({
      ...scene,
      id: `scene-${timestamp}-${index}`,
      layers: scene.layers.map((layer, layerIndex) => ({ ...layer, id: `layer-${timestamp}-${index}-${layerIndex}` }))
    }));
    setScenes(nextScenes);
    setActiveSceneId(nextScenes[0].id);
    setActiveLayerId(nextScenes[0].layers[0]?.id ?? "");
    setAspect("9:16");
    setMusicUrl("");
    setMusicName("");
    setProjectName("Untitled project");
    setSavedProjectId("");
    setHistory([]);
    setFuture([]);
    setDownloadUrl("");
    setPlayhead(0);
    setStatus("New local project created.");
  };
  const downloadProjectBackup = () => {
    const project = currentProject();
    const blob = new Blob([JSON.stringify({ format: "reelmind-editor-project", version: 1, project }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(project.name || "reelmind-project").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "reelmind-project"}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("Project backup downloaded. Keep it on your device to restore later.");
  };
  const addElement = (el: ElementPatch) => {
    const id = `element-${Date.now()}`; remember();
    const base = { ...makeLayer(id, "", el.color ?? brandKit.colors[1] ?? "#a855f7", "Arial", 58, 50, 50, "fade"), ...el, color: el.color ?? brandKit.colors[1] ?? "#a855f7" };
    setScenes((items) => items.map((scene) => scene.id === activeSceneId ? { ...scene, layers: [...scene.layers, base] } : scene));
    setActiveLayerId(id); setStatus("Jud gaya. Canvas par kheench kar jagah aur size badlo.");
  };
  const applyKit = (kit: Kit) => {
    const stamp = Date.now();
    const layers = kit.items.map((item, i) => ({ ...makeLayer(`kit-${stamp}-${i}`, item.text ?? "", item.color ?? "#ffffff", item.fontFamily ?? "Poppins", item.fontSize ?? 58, item.x ?? 50, item.y, "fade"), ...item, x: item.x ?? 50, text: item.text ?? "" }));
    patchScene({ background: kit.background, layers, photoUrl: undefined, photoName: undefined });
    setActiveLayerId(layers[layers.length - 1].id); setStatus(`${kit.name} design lag gaya. Kisi bhi text par tap karke badlo.`);
  };
  const clipboard = useRef<TextLayer | null>(null);
  const [canPaste, setCanPaste] = useState(false);
  const layerAction = (action: BarAction) => {
    if (action === "undo") return undo();
    if (action === "redo") return redo();
    if (action === "paste") {
      if (!clipboard.current) return;
      const pasted = { ...clipboard.current, id: `paste-${Date.now()}`, y: Math.min(95, clipboard.current.y + 5) };
      patchScene({ layers: [...activeScene.layers, pasted] }); setActiveLayerId(pasted.id); return;
    }
    if (!activeLayer) return;
    if (action === "clip") { clipboard.current = { ...activeLayer }; setCanPaste(true); setStatus("Copy ho gaya. Kisi bhi page par Paste dabao."); return; }
    if (action === "left" || action === "right") return patchLayer({ x: action === "left" ? 22 : 78 });
    if (action === "top" || action === "bottom") return patchLayer({ y: action === "top" ? 12 : 88 });
    if (action === "centerX") return patchLayer({ x: 50 });
    if (action === "centerY") return patchLayer({ y: 50 });
    const rest = activeScene.layers.filter((l) => l.id !== activeLayer.id);
    if (action === "delete" && !rest.length) return;
    const copy = { ...activeLayer, id: `copy-${Date.now()}`, x: Math.min(95, activeLayer.x + 4), y: Math.min(95, activeLayer.y + 4) };
    const layers = action === "copy" ? [...activeScene.layers, copy] : action === "delete" ? rest : action === "front" ? [...rest, activeLayer] : [activeLayer, ...rest];
    patchScene({ layers });
    if (action === "copy") setActiveLayerId(copy.id);
    if (action === "delete") setActiveLayerId(rest[rest.length - 1].id);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); layerAction("delete"); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") { e.preventDefault(); layerAction("copy"); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  });
  const exportCurrentDesign = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setStatus("Design preview is not ready yet.");
      return;
    }
    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          setStatus("Could not export this design as PNG.");
          return;
        }
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${activeScene.name.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "design"}.png`;
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatus("Current design downloaded as a high-resolution PNG.");
      }, "image/png");
    } catch (error) {
      setStatus(error instanceof Error ? `PNG export failed: ${error.message}` : "PNG export failed.");
    }
  };
  const importProjectBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 50 * 1024 * 1024) throw new Error("Project backup is too large (maximum 50 MB).");
      const parsed: unknown = JSON.parse(await file.text());
      if (!isRecord(parsed) || parsed.format !== "reelmind-editor-project" || !isStoredProject(parsed.project)) {
        throw new Error("This file is not a valid ReelMind editor backup.");
      }
      applyStoredProject(parsed.project);
      setSavedProjectId("");
      setStatus("Project backup imported. Save it to your local project library.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not import this project backup.");
    } finally {
      input.value = "";
    }
  };
  const removeSavedProject = async (project: SavedEditorProjectSummary) => {
    if (!window.confirm(`Delete "${project.name}" from this device?`)) return;
    try {
      await deleteNamedEditorProject(project.id);
      setSavedProjects(await listSavedEditorProjects());
      if (savedProjectId === project.id) setSavedProjectId("");
      setStatus(`"${project.name}" deleted from this device.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not delete this saved project.");
    }
  };
  const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0]; if (!file) return;
    if (!file.type.startsWith("image/")) { setStatus("Please choose an image file."); input.value = ""; return; }
    try {
      const url = await fileAsDataUrl(file);
      patchScene({ photoUrl: url, photoName: file.name });
      setStatus(`Photo loaded: ${file.name}. Draft autosave ho jayega.`);
    } catch {
      setStatus("Photo read nahi hui. Dusri JPG, PNG ya WEBP file try karein.");
    } finally {
      input.value = "";
    }
  };
  const handleMusic = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0]; if (!file) return;
    if (!file.type.startsWith("audio/")) { setStatus("Please choose an audio file."); input.value = ""; return; }
    try {
      const nextUrl = await fileAsDataUrl(file);
      setMusicUrl(nextUrl); setMusicName(file.name); setDownloadUrl("");
      setStatus(`Music loaded: ${file.name}. Draft autosave ho jayega.`);
    } catch {
      setStatus("Audio read nahi hui. Dusri audio file try karein.");
    } finally {
      input.value = "";
    }
  };
  const reorderScene = (event: DragEvent<HTMLButtonElement>, targetId: string) => {
    event.preventDefault();
    const sourceId = dragSceneId.current; dragSceneId.current = null;
    if (!sourceId || sourceId === targetId) return;
    remember();
    setScenes((items) => {
      const copy = [...items]; const sourceIndex = copy.findIndex((scene) => scene.id === sourceId); const targetIndex = copy.findIndex((scene) => scene.id === targetId);
      if (sourceIndex < 0 || targetIndex < 0) return items;
      const [moved] = copy.splice(sourceIndex, 1); copy.splice(targetIndex, 0, moved); return copy;
    });
  };

  const stopPlayback = () => {
    if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
    animationRef.current = null;
    const audio = previewAudioRef.current;
    if (audio) { audio.pause(); audio.currentTime = 0; }
    setIsPlaying(false);
  };
  const playPreview = () => {
    if (isPlaying) { stopPlayback(); return; }
    const canvas = canvasRef.current; const ctx = canvas?.getContext("2d"); if (!canvas || !ctx) return;
    setIsPlaying(true);
    const audio = previewAudioRef.current;
    if (audio && musicUrl) { audio.currentTime = 0; void audio.play().catch(() => setStatus("Browser ne music playback roka. Audio panel se Play dabakar allow karein.")); }
    const started = performance.now();
    const frame = (now: number) => {
      const elapsed = (now - started) / 1000;
      if (elapsed >= totalDuration) { setPlayhead(0); stopPlayback(); return; }
      setPlayhead(elapsed);
      let remaining = elapsed; let scene = scenes[0];
      for (const item of scenes) { scene = item; if (remaining < item.duration) break; remaining -= item.duration; }
      drawScene(scene, remaining, ctx, canvas.width, canvas.height);
      animationRef.current = requestAnimationFrame(frame);
    };
    animationRef.current = requestAnimationFrame(frame);
  };

  const generateVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || isExporting || isPlaying) return;
    if (!("MediaRecorder" in window) || !canvas.captureStream) { setStatus("Is browser mein canvas recording support nahi hai. Latest Chrome/Edge try karein."); return; }
    setIsExporting(true); setProgress(0); setDownloadUrl(""); setStatus("Browser mein video record ho raha hai…");
    let stream: MediaStream | undefined;
    let audioContext: AudioContext | undefined;
    let audioSource: MediaElementAudioSourceNode | undefined;
    let musicElement: HTMLAudioElement | undefined;
    let recorder: MediaRecorder | undefined;
    try {
      stream = canvas.captureStream(30);
      if (musicUrl) {
        audioContext = new AudioContext(); musicElement = new Audio(musicUrl); musicElement.loop = true;
        audioSource = audioContext.createMediaElementSource(musicElement);
        const destination = audioContext.createMediaStreamDestination();
        audioSource.connect(destination); audioSource.connect(audioContext.destination);
        const liveStream = stream; destination.stream.getAudioTracks().forEach((track) => liveStream.addTrack(track));
        await audioContext.resume();
      }
      // Most current browsers can record MP4 directly, which needs no slow conversion step.
      const mimeType = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp9,opus"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "video/webm";
      recorder = new MediaRecorder(stream, { mimeType }); recorderRef.current = recorder; chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      const rec = recorder; const recorded = new Promise<Blob>((resolve, reject) => { rec.onerror = () => reject(new Error("Browser recording failed.")); rec.onstop = () => resolve(new Blob(chunksRef.current, { type: mimeType.split(";")[0] })); });
      await musicElement?.play().catch(() => setStatus("Music autoplay block hua; export bina music ke ho sakta hai."));
      recorder.start(250);
      const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Canvas context unavailable.");
      const started = performance.now();
      await new Promise<void>((resolve) => {
        const frame = (now: number) => {
          const elapsed = (now - started) / 1000;
          setProgress(Math.min(60, Math.round(elapsed / totalDuration * 60))); setPlayhead(Math.min(elapsed, totalDuration));
          if (elapsed >= totalDuration) { resolve(); return; }
          let remaining = elapsed; let scene = scenes[0];
          for (const item of scenes) { scene = item; if (remaining < item.duration) break; remaining -= item.duration; }
          drawScene(scene, remaining, ctx, canvas.width, canvas.height);
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
      recorder.stop(); const webmBlob = await recorded;
      stream.getTracks().forEach((track) => track.stop()); stream = undefined;
      musicElement?.pause(); audioSource?.disconnect(); await audioContext?.close(); audioContext = undefined;
      const save = (blob: Blob, note: string) => { setDownloadUrl(URL.createObjectURL(blob)); setDownloadExt(blob.type.includes("mp4") ? "mp4" : "webm"); setProgress(100); setStatus(note); };
      if (mimeType.startsWith("video/mp4")) { save(webmBlob, "MP4 ready hai — download karo."); return; }
      save(webmBlob, "WebM video ready hai, abhi download kar sakte ho. MP4 bhi ban rahi hai…");
      setProgress(60);
      let ffmpeg = ffmpegRef.current;
      if (!ffmpeg) {
        ffmpeg = new FFmpeg();
        ffmpeg.on("progress", ({ progress: value }) => setProgress(60 + Math.max(0, Math.min(39, Math.round(value * 39)))));
        const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd";
        await ffmpeg.load({ coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"), wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm") });
        ffmpegRef.current = ffmpeg;
      }
      await ffmpeg.writeFile("input.webm", await fetchFile(webmBlob));
      await ffmpeg.exec(["-i", "input.webm", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-c:a", "aac", "output.mp4"]);
      const data = await ffmpeg.readFile("output.mp4");
      save(new Blob([data as BlobPart], { type: "video/mp4" }), "MP4 ready hai — download karo.");
      await ffmpeg.deleteFile("input.webm").catch(() => undefined); await ffmpeg.deleteFile("output.mp4").catch(() => undefined);
    } catch (error) {
      console.error(error);
      setStatus(`Export error: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      if (recorder && recorder.state !== "inactive") recorder.stop();
      stream?.getTracks().forEach((track) => track.stop());
      musicElement?.pause();
      audioSource?.disconnect();
      if (audioContext && audioContext.state !== "closed") await audioContext.close().catch(() => undefined);
      recorderRef.current = null;
      setIsExporting(false);
    }
  };

  const canvasStyle: CSSProperties = { aspectRatio: aspect.replace(":", " / "), width: `min(100%, ${Math.round(560 * dimensions.width / dimensions.height)}px)`, height: `min(100%, 560px)` };
  const openPanel = (name: string) => { setPanel(name); setMobilePanelOpen(true); };

  return (
    <main className="editor-shell min-h-screen text-white">
      <header className="editor-topbar">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" aria-label="Back to home" className="editor-logo">R</Link>
          <div className="min-w-0"><div className="truncate text-sm font-extrabold tracking-tight">ReelMind <span className="text-fuchsia-300">Design Studio</span></div><div className="truncate text-[10px] text-zinc-500">{projectName} · saved on this device</div></div>
        </div>
        <div className="flex items-center gap-2">
          <StudioSwitcher active="design" />
          <label className="sr-only" htmlFor="aspectRatio">Design size</label>
          <select id="aspectRatio" value={aspect} onChange={(e) => { remember(); setAspect(e.target.value as AspectRatio); }} className="editor-select hidden sm:block">{aspectOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
          <button title="Undo last change" aria-label="Undo last change" onClick={undo} disabled={!history.length} className="editor-tool-btn">↶</button>
          <button title="Redo last change" aria-label="Redo last change" onClick={redo} disabled={!future.length} className="editor-tool-btn">↷</button>
          <button onClick={() => void saveProjectToLibrary()} className="editor-save">Save</button>
          <button onClick={generateVideo} disabled={isExporting || isPlaying} className="editor-export">{isExporting ? "Exporting…" : "↥ Export MP4"}</button>
        </div>
      </header>

      <div className="editor-workspace">
        <aside className="editor-left">
          <nav className="editor-rail" aria-label="Editor tools">
            {Object.keys(iconByPanel).map((name) => <button key={name} title={panelLabels[name]} aria-label={panelLabels[name]} onClick={() => openPanel(name)} className={`editor-rail-btn ${panel === name ? "active" : ""}`}><span>{iconByPanel[name]}</span><small>{panelLabels[name]}</small></button>)}
          </nav>
          <div className={`editor-content-panel ${mobilePanelOpen ? "mobile-open" : ""}`}>
            <div className="mb-4 flex items-center justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-fuchsia-300">Design tools</p><h2 className="mt-1 text-base font-bold">{panelLabels[panel] ?? panel}</h2></div><button className="editor-close sm:hidden" onClick={() => setMobilePanelOpen(false)}>✕</button></div>
            {panel === "Elements" && <ElementsPanel onAdd={addElement} onError={setStatus} onBackground={(background) => patchScene({ background })} onKit={applyKit} />}
            {panel === "Projects" && <div className="space-y-3">
              <p className="text-xs leading-5 text-zinc-400">Projects stay in this browser on this device. Download a JSON backup before clearing browser data.</p>
              <button onClick={() => void startNewProject()} className="editor-secondary w-full">＋ New project</button>
              <label className="block"><span className="label">PROJECT NAME</span><input className="editor-input" maxLength={60} value={projectName} onChange={(e) => setProjectName(e.target.value)} /></label>
              <button onClick={() => void saveProjectToLibrary()} className="gradient-button w-full rounded-xl px-3 py-2.5 text-xs font-bold">Save project</button>
              <button onClick={() => void saveProjectToLibrary(true)} className="editor-secondary w-full">Save as a copy</button>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={downloadProjectBackup} className="editor-secondary">Export backup</button>
                <label className="editor-secondary cursor-pointer text-center">Import backup<input type="file" accept="application/json,.json" onChange={(e) => void importProjectBackup(e)} className="sr-only" /></label>
              </div>
              <div className="border-t border-white/10 pt-3">
                <div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-bold">On this device</h3><span className="text-[10px] text-zinc-500">{savedProjects.length}</span></div>
                {savedProjects.length === 0 && <p className="text-[11px] text-zinc-500">Saved projects will appear here.</p>}
                <div className="space-y-2">{savedProjects.map((project) => <div key={project.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.03] p-2">
                  <button onClick={() => void openSavedProject(project.id)} className="min-w-0 flex-1 text-left"><span className="block truncate text-xs font-semibold">{project.name}</span><span className="text-[9px] text-zinc-500">{new Date(project.savedAt).toLocaleDateString()}</span></button>
                  <button aria-label={`Delete ${project.name}`} onClick={() => void removeSavedProject(project)} className="rounded px-2 py-1 text-xs text-rose-300">×</button>
                </div>)}</div>
              </div>
            </div>}
            {panel === "Templates" && <div className="space-y-3">
              <p className="text-xs font-bold text-fuchsia-300">⭐ Best templates (har cheez edit hoti hai)</p>
              <KitGrid onKit={applyKit} />
              <div className="rounded-xl border border-fuchsia-400/20 bg-fuchsia-400/5 p-3"><b className="text-sm">Choose a template to get started</b><p className="mt-1 text-xs leading-5 text-zinc-400">Click a design, then replace the text and upload your photo. All {viralTemplates.length} designs are editable.</p></div>
              <input className="editor-input" aria-label="Search templates" placeholder="Search templates…" value={templateQuery} onChange={(event) => setTemplateQuery(event.target.value)} />
              <select aria-label="Template category" className="editor-select w-full" value={templateCategory} onChange={(event) => setTemplateCategory(event.target.value)}>{templateCategories.map((category) => <option key={category}>{category}</option>)}</select>
              {visibleTemplates.length === 0 && <p className="rounded-xl border border-white/10 p-4 text-xs text-zinc-400">No templates match that search. Try another word or category.</p>}
              {visibleTemplates.map((template) => <button key={template.title} onClick={() => applyTemplate(buildFullReel(template.scene))} className="template-tile w-full text-left">
                <span className="template-swatch flex items-center justify-center text-center text-[11px] font-black leading-tight" style={{ background: template.scene.background, color: template.scene.layers[0]?.color ?? "#fff" }}>{template.scene.layers.slice(0, 2).map((layer) => layer.text).join("\n")}</span>
                <span className="min-w-0"><b>{template.title}</b><small>{template.category} · {template.description}</small></span>
              </button>)}
              <button onClick={() => applyTemplate(starterScenes)} className="template-tile w-full text-left"><span className="template-swatch bg-gradient-to-br from-rose-950 via-rose-800 to-orange-100">HEY<br />Guys</span><span><b>Classic reaction · 3 scenes</b><small>Original multi-scene starter project</small></span></button>
              <p className="text-xs leading-5 text-zinc-500">Trend-inspired original layouts, not a guarantee of virality. Use your own or licensed photos, clips and audio.</p>
            </div>}{panel === "Layouts" && <div className="space-y-3">
              <p className="text-xs leading-5 text-zinc-400">Apply a composition to the active scene. Text and photo remain editable.</p>
              {layoutNames.map((layout) => <button key={layout} onClick={() => applyLayout(layout)} className="template-tile w-full text-left">
                <span className="template-swatch grid place-items-center bg-gradient-to-br from-slate-900 to-fuchsia-900 text-lg font-black">{layout === "Photo left" ? "▧ T" : layout === "Photo right" ? "T ▧" : layout === "Lower third" ? "━━ T" : layout === "Quote card" ? "❝ T ❞" : "T"}</span>
                <span><b>{layout}</b><small>Active scene composition</small></span>
              </button>)}
              <p className="text-[10px] text-zinc-500">Canvas ratio can be changed in the top toolbar.</p>
            </div>}
            {panel === "Text" && <div className="space-y-3"><button onClick={addText} className="editor-secondary w-full">＋ Add text layer</button>{activeScene.layers.map((layer) => <button key={layer.id} onClick={() => setActiveLayerId(layer.id)} className={`layer-list-item ${activeLayerId === layer.id ? "selected" : ""}`}><span className="font-bold">T</span><span className="truncate text-left">{layer.text.replaceAll("\n", " ") || "Text layer"}</span></button>)}</div>}
            {panel === "Stickers" && <div className="space-y-4"><div className="rounded-xl border border-fuchsia-400/20 bg-fuchsia-400/5 p-3"><b className="text-sm">Sticker library</b><p className="mt-1 text-xs leading-5 text-zinc-400">Add an emoji sticker, then drag, resize, rotate or animate it on the canvas.</p></div>{characterPacks.map((pack) => <section key={pack.title}><h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">{pack.title}</h3><div className="grid grid-cols-4 gap-2">{pack.items.map((sticker) => <button key={sticker} title={`Add ${sticker} sticker`} onClick={() => addCharacter(sticker)} className="flex aspect-square items-center justify-center rounded-xl border border-white/10 bg-white/[.04] text-2xl transition hover:border-fuchsia-400/60 hover:bg-fuchsia-400/10">{sticker}</button>)}</div></section>)}</div>}
            {panel === "Brand Kit" && <div className="space-y-4">
              <p className="text-xs leading-5 text-zinc-400">Your palette and font are saved locally and used for new text layers.</p>
              <label className="block"><span className="label">BRAND NAME</span><input className="editor-input" maxLength={40} value={brandKit.name} onChange={(e) => setBrandKit((current) => ({ ...current, name: e.target.value }))} /></label>
              <label className="block"><span className="label">BRAND FONT</span><select className="editor-select w-full" value={brandKit.fontFamily} onChange={(e) => setBrandKit((current) => ({ ...current, fontFamily: e.target.value }))}>{fonts.map((font) => <option key={font}>{font}</option>)}</select></label>
              <div><span className="label">BRAND COLORS</span><div className="mt-2 space-y-2">{brandKit.colors.map((color, index) => <label key={index} className="flex items-center gap-2 rounded-lg border border-white/10 p-2"><input type="color" value={color} onChange={(e) => setBrandKit((current) => ({ ...current, colors: current.colors.map((item, itemIndex) => itemIndex === index ? e.target.value : item) }))} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent" /><span className="flex-1 text-xs text-zinc-300">{color}</span><button type="button" onClick={() => setBrandKit((current) => ({ ...current, colors: current.colors.filter((_, itemIndex) => itemIndex !== index) }))} disabled={brandKit.colors.length <= 1} className="px-2 text-rose-300 disabled:opacity-30">×</button></label>)}</div></div>
              <button onClick={() => setBrandKit((current) => ({ ...current, colors: [...current.colors, "#ffffff"] }))} disabled={brandKit.colors.length >= 8} className="editor-secondary w-full disabled:opacity-40">＋ Add brand color</button>
              <button onClick={() => patchLayer({ color: brandKit.colors[0] ?? "#ffffff", fontFamily: brandKit.fontFamily })} className="gradient-button w-full rounded-xl px-3 py-2.5 text-xs font-bold">Apply primary style to selected text</button>
              <button onClick={() => setBrandKit(defaultBrandKit)} className="editor-secondary w-full">Reset brand kit</button>
            </div>}
            {panel === "Media" && <div className="space-y-4"><p className="text-xs leading-5 text-zinc-400">Add your own photo to this page.</p><label className="upload-box"><span className="text-2xl">＋</span><b>Upload photo</b><small>PNG, JPG, WEBP</small><input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" /></label>{activeScene.photoName && <div className="rounded-xl bg-white/5 p-3 text-xs text-zinc-300">{activeScene.photoName}<button onClick={() => patchScene({ photoUrl: undefined, photoName: undefined })} className="float-right text-rose-300">Remove</button></div>}<label className="label mt-4">Photo placement</label><select className="editor-select w-full" value={activeScene.photoSide ?? "right"} onChange={(e) => patchScene({ photoSide: e.target.value as Scene["photoSide"] })}><option value="left">Left side</option><option value="right">Right side</option></select></div>}
            {panel === "Audio" && <div className="space-y-4"><div className="rounded-xl border border-white/10 bg-white/[.03] p-3"><div className="mb-2 flex items-center gap-2"><span className="text-xl text-fuchsia-300">♫</span><div><b className="block text-sm">Background music</b><small className="text-xs text-zinc-500">Optional · saved on this device</small></div></div><label className="upload-box"><span className="text-2xl">＋</span><b>Choose an audio file</b><small>MP3, WAV, M4A</small><input type="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg" onChange={handleMusic} className="sr-only" /></label>{musicName && <><p className="mt-3 break-all text-xs text-zinc-300">{musicName}</p><audio key={musicUrl} src={musicUrl} controls preload="metadata" className="mt-3 w-full" /></>}</div><p className="text-xs leading-5 text-zinc-500">Music is optional. It plays with your preview and export.</p></div>}
            {panel === "Scenes" && <div className="space-y-3">
              <div className="flex items-center justify-between"><span className="text-xs text-zinc-500">{scenes.length} frames</span><button onClick={addScene} className="editor-secondary">＋ Add scene</button></div>
              {scenes.map((scene, index) => <motion.div layout key={scene.id} className={`scene-card ${scene.id === activeSceneId ? "selected" : ""}`}>
                <button draggable onDragStart={() => { dragSceneId.current = scene.id; }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => reorderScene(e, scene.id)} onClick={() => { setActiveSceneId(scene.id); setActiveLayerId(scene.layers[0]?.id ?? ""); }} className="w-full text-left">
                  <div className="flex items-center gap-3"><span className="drag-handle">⠿</span><span className="scene-number">{String(index + 1).padStart(2, "0")}</span><span className="min-w-0 flex-1 truncate text-xs font-bold">{scene.name}</span><span className="text-[10px] text-zinc-500">{scene.duration}s</span></div>
                  <div className="scene-mini-preview mt-3" style={{ background: scene.background }}>{scene.photoUrl && <span className="absolute inset-y-0 left-0 w-1/3 bg-white/20" />}{scene.layers.map((layer) => <span key={layer.id} style={{ color: layer.color, fontFamily: layer.fontFamily }} className="relative z-10 block truncate text-center font-black">{layer.text.replaceAll("\n", " ")}</span>)}</div>
                </button>
                <div className="mt-3 flex items-center gap-2"><label className="text-[10px] text-zinc-500">Trim / duration</label><input aria-label={`Scene ${index + 1} duration`} type="number" min="0.5" max="30" step="0.5" value={scene.duration} onChange={(e) => { const value = Math.min(30, Math.max(0.5, Number(e.target.value) || 0.5)); remember(); setScenes((items) => items.map((item) => item.id === scene.id ? { ...item, duration: value } : item)); }} className="editor-duration" /><span className="text-[10px] text-zinc-500">sec</span><button aria-label="Duplicate scene" onClick={() => { const copy = { ...scene, id: `scene-${Date.now()}`, name: `${scene.name} copy`, layers: scene.layers.map((layer) => ({ ...layer, id: `layer-${Date.now()}-${Math.random().toString(36).slice(2,6)}` })) }; remember(); setScenes((items) => [...items.slice(0, index + 1), copy, ...items.slice(index + 1)]); setStatus("Scene duplicated."); }} className="ml-auto text-xs text-violet-200 hover:text-white">Duplicate</button><button aria-label="Delete scene" onClick={() => deleteScene(scene.id)} disabled={scenes.length === 1} className="text-xs text-zinc-500 hover:text-rose-300 disabled:opacity-20">Delete ×</button></div>
                <div className="mt-3"><label className="sr-only" htmlFor={`scene-name-${scene.id}`}>Scene title</label><input id={`scene-name-${scene.id}`} className="editor-input" value={scene.name} onChange={(e) => { const name = e.target.value; setScenes((items) => items.map((item) => item.id === scene.id ? { ...item, name } : item)); }} placeholder="Scene name" /></div>
              </motion.div>)}
            </div>}
          </div>
        </aside>

        <section className="editor-stage">
          <div className="stage-toolbar"><div><span className="text-xs font-bold text-zinc-300">Preview</span><span className="ml-2 text-[10px] text-zinc-600">{dimensions.width} × {dimensions.height}</span></div><div className="flex items-center gap-2"><select aria-label="Canvas ratio" value={aspect} onChange={(e) => { remember(); setAspect(e.target.value as AspectRatio); }} className="editor-select sm:hidden">{aspectOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select><span className="hidden rounded-md bg-white/5 px-2 py-1 text-[10px] text-zinc-500 sm:inline">{aspect}</span><button onClick={exportCurrentDesign} className="editor-play">↓ PNG</button><button onClick={playPreview} disabled={isExporting} className="editor-play">{isPlaying ? "Ⅱ Pause" : "▶ Play"}</button></div></div>
          {activeLayer && <LayerBar opacity={activeLayer.opacity ?? 1} canDelete={activeScene.layers.length > 1} onAction={layerAction} canPaste={canPaste} layers={activeScene.layers} activeId={activeLayer.id} onSelect={setActiveLayerId} onOpacity={(opacity) => patchLayer({ opacity })} filter={activeLayer.filter} onFilter={activeLayer.src ? (filter) => patchLayer({ filter }) : undefined} />}
          <div className="stage-canvas-area"><div className="stage-glow" /><div className="stage-canvas-wrap relative" style={canvasStyle}><canvas ref={canvasRef} width={dimensions.width} height={dimensions.height} className="h-full w-full rounded-lg object-contain" aria-label="Design canvas preview" /><InteractiveCanvasOverlay layers={activeScene.layers} canvasWidth={dimensions.width} canvasHeight={dimensions.height} activeLayerId={selectedTarget === "photo" ? "__photo__" : activeLayerId} photoName={activeScene.photoName} photoSide={activeScene.photoSide} photoTransform={{ x: activeScene.photoX ?? (activeScene.photoSide === "left" ? 30 : 70), y: activeScene.photoY ?? 50, scale: activeScene.photoScale ?? 1, rotation: activeScene.photoRotation ?? 0 }} onSelectLayer={(id) => { setSelectedTarget("layer"); setActiveLayerId(id); }} onTransformLayer={(id, patch) => { setScenes((items) => items.map((scene) => scene.id !== activeSceneId ? scene : { ...scene, layers: scene.layers.map((layer) => layer.id === id ? { ...layer, ...patch } : layer) })); setDownloadUrl(""); }} onSelectPhoto={() => setSelectedTarget("photo")} onGestureStart={remember} onTransformPhoto={(patch) => { setSelectedTarget("photo"); setScenes((items) => items.map((scene) => scene.id === activeSceneId ? { ...scene, photoX: patch.x, photoY: patch.y, photoScale: patch.scale, photoRotation: patch.rotation } : scene)); setDownloadUrl(""); }} disabled={isPlaying || isExporting} /></div></div>
          <div className="stage-footnote"><span>Preview</span><span>Select text or photo to edit · drag to move</span></div>
        </section>

        <aside className={`editor-properties ${mobilePanelOpen && panel === "Properties" ? "mobile-properties-open" : ""}`}>
          <div className="mb-5"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-fuchsia-300">Inspector</p><h2 className="mt-1 text-base font-bold">Properties</h2></div>
          {activeLayer?.src && <PhotoTools src={activeLayer.src} width={activeLayer.w ?? 600} onChange={patchLayer} onError={setStatus} />}
          {activeLayer && !activeLayer.shape && !activeLayer.src && <StylePanel value={activeLayer} onChange={patchLayer} />}
          <div className="space-y-5">
            <div><label className="label">What are you editing?</label><select className="editor-select w-full" value={activeLayer.id} onChange={(e) => setActiveLayerId(e.target.value)}>{activeScene.layers.map((layer) => <option key={layer.id} value={layer.id}>{layer.text || "Text layer"}</option>)}</select></div>
            <div><label className="label" htmlFor="layerText">Text content</label><textarea id="layerText" className="editor-input min-h-20 resize-y" value={activeLayer.text} onChange={(e) => patchLayer({ text: e.target.value })} /></div>
            <div><label className="label" htmlFor="layerFont">Font family</label><select id="layerFont" className="editor-select w-full" value={activeLayer.fontFamily} onChange={(e) => patchLayer({ fontFamily: e.target.value })}>{fonts.map((font) => <option key={font}>{font}</option>)}</select></div>
            <div><div className="mb-2 flex justify-between"><label className="label mb-0" htmlFor="layerSize">Font size</label><span className="text-xs text-zinc-400">{activeLayer.fontSize}px</span></div><input id="layerSize" className="editor-range" type="range" min="18" max="180" value={activeLayer.fontSize} onChange={(e) => patchLayer({ fontSize: Number(e.target.value) })} /></div>
            <div><div className="mb-2 flex justify-between"><label className="label mb-0" htmlFor="layerScale">Zoom / scale</label><span className="text-xs text-zinc-400">{(activeLayer.scale ?? 1).toFixed(2)}×</span></div><input id="layerScale" className="editor-range" type="range" min="0.25" max="3" step="0.05" value={activeLayer.scale ?? 1} onChange={(e) => patchLayer({ scale: Number(e.target.value) })} /><p className="mt-1 text-[10px] text-zinc-500">Character ya text ko bada/chhota karne ke liye.</p></div>
            <div><label className="label" htmlFor="textOutline">Text outline</label><div className="mt-2 flex items-center gap-3"><input id="textOutline" type="color" value={activeLayer.outlineColor ?? "#111111"} onChange={(e) => patchLayer({ outlineColor: e.target.value })} className="h-9 w-11 rounded-lg border-0 bg-transparent" /><input aria-label="Outline thickness" type="range" min="0" max="12" value={activeLayer.outlineWidth ?? 0} onChange={(e) => patchLayer({ outlineWidth: Number(e.target.value) })} className="editor-range" /><span className="text-xs text-zinc-400">{activeLayer.outlineWidth ?? 0}px</span></div></div>
            <div><label className="label" htmlFor="textBackground">Text background</label><div className="mt-2 flex items-center gap-3"><select id="textBackground" className="editor-select flex-1" value={activeLayer.backgroundColor ?? "transparent"} onChange={(e) => patchLayer({ backgroundColor: e.target.value })}><option value="transparent">None</option><option value="#000000">Black</option><option value="#ffffff">White</option><option value="#7c3aed">Purple</option><option value="#db2777">Pink</option><option value="#facc15">Yellow</option><option value="#0f766e">Teal</option></select><span className="text-[10px] text-zinc-500">Caption box</span></div></div>
            <div><label className="label" htmlFor="layerColor">Text colour</label><div className="flex items-center gap-3"><input id="layerColor" type="color" value={activeLayer.color} onChange={(e) => patchLayer({ color: e.target.value })} className="h-9 w-11 rounded-lg border-0 bg-transparent" /><span className="text-xs text-zinc-400">{activeLayer.color}</span></div></div>
            <div><label className="label" htmlFor="layerAnimation">Animation</label><select id="layerAnimation" className="editor-select w-full" value={activeLayer.animation} onChange={(e) => patchLayer({ animation: e.target.value as AnimationName })}><option value="fade">Fade in</option><option value="slide">Slide up</option><option value="pop">Pop</option><option value="bounce">Bounce loop</option><option value="float">Float loop</option><option value="spin">Spin loop</option><option value="shake">Shake loop</option><option value="pulse">Pulse loop</option></select></div>
            <div><div className="mb-2 flex justify-between"><label className="label mb-0" htmlFor="layerX">Horizontal position</label><span className="text-xs text-zinc-400">{activeLayer.x}%</span></div><input id="layerX" className="editor-range" type="range" min="5" max="95" value={activeLayer.x} onChange={(e) => patchLayer({ x: Number(e.target.value) })} /></div>
            <div><div className="mb-2 flex justify-between"><label className="label mb-0" htmlFor="layerY">Vertical position</label><span className="text-xs text-zinc-400">{activeLayer.y}%</span></div><input id="layerY" className="editor-range" type="range" min="5" max="95" value={activeLayer.y} onChange={(e) => patchLayer({ y: Number(e.target.value) })} /></div>
            <button onClick={() => { remember(); setScenes((items) => items.map((scene) => scene.id === activeSceneId ? { ...scene, layers: scene.layers.filter((layer) => layer.id !== activeLayerId) } : scene)); const nextLayer = activeScene.layers.find((layer) => layer.id !== activeLayerId); setActiveLayerId(nextLayer?.id ?? ""); }} disabled={activeScene.layers.length <= 1} className="w-full rounded-xl border border-rose-300/20 px-3 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-300/5 disabled:opacity-30">Delete selected text layer</button>
          </div>
        </aside>
      </div>

      {musicUrl && <audio ref={previewAudioRef} src={musicUrl} preload="auto" loop className="hidden" />}
      <section className="editor-timeline">
        <div className="timeline-head"><div><h2 className="text-sm font-bold">Timeline</h2><p className="mt-1 text-[10px] text-zinc-500">{totalDuration}s total · {scenes.length} scenes</p></div><div className="flex items-center gap-2"><button onClick={addScene} className="editor-secondary">＋ Scene</button><button onClick={playPreview} className="editor-tool-btn">{isPlaying ? "Ⅱ" : "▶"}</button></div></div>
        <div className="timeline-ruler"><span>00:00</span><span>{Math.floor(totalDuration / 2)}s</span><span>{totalDuration}s</span></div>
        <div className="timeline-track-wrap">
          <div className="timeline-track">
            {scenes.map((scene, index) => <button draggable key={scene.id} onDragStart={() => { dragSceneId.current = scene.id; }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => reorderScene(e, scene.id)} onClick={() => { setActiveSceneId(scene.id); setActiveLayerId(scene.layers[0]?.id ?? ""); let before = 0; for (let i = 0; i < index; i++) before += scenes[i].duration; setPlayhead(before); }} style={{ flex: `${scene.duration} 1 0%`, background: scene.background }} className={`timeline-scene ${scene.id === activeSceneId ? "active" : ""}`}><span className="timeline-scene-number">{index + 1}</span><span className="timeline-scene-text">{scene.layers.map((layer) => layer.text).join(" · ")}</span><span className="timeline-scene-duration">{scene.duration}s</span></button>)}
            <div className="playhead" style={{ left: `${Math.min(100, playhead / Math.max(totalDuration, 1) * 100)}%` }}><span /></div>
          </div>
          <div className="audio-track"><span className="audio-track-label">♫ {musicName || "Music track — upload audio"}</span>{musicUrl && <span className="audio-wave">▂▅▃▇▅▂▆▃▅▇▂▅▃▆▅▂▇▃▅▂▆▃▅▇▂▅▃▆▅▂▇▃▅▂▆▃▅▇</span>}</div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-600"><span>{status}</span>{isExporting && <span>{progress}%</span>}{downloadUrl && <a href={downloadUrl} download={`reelmind-reel.${downloadExt}`} className="rounded-lg bg-emerald-400/10 px-3 py-2 text-xs font-bold text-emerald-200">↓ Video download ({downloadExt.toUpperCase()})</a>}</div>
        {isExporting && <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-gradient-to-r from-violet-500 to-pink-500 transition-all" style={{ width: `${progress}%` }} /></div>}
      </section>
      <nav className="mobile-bottom-nav">{[...Object.keys(iconByPanel), "Properties"].map((name) => <button key={name} aria-label={name === "Properties" ? "Edit selected item" : panelLabels[name]} onClick={() => openPanel(name)} className={panel === name ? "active" : ""}><span>{name === "Properties" ? "⚙" : iconByPanel[name]}</span><small>{name === "Properties" ? "Edit" : panelLabels[name]}</small></button>)}</nav>
      <AnimatePresence>{mobilePanelOpen && <motion.button aria-label="Close tools panel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobilePanelOpen(false)} className="mobile-scrim" />}</AnimatePresence>
    </main>
  );
}
