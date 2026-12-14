"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { drawCharacter } from "../../../lib/shorts/engine";
import { characterPresets, starterCharacters, type Character, type Mood } from "../../../lib/shorts/types";

type TemplateKind = "Love" | "Comedy" | "Horror" | "Mystery" | "Emotional" | "Motivational";
type Actor = { id: string; name: string; emoji: string; color: string; x: number; y: number; scale: number; startX: number; endX: number; motion: "none" | "walk" | "run" | "slide" | "bounce"; character?: Character; };
type StoryScene = { id: string; title: string; dialogue: string; caption: string; background: string; backgroundImage?: string; actors: Actor[]; duration: number; transition: "cut" | "fade" | "zoom" | "slide"; };
type StoryProject = { title: string; kind: TemplateKind; scenes: StoryScene[]; };

const backgrounds = [
  { name: "Village", value: "linear-gradient(145deg,#426b54,#9ab77a 52%,#e5c58a)" },
  { name: "City night", value: "linear-gradient(160deg,#10152f,#373c72 55%,#f08b69)" },
  { name: "School", value: "linear-gradient(150deg,#8db6d8,#e6d8b7 55%,#a2b58c)" },
  { name: "Forest", value: "linear-gradient(145deg,#092f2b,#24735b 55%,#9cb77a)" },
  { name: "Bedroom", value: "linear-gradient(145deg,#54456f,#ad8299 55%,#e5c4a5)" },
  { name: "Sunset", value: "linear-gradient(160deg,#4b367c,#e87965 55%,#f8c47a)" },
  { name: "Horror", value: "linear-gradient(160deg,#08090d,#25252e 55%,#542c3c)" },
  { name: "Office", value: "linear-gradient(145deg,#38485b,#8c9ba6 55%,#d7c9ae)" },
  { name: "Romantic", value: "linear-gradient(145deg,#8c4e76,#eaa0a4 55%,#f7d5bd)" },
  { name: "College", value: "linear-gradient(145deg,#315b79,#a6c4c8 55%,#e8d6b4)" },
];
const actorPresets = [
  { name: "Hero", emoji: "🧑🏻", color: "#8b5cf6" },
  { name: "Heroine", emoji: "👩🏻", color: "#ec4899" },
  { name: "Friend", emoji: "🧑🏽", color: "#0ea5e9" },
  { name: "Villain", emoji: "🦹", color: "#64748b" },
  { name: "Grandpa", emoji: "👴🏻", color: "#a16207" },
  { name: "Pet", emoji: "🐶", color: "#16a34a" },
];
const templates: Array<{ name: string; kind: TemplateKind; description: string; scenes: Array<{ title: string; dialogue: string; background: string }> }> = [
  { name: "First Love", kind: "Love", description: "Meet-cute, confession and a cinematic ending", scenes: [{ title: "First Meet", dialogue: "Pehli baar dekha toh laga, waqt yahin ruk gaya.", background: backgrounds[8].value }, { title: "The Talk", dialogue: "Kya hum phir kabhi mil sakte hain?", background: backgrounds[5].value }, { title: "Confession", dialogue: "Shayad mujhe tumse pyaar ho gaya hai.", background: backgrounds[8].value }] },
  { name: "Funny Friends", kind: "Comedy", description: "Fast banter and a punchline", scenes: [{ title: "The Plan", dialogue: "Bhai, aaj kuch bada karte hain!", background: backgrounds[9].value }, { title: "The Problem", dialogue: "Par paise kaun dega?", background: backgrounds[7].value }, { title: "Punchline", dialogue: "Plan cancel. Chai peete hain.", background: backgrounds[0].value }] },
  { name: "Midnight Mystery", kind: "Mystery", description: "A strange sound, a clue and a reveal", scenes: [{ title: "The Sound", dialogue: "Raat ke 12 baje phir wahi awaaz aayi.", background: backgrounds[1].value }, { title: "The Clue", dialogue: "Darwaze ke neeche ye chitthi kisne rakhi?", background: backgrounds[6].value }, { title: "The Reveal", dialogue: "Ye raaz toh mere ghar ke andar hi tha.", background: backgrounds[6].value }] },
  { name: "Haunted House", kind: "Horror", description: "Atmospheric horror in three scenes", scenes: [{ title: "Arrival", dialogue: "Is ghar mein koi toh hai...", background: backgrounds[6].value }, { title: "Footsteps", dialogue: "Kaun hai? Saamne aao!", background: backgrounds[6].value }, { title: "The Shadow", dialogue: "Peeche mat mudna.", background: backgrounds[1].value }] },
  { name: "Heart Touching", kind: "Emotional", description: "A family moment with a warm finish", scenes: [{ title: "Memory", dialogue: "Maa ki ek muskaan sab dard bhula deti hai.", background: backgrounds[0].value }, { title: "Promise", dialogue: "Ek din aapka har sapna poora karunga.", background: backgrounds[4].value }, { title: "Home", dialogue: "Ghar wahi hai jahan apne hote hain.", background: backgrounds[5].value }] },
  { name: "Never Give Up", kind: "Motivational", description: "Setback, decision and comeback", scenes: [{ title: "Setback", dialogue: "Aaj haar gaya, iska matlab ye nahi ki main khatam ho gaya.", background: backgrounds[3].value }, { title: "Decision", dialogue: "Kal se nahi, abhi se shuru karunga.", background: backgrounds[2].value }, { title: "Comeback", dialogue: "Jeet unhi ki hoti hai jo rukte nahi.", background: backgrounds[5].value }] },
];
function SharedCharacterPreview({ character, mood = "happy" }: { character: Character; mood?: Mood }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    const started = performance.now();
    const paint = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawCharacter(ctx, character, canvas.width / 2, 154, 0.19, (now - started) / 1000, 0, mood, 1, false);
      frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [character, mood]);
  return <canvas ref={ref} width={180} height={180} className="h-full w-full" />;
}
const sharedEmoji = (kind?: string) => ({ student:"🎒",teacher:"📚",doctor:"🩺",police:"👮",farmer:"🌾",grandfather:"👴",grandmother:"👵",business:"💼",artist:"🎨",athlete:"🏅",chef:"👨‍🍳",astronaut:"🚀",royal:"👑",hero:"🦸",villain:"🦹",robot:"🤖",cat:"🐱",dog:"🐶",fairy:"🧚",custom:"✨" } as Record<string,string>)[kind ?? "custom"] ?? "🎭";
const makeId = () => `scene-${Math.random().toString(36).slice(2, 9)}`;
const makeActor = (preset = actorPresets[0], index = 0): Actor => ({ id: `actor-${Math.random().toString(36).slice(2, 8)}`, name: preset.name, emoji: preset.emoji, color: preset.color, x: 30 + index * 35, y: 70, scale: 1, startX: 15 + index * 10, endX: 75 - index * 8, motion: "none" });
const blankScene = (title = "New scene"): StoryScene => ({ id: makeId(), title, dialogue: "", caption: "", background: backgrounds[0].value, actors: [makeActor()], duration: 5, transition: "fade" });
const initialProject: StoryProject = { title: "My Story", kind: "Love", scenes: [blankScene("Opening")] };

export default function StoryAnimationEditorPage() {
  const [project, setProject] = useState<StoryProject>(initialProject);
  const [loaded, setLoaded] = useState(false);
  const [activeSceneId, setActiveSceneId] = useState("");
  const [selectedActorId, setSelectedActorId] = useState("");
  const [sharedCharacters, setSharedCharacters] = useState<Character[]>([...starterCharacters, ...characterPresets.map((p, i) => ({ id: `preset-${i}`, name: p.name, kind: p.kind, look: p.look }))]);
  const [activePanel, setActivePanel] = useState<"templates" | "background" | "characters" | "text" | "motion">("templates");
  const [notice, setNotice] = useState("Your story is ready to edit.");
  const [playing, setPlaying] = useState(false);
  const [playProgress, setPlayProgress] = useState(0);
  const canvasRef = useRef<HTMLDivElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const backgroundUploadRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{ actorId: string; pointerId: number } | null>(null);
  const activeScene = useMemo(() => project.scenes.find((scene) => scene.id === activeSceneId) ?? project.scenes[0], [project.scenes, activeSceneId]);
  const selectedActor = activeScene?.actors.find((actor) => actor.id === selectedActorId) ?? activeScene?.actors[0];

  useEffect(() => {
    try {
      const saved = localStorage.getItem("reelmind-story-editor-v1");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (typeof parsed === "object" && parsed !== null && "scenes" in parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
          const restored = parsed as StoryProject;
          setProject(restored);
          setActiveSceneId(restored.scenes[0].id);
          setLoaded(true);
          return;
        }
      }
    } catch { setNotice("Saved story could not be loaded. A fresh project is open."); }
    setActiveSceneId(initialProject.scenes[0].id);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (!activeSceneId && project.scenes[0]) setActiveSceneId(project.scenes[0].id);
    try { localStorage.setItem("reelmind-story-editor-v1", JSON.stringify(project)); setNotice("All changes saved on this device."); }
    catch { setNotice("Storage is full. Export a project backup."); }
  }, [project, activeSceneId, loaded]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setPlayProgress((value) => {
      if (value >= 100) { setPlaying(false); return 0; }
      return value + 2;
    }), 100);
    return () => window.clearInterval(timer);
  }, [playing]);

  const updateScene = (patch: Partial<StoryScene>) => {
    if (!activeScene) return;
    setProject((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === activeScene.id ? { ...scene, ...patch } : scene) }));
  };
  const updateActor = (actorId: string, patch: Partial<Actor>) => {
    if (!activeScene) return;
    updateScene({ actors: activeScene.actors.map((actor) => actor.id === actorId ? { ...actor, ...patch } : actor) });
  };
  const applyTemplate = (template: typeof templates[number]) => {
    const actors = [makeActor(actorPresets[0]), makeActor(actorPresets[1], 1)];
    const scenes = template.scenes.map((scene, index) => ({ ...blankScene(scene.title), dialogue: scene.dialogue, background: scene.background, actors: actors.map((actor, actorIndex) => ({ ...actor, id: `${actor.id}-${index}`, x: actorIndex === 0 ? 32 : 68 })) }));
    setProject((current) => ({ ...current, kind: template.kind, title: template.name, scenes }));
    setActiveSceneId(scenes[0].id);
    setSelectedActorId(scenes[0].actors[0]?.id ?? "");
    setNotice(`${template.name} template applied. Ab scenes edit karo.`);
  };
  const addScene = () => {
    const scene = blankScene(`Scene ${project.scenes.length + 1}`);
    setProject((current) => ({ ...current, scenes: [...current.scenes, scene] }));
    setActiveSceneId(scene.id);
  };
  const duplicateScene = () => {
    if (!activeScene) return;
    const copy = { ...activeScene, id: makeId(), title: `${activeScene.title} copy`, actors: activeScene.actors.map((actor) => ({ ...actor, id: makeId() })) };
    const index = project.scenes.findIndex((scene) => scene.id === activeScene.id);
    setProject((current) => ({ ...current, scenes: [...current.scenes.slice(0, index + 1), copy, ...current.scenes.slice(index + 1)] }));
    setActiveSceneId(copy.id);
  };
  const removeScene = () => {
    if (project.scenes.length <= 1 || !activeScene) return;
    const next = project.scenes.filter((scene) => scene.id !== activeScene.id);
    setProject((current) => ({ ...current, scenes: next }));
    setActiveSceneId(next[0].id);
  };
  const addActor = (preset: typeof actorPresets[number]) => {
    if (!activeScene) return;
    const actor = makeActor(preset, activeScene.actors.length);
    updateScene({ actors: [...activeScene.actors, actor] });
    setSelectedActorId(actor.id);
  };
  const addSharedCharacter = (character: Character) => {
    if (!activeScene) return;
    const actor: Actor = {
      id: `actor-${Math.random().toString(36).slice(2, 8)}`,
      name: character.name,
      emoji: sharedEmoji(character.kind),
      color: character.look.accent || character.look.outfit || "#8b5cf6",
      x: 30 + activeScene.actors.length * 12,
      y: 70,
      scale: 1,
      startX: 15,
      endX: 80,
      motion: "none",
      character,
    };
    updateScene({ actors: [...activeScene.actors, actor] });
    setSelectedActorId(actor.id);
    setNotice(`${character.name} added to scene.`);
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem("reelmind-shorts-v1");
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null && "characters" in parsed && Array.isArray(parsed.characters)) {
        const saved = parsed.characters.filter((item): item is Character =>
          typeof item === "object" && item !== null && "id" in item && "name" in item && "look" in item
        );
        setSharedCharacters((current) => {
          const byId = new Map(current.map((character) => [character.id, character]));
          saved.forEach((character) => byId.set(character.id, character));
          return [...byId.values()];
        });
      }
    } catch {
      setNotice("Saved Shorts Studio characters could not be loaded.");
    }
  }, []);
  const moveActor = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(4, Math.min(96, ((event.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(15, Math.min(90, ((event.clientY - rect.top) / rect.height) * 100));
    updateActor(dragRef.current.actorId, { x, y });
  };
  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "reelmind-story-project.json";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const restoreBackup = async (file?: File) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (typeof parsed !== "object" || parsed === null || !("scenes" in parsed) || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) throw new Error("Invalid");
      const restored = parsed as StoryProject;
      if (!restored.scenes.every((scene) => typeof scene.id === "string" && Array.isArray(scene.actors))) throw new Error("Invalid");
      setProject(restored);
      setActiveSceneId(restored.scenes[0].id);
      setNotice("Story backup restored.");
    } catch { setNotice("Backup file valid nahi hai."); }
    if (uploadRef.current) uploadRef.current.value = "";
  };

  return (
    <main className="min-h-screen bg-[#090910] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0c0c16]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3"><Link href="/shorts-studio" className="rounded-xl border border-white/10 px-3 py-2 text-sm">← Shorts Studio</Link><div><div className="text-xs font-bold tracking-[.25em] text-fuchsia-300">REELMIND AI</div><h1 className="text-lg font-black">Story & Animation Editor</h1></div></div>
          <div className="flex flex-wrap items-center gap-2"><span className="hidden text-xs text-emerald-300 sm:inline">● {notice}</span><button onClick={exportBackup} className="rounded-xl border border-white/15 px-3 py-2 text-sm">Export backup</button><button onClick={() => uploadRef.current?.click()} className="rounded-xl bg-fuchsia-600 px-3 py-2 text-sm font-bold">Restore backup</button><input ref={uploadRef} type="file" accept=".json,application/json" className="hidden" onChange={(event) => void restoreBackup(event.target.files?.[0])} /></div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1500px] gap-4 p-4 xl:grid-cols-[310px_minmax(380px,1fr)_300px]">
        <aside className="overflow-hidden rounded-2xl border border-white/10 bg-[#11111b]">
          <div className="grid grid-cols-3 border-b border-white/10 p-2 text-[11px]">
            {(["templates", "background", "characters", "text", "motion"] as const).map((panel) => <button key={panel} onClick={() => setActivePanel(panel)} className={`rounded-lg px-2 py-3 capitalize ${activePanel === panel ? "bg-fuchsia-500/20 text-fuchsia-200" : "text-zinc-400"}`}>{panel}</button>)}
          </div>
          <div className="max-h-[75vh] space-y-3 overflow-y-auto p-4">
            {activePanel === "templates" && <><div><h2 className="font-bold">Story templates</h2><p className="mt-1 text-xs text-zinc-400">Canva-style ready-made story layouts. Apply karke har scene edit kar sakte ho.</p></div>{templates.map((template) => <button key={template.name} onClick={() => applyTemplate(template)} className="w-full rounded-xl border border-white/10 bg-white/[.03] p-3 text-left hover:border-fuchsia-400/60"><div className="flex items-center justify-between"><b>{template.name}</b><span className="rounded-full bg-fuchsia-500/15 px-2 py-1 text-[10px] text-fuchsia-200">{template.kind}</span></div><p className="mt-1 text-xs text-zinc-400">{template.description}</p><div className="mt-3 flex gap-1">{template.scenes.map((scene) => <span key={scene.title} className="h-1.5 flex-1 rounded-full bg-gradient-to-r from-fuchsia-500 to-indigo-500" />)}</div></button>)}</>}
            {activePanel === "background" && <><h2 className="font-bold">Background library</h2><div className="grid grid-cols-2 gap-2">{backgrounds.map((background) => <button key={background.name} onClick={() => updateScene({ background: background.value, backgroundImage: undefined })} className="overflow-hidden rounded-xl border border-white/10 text-left"><span className="block h-16" style={{ background: background.value }} /><span className="block p-2 text-xs">{background.name}</span></button>)}</div><button onClick={() => backgroundUploadRef.current?.click()} className="w-full rounded-xl border border-dashed border-white/20 p-3 text-sm">＋ Upload your background image</button><input ref={backgroundUploadRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === "string") updateScene({ backgroundImage: reader.result }); }; reader.readAsDataURL(file); event.target.value = ""; }} /><p className="text-xs text-zinc-500">PNG, JPG aur WebP backgrounds supported. Uploaded image project ke local save mein include hogi.</p><label className="block text-xs text-zinc-400">Background overlay<input type="range" min="0" max="100" defaultValue="0" className="mt-2 w-full" /></label></>}
            {activePanel === "characters" && <><h2 className="font-bold">Shorts Studio Character Library</h2><p className="text-xs text-zinc-400">Purane Shorts Studio ke Shubham, Aman, Kabir, Priya, saved custom characters aur saare 21+ presets yahan milenge.</p><div className="grid grid-cols-2 gap-2">{sharedCharacters.map((character) => <button key={character.id} onClick={() => addSharedCharacter(character)} className="overflow-hidden rounded-xl border border-white/10 bg-white/[.03] text-left hover:border-fuchsia-400/50"><span className="block h-24 bg-gradient-to-br from-[#40305d] to-[#17283d]"><SharedCharacterPreview character={character} /></span><span className="block p-2 text-xs font-semibold">{character.name}</span><span className="block px-2 pb-2 text-[10px] text-fuchsia-300">＋ Add to scene</span></button>)}</div><div className="border-t border-white/10 pt-3"><h3 className="mb-2 text-xs font-bold text-zinc-300">Quick emoji characters</h3><div className="grid grid-cols-3 gap-2">{actorPresets.map((actor) => <button key={actor.name} onClick={() => addActor(actor)} className="rounded-xl border border-white/10 p-2 text-left"><span className="text-xl">{actor.emoji}</span><span className="mt-1 block text-[10px]">{actor.name}</span></button>)}</div></div><p className="text-xs text-zinc-500">Characters can be dragged, resized and animated after adding.</p></>}
            {activePanel === "text" && <><h2 className="font-bold">Text & dialogue</h2><label className="block text-xs text-zinc-400">Dialogue<textarea value={activeScene?.dialogue ?? ""} onChange={(event) => updateScene({ dialogue: event.target.value })} rows={5} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm text-white outline-none focus:border-fuchsia-400" placeholder="Character dialogue yahan likho..." /></label><label className="mt-4 block text-xs text-zinc-400">On-screen caption<input value={activeScene?.caption ?? ""} onChange={(event) => updateScene({ caption: event.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm text-white outline-none focus:border-fuchsia-400" placeholder="Caption / title" /></label><label className="mt-4 block text-xs text-zinc-400">Scene title<input value={activeScene?.title ?? ""} onChange={(event) => updateScene({ title: event.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm text-white outline-none focus:border-fuchsia-400" /></label></>}
            {activePanel === "motion" && <><h2 className="font-bold">Character animation</h2>{selectedActor ? <><p className="text-xs text-zinc-400">Selected: {selectedActor.name}</p><label className="block text-xs text-zinc-400">Motion<select value={selectedActor.motion} onChange={(event) => updateActor(selectedActor.id, { motion: event.target.value as Actor["motion"] })} className="mt-2 w-full rounded-xl bg-[#20202d] p-3 text-white"><option value="none">No animation</option><option value="walk">Walk</option><option value="run">Run</option><option value="slide">Slide</option><option value="bounce">Bounce</option></select></label><label className="mt-4 block text-xs text-zinc-400">Start position<input type="range" min="4" max="90" value={selectedActor.startX} onChange={(event) => updateActor(selectedActor.id, { startX: Number(event.target.value) })} className="mt-2 w-full" /><span>{selectedActor.startX}%</span></label><label className="mt-4 block text-xs text-zinc-400">End position<input type="range" min="4" max="90" value={selectedActor.endX} onChange={(event) => updateActor(selectedActor.id, { endX: Number(event.target.value) })} className="mt-2 w-full" /><span>{selectedActor.endX}%</span></label><label className="mt-4 block text-xs text-zinc-400">Character size<input type="range" min="0.6" max="1.8" step="0.1" value={selectedActor.scale} onChange={(event) => updateActor(selectedActor.id, { scale: Number(event.target.value) })} className="mt-2 w-full" /></label><button onClick={() => updateActor(selectedActor.id, { x: selectedActor.startX })} className="mt-3 w-full rounded-xl border border-white/10 p-2 text-xs">Move to start keyframe</button><button onClick={() => updateActor(selectedActor.id, { x: selectedActor.endX })} className="mt-2 w-full rounded-xl border border-white/10 p-2 text-xs">Move to end keyframe</button></> : <p className="text-sm text-zinc-400">Add a character first.</p>}</>}
          </div>
        </aside>

        <section className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><input aria-label="Project title" value={project.title} onChange={(event) => setProject((current) => ({ ...current, title: event.target.value }))} className="w-64 max-w-full bg-transparent text-xl font-black outline-none" /><p className="text-xs text-zinc-500">Vertical story canvas · 9:16</p></div><div className="flex gap-2"><button onClick={() => { setPlaying((value) => !value); setPlayProgress(0); }} className="rounded-xl bg-fuchsia-600 px-4 py-2 text-sm font-bold">{playing ? "Pause preview" : "▶ Preview animation"}</button><button onClick={duplicateScene} className="rounded-xl border border-white/15 px-3 py-2 text-sm">Duplicate</button></div></div>
          <div className="mx-auto w-full max-w-[390px]">
            <div ref={canvasRef} onPointerMove={moveActor} onPointerUp={() => { dragRef.current = null; }} onPointerCancel={() => { dragRef.current = null; }} className="relative aspect-[9/16] touch-none overflow-hidden rounded-[28px] border border-white/15 shadow-2xl" style={{ background: activeScene?.backgroundImage ? `center / cover no-repeat url(${activeScene.backgroundImage})` : activeScene?.background ?? backgrounds[0].value }}>
              <div className="absolute inset-0 bg-black/10" />
              <div className="absolute left-4 right-4 top-5 text-center text-[10px] font-bold uppercase tracking-[.3em] text-white/65">{activeScene?.title}</div>
              {activeScene?.actors.map((actor) => <div key={actor.id} onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); dragRef.current = { actorId: actor.id, pointerId: event.pointerId }; setSelectedActorId(actor.id); }} style={{ left: `${playing && actor.motion !== "none" ? actor.startX + (actor.endX - actor.startX) * (playProgress / 100) : actor.x}%`, top: `${actor.y}%`, transform: `translate(-50%,-50%) scale(${actor.scale})`, background: actor.color }} className={`absolute z-10 flex h-16 w-16 cursor-grab touch-none select-none flex-col items-center justify-center rounded-2xl border-2 ${selectedActorId === actor.id ? "border-white ring-4 ring-fuchsia-300/40" : "border-white/30"} shadow-xl active:cursor-grabbing ${playing && actor.motion === "bounce" ? "animate-bounce" : ""} `}>{actor.character ? <span className="block h-28 w-24 overflow-visible"><SharedCharacterPreview character={actor.character} /></span> : <span className="text-3xl">{actor.emoji}</span>}<span className="max-w-full truncate px-1 text-[9px] font-bold text-white">{actor.name}</span></div>)}
              {activeScene?.caption && <div className="absolute bottom-[22%] left-4 right-4 rounded-xl bg-black/55 px-3 py-2 text-center text-lg font-black text-white">{activeScene.caption}</div>}
              {activeScene?.dialogue && <div className="absolute bottom-5 left-4 right-4 rounded-2xl border border-white/30 bg-black/65 p-3 text-center text-sm font-semibold text-white shadow-lg">{activeScene.dialogue}</div>}
              {playing && <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20"><div className="h-full bg-fuchsia-400" style={{ width: `${playProgress}%` }} /></div>}
              {!activeScene?.actors.length && <div className="absolute inset-0 grid place-items-center text-sm text-white/70">Add a character from Character Library</div>}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#11111b] p-4"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Scene timeline</h2><div className="flex gap-2"><button onClick={addScene} className="rounded-lg bg-fuchsia-600 px-3 py-2 text-xs font-bold">+ Add scene</button><button onClick={removeScene} className="rounded-lg border border-white/15 px-3 py-2 text-xs">Delete</button></div></div><div className="flex gap-2 overflow-x-auto pb-2">{project.scenes.map((scene, index) => <button key={scene.id} onClick={() => { setActiveSceneId(scene.id); setSelectedActorId(scene.actors[0]?.id ?? ""); }} className={`min-w-32 rounded-xl border p-3 text-left ${activeScene?.id === scene.id ? "border-fuchsia-400 bg-fuchsia-500/10" : "border-white/10 bg-white/[.02]"}`}><span className="text-[10px] text-zinc-500">SCENE {index + 1}</span><b className="mt-1 block text-sm">{scene.title}</b><span className="mt-1 block text-[10px] text-zinc-400">{scene.duration}s · {scene.transition}</span></button>)}</div><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs text-zinc-400">Scene duration: {activeScene?.duration ?? 5}s<input type="range" min="1" max="20" value={activeScene?.duration ?? 5} onChange={(event) => updateScene({ duration: Number(event.target.value) })} className="mt-2 w-full" /></label><label className="text-xs text-zinc-400">Transition<select value={activeScene?.transition ?? "fade"} onChange={(event) => updateScene({ transition: event.target.value as StoryScene["transition"] })} className="mt-2 w-full rounded-lg bg-[#20202d] p-2 text-white"><option value="cut">Cut</option><option value="fade">Fade</option><option value="zoom">Zoom</option><option value="slide">Slide</option></select></label></div></div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#11111b] p-4"><h2 className="font-bold">Selected layer</h2>{selectedActor ? <><div className="mt-3 flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-xl text-2xl" style={{ background: selectedActor.color }}>{selectedActor.emoji}</span><div><b>{selectedActor.name}</b><p className="text-xs text-zinc-500">Character layer</p></div></div><label className="mt-4 block text-xs text-zinc-400">Layer name<input value={selectedActor.name} onChange={(event) => updateActor(selectedActor.id, { name: event.target.value })} className="mt-2 w-full rounded-lg bg-[#20202d] p-2 text-white" /></label><label className="mt-3 block text-xs text-zinc-400">Horizontal position: {Math.round(selectedActor.x)}%<input type="range" min="4" max="96" value={selectedActor.x} onChange={(event) => updateActor(selectedActor.id, { x: Number(event.target.value) })} className="mt-2 w-full" /></label><label className="mt-3 block text-xs text-zinc-400">Vertical position: {Math.round(selectedActor.y)}%<input type="range" min="15" max="90" value={selectedActor.y} onChange={(event) => updateActor(selectedActor.id, { y: Number(event.target.value) })} className="mt-2 w-full" /></label><button onClick={() => updateScene({ actors: activeScene.actors.filter((actor) => actor.id !== selectedActor.id) })} className="mt-4 w-full rounded-lg border border-red-400/30 p-2 text-xs text-red-300">Delete character layer</button></> : <p className="mt-2 text-sm text-zinc-400">Select a character on the canvas or add one.</p>}</div>
          <div className="rounded-2xl border border-white/10 bg-[#11111b] p-4"><h2 className="font-bold">Layers</h2><div className="mt-3 space-y-2">{activeScene?.actors.map((actor) => <button key={actor.id} onClick={() => setSelectedActorId(actor.id)} className={`flex w-full items-center gap-2 rounded-lg p-2 text-left text-sm ${selectedActor?.id === actor.id ? "bg-fuchsia-500/15 text-fuchsia-100" : "bg-white/[.03] text-zinc-300"}`}><span>{actor.emoji}</span><span className="flex-1">{actor.name}</span><span className="text-[10px] text-zinc-500">CHARACTER</span></button>)}<div className="rounded-lg bg-white/[.03] p-2 text-xs text-zinc-400">▧ Background · {activeScene?.backgroundImage ? "Uploaded image" : "Preset"}</div><div className="rounded-lg bg-white/[.03] p-2 text-xs text-zinc-400">T Text / Dialogue</div></div></div>
          <div className="rounded-2xl border border-white/10 bg-[#11111b] p-4"><h2 className="font-bold">Story workflow</h2><ol className="mt-3 space-y-2 text-xs text-zinc-400"><li>01 · Choose a story template</li><li>02 · Customize each scene background</li><li>03 · Add and position characters</li><li>04 · Set movement and keyframes</li><li>05 · Add dialogue and captions</li><li>06 · Arrange scenes and transitions</li></ol><p className="mt-3 text-[11px] text-amber-200/80">Editor changes are saved locally. Video rendering/export integration will be connected in the next pass.</p></div>
        </aside>
      </div>
    </main>
  );
}
