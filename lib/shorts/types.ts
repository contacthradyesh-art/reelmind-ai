export type Mood = "calm" | "happy" | "sad" | "angry" | "surprised";
export type Bg = "night" | "sunset" | "classroom" | "forest" | "studio" | "city";
export type Fx = "none" | "stars" | "petals" | "rain" | "sparkles" | "snow";
export type Camera = "push" | "pull" | "pan" | "static" | "orbit" | "crane";
export type HairStyle = "short" | "messy" | "long" | "bun" | "cap";

export type Look = {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  outfit: string;
  accent: string;
  glasses: boolean;
  outfitStyle?: "tee" | "jacket" | "traditional" | "uniform" | "dress" | "armor";
  accessory?: "none" | "headband" | "earrings" | "scarf" | "crown" | "mask";
};

export type CharacterKind = "student" | "teacher" | "doctor" | "police" | "farmer" | "grandfather" | "grandmother" | "business" | "artist" | "athlete" | "chef" | "astronaut" | "royal" | "hero" | "villain" | "robot" | "cat" | "dog" | "fairy" | "custom";
export type Character = { id: string; name: string; look: Look; renderMode?: "cartoon" | "realistic" | "3d"; model3d?: { height?: number; head?: number; build?: number; eye?: string; shoe?: string; pants?: string }; artwork?: string; artworkExpressions?: Partial<Record<Mood, string>>; artworkTransform?: { scale?: number; x?: number; y?: number; mouthX?: number; mouthY?: number; mouthScale?: number }; kind?: CharacterKind; voiceURI?: string; customVoiceName?: string; voiceRate?: number; voicePitch?: number; defaultPose?: "idle" | "explaining" | "shocked" | "thinking" | "hands-hips" | "expressive" | "walking" | "running" | "sitting" | "jumping" | "waving" | "dancing" };

export type ElementKind = "text" | "emoji" | "shape";
export type ShapeKind = "rect" | "pill" | "circle" | "heart" | "star";
export type ElementAnim = "none" | "pop" | "float" | "pulse" | "fade" | "wiggle";
/** A free-floating text, sticker or shape the user places anywhere on a scene (like Canva elements). */
export type SceneElement = {
  id: string; kind: ElementKind; text?: string; shape?: ShapeKind;
  x: number; y: number; size: number; rot: number; color: string;
  font?: string; bg?: string; stroke?: string; opacity?: number; anim?: ElementAnim; hidden?: boolean;
};

export type Scene = {
  id: string;
  title: string;
  speakerId: string;
  listenerId: string;
  text: string;
  duration: number;
  mood: Mood;
  bg: Bg;
  fx: Fx;
  camera: Camera;
  backgroundPresetId?: string;
  seat?: "none" | "chair" | "bench" | "sofa";
  elements?: SceneElement[];
  /** 3D character direction for this scene (used when a character is in Real 3D mode). */
  pose3d?: string; listenerPose3d?: string; angle3d?: number; shot3d?: "wide" | "medium" | "close";
  /** 3D world: set (room), time of day, props, how the speaker moves, and the transition into this scene. */
  set3d?: string; light3d?: "day" | "evening" | "night"; props3d?: Prop3D[]; move3d?: "stay" | "walk-in" | "walk-across" | "walk-out" | "approach";
  transition?: "none" | "fade" | "slide" | "zoom" | "wipe" | "flash";
};

export type LyricLine = { id: string; start: number; end: number; text: string };
export type Prop3D = { id: string; kind: string; x: number; z: number; rot: number; s: number };
export type Project = { aspect?: "9:16" | "16:9"; characters: Character[]; scenes: Scene[]; lyrics?: LyricLine[]; songStart?: number; songLen?: number };

export const MOODS: Mood[] = ["calm", "happy", "sad", "angry", "surprised"];
export const BGS: Bg[] = ["night", "sunset", "classroom", "forest", "studio", "city"];
export const FXS: Fx[] = ["none", "stars", "petals", "rain", "sparkles", "snow"];
export const CAMERAS: Camera[] = ["push", "pull", "pan", "static", "orbit", "crane"];
export const HAIR_STYLES: HairStyle[] = ["short", "messy", "long", "bun", "cap"];

export const starterCharacters: Character[] = [
  { id: "c1", name: "Shubham", look: { skin: "#f1c9a5", hair: "#1b1b1f", hairStyle: "messy", outfit: "#26262e", accent: "#8b5cf6", glasses: false } },
  { id: "c2", name: "Aman", look: { skin: "#e8b88f", hair: "#2a1d17", hairStyle: "short", outfit: "#f3e6cf", accent: "#f59e0b", glasses: false } },
  { id: "c3", name: "Kabir", look: { skin: "#d9a67a", hair: "#111111", hairStyle: "cap", outfit: "#5b7a3a", accent: "#22c55e", glasses: true } },
  { id: "c4", name: "Priya", look: { skin: "#f4cfae", hair: "#1a1014", hairStyle: "long", outfit: "#f472b6", accent: "#ec4899", glasses: false } },
];


export const characterPresets: Array<{ name: string; kind: CharacterKind; category: string; look: Look }> = [
  { name:"School Boy",kind:"student",category:"Students",look:{skin:"#f1c9a5",hair:"#211813",hairStyle:"messy",outfit:"#2563eb",accent:"#facc15",glasses:false}},
  { name:"School Girl",kind:"student",category:"Students",look:{skin:"#e8b88f",hair:"#211813",hairStyle:"long",outfit:"#ec4899",accent:"#f9a8d4",glasses:false}},
  { name:"College Student",kind:"student",category:"Students",look:{skin:"#d9a67a",hair:"#171717",hairStyle:"short",outfit:"#0f766e",accent:"#5eead4",glasses:true}},
  { name:"Teacher",kind:"teacher",category:"Professions",look:{skin:"#f1c9a5",hair:"#4b3024",hairStyle:"bun",outfit:"#7c3aed",accent:"#fbbf24",glasses:true}},
  { name:"Doctor",kind:"doctor",category:"Professions",look:{skin:"#e8b88f",hair:"#2b211d",hairStyle:"short",outfit:"#f8fafc",accent:"#38bdf8",glasses:false}},
  { name:"Police Officer",kind:"police",category:"Professions",look:{skin:"#c98c65",hair:"#171717",hairStyle:"cap",outfit:"#1e3a8a",accent:"#facc15",glasses:false}},
  { name:"Farmer",kind:"farmer",category:"Professions",look:{skin:"#a96845",hair:"#302018",hairStyle:"cap",outfit:"#15803d",accent:"#f59e0b",glasses:false}},
  { name:"Chef",kind:"chef",category:"Professions",look:{skin:"#f4cfae",hair:"#302018",hairStyle:"short",outfit:"#f8fafc",accent:"#ef4444",glasses:false}},
  { name:"Businessman",kind:"business",category:"Professions",look:{skin:"#d9a67a",hair:"#171717",hairStyle:"short",outfit:"#1f2937",accent:"#60a5fa",glasses:false}},
  { name:"Grandfather",kind:"grandfather",category:"Family",look:{skin:"#c98c65",hair:"#b7b7b7",hairStyle:"short",outfit:"#64748b",accent:"#fbbf24",glasses:true}},
  { name:"Grandmother",kind:"grandmother",category:"Family",look:{skin:"#e8b88f",hair:"#a1a1aa",hairStyle:"bun",outfit:"#9333ea",accent:"#f0abfc",glasses:true}},
  { name:"Artist",kind:"artist",category:"Creative",look:{skin:"#f1c9a5",hair:"#7c2d12",hairStyle:"messy",outfit:"#db2777",accent:"#facc15",glasses:false}},
  { name:"Athlete",kind:"athlete",category:"Creative",look:{skin:"#a96845",hair:"#171717",hairStyle:"short",outfit:"#ea580c",accent:"#fde047",glasses:false}},
  { name:"Astronaut",kind:"astronaut",category:"Fantasy",look:{skin:"#f1c9a5",hair:"#302018",hairStyle:"short",outfit:"#e5e7eb",accent:"#38bdf8",glasses:false}},
  { name:"Prince",kind:"royal",category:"Fantasy",look:{skin:"#e8b88f",hair:"#4b3024",hairStyle:"long",outfit:"#7e22ce",accent:"#facc15",glasses:false}},
  { name:"Superhero",kind:"hero",category:"Fantasy",look:{skin:"#c98c65",hair:"#171717",hairStyle:"short",outfit:"#dc2626",accent:"#facc15",glasses:false}},
  { name:"Villain",kind:"villain",category:"Fantasy",look:{skin:"#d9a67a",hair:"#17121f",hairStyle:"messy",outfit:"#312e81",accent:"#a78bfa",glasses:false}},
  { name:"Robot",kind:"robot",category:"Fantasy",look:{skin:"#aeb8c5",hair:"#64748b",hairStyle:"short",outfit:"#475569",accent:"#22d3ee",glasses:true}},
  { name:"Cute Cat",kind:"cat",category:"Animals",look:{skin:"#f2c7a5",hair:"#7c4a2d",hairStyle:"messy",outfit:"#f97316",accent:"#fdba74",glasses:false}},
  { name:"Cute Dog",kind:"dog",category:"Animals",look:{skin:"#c98c65",hair:"#5b3926",hairStyle:"messy",outfit:"#16a34a",accent:"#86efac",glasses:false}},
  { name:"Fairy",kind:"fairy",category:"Fantasy",look:{skin:"#f4cfae",hair:"#9333ea",hairStyle:"long",outfit:"#a855f7",accent:"#f9a8d4",glasses:false}}
];

let counter = 0;
export const uid = (p = "s") => `${p}${Date.now().toString(36)}${(counter++).toString(36)}`;

export const starterScenes: Scene[] = [
  { id: "s1", title: "Hook", speakerId: "c1", listenerId: "c2", text: "Bhai, kabhi lagta hai hum apne liye jee bhi rahe hain ya sirf zimmedariyan nibha rahe hain?", duration: 6, mood: "sad", bg: "night", fx: "stars", camera: "push" },
  { id: "s2", title: "Hope", speakerId: "c2", listenerId: "c1", text: "Arey bhai, ek din sab theek hoga. Apne bhi sapne poore honge!", duration: 5, mood: "happy", bg: "sunset", fx: "sparkles", camera: "pull" },
  { id: "s3", title: "Truth", speakerId: "c4", listenerId: "c3", text: "Lekin yaad rakhna, apno ke liye jeete-jeete khud ko khona mat.", duration: 6, mood: "calm", bg: "city", fx: "rain", camera: "pan" },
  { id: "s4", title: "Ending", speakerId: "c3", listenerId: "", text: "Khud ke liye jeena bhi zaroori hai.", duration: 4, mood: "surprised", bg: "studio", fx: "sparkles", camera: "push" },
];
