export type Mood = "calm" | "happy" | "sad" | "angry" | "surprised";
export type Bg = "night" | "sunset" | "classroom" | "forest" | "studio" | "city";
export type Fx = "none" | "stars" | "petals" | "rain" | "sparkles" | "snow";
export type Camera = "push" | "pull" | "pan" | "static";
export type HairStyle = "short" | "messy" | "long" | "bun" | "cap";

export type Look = {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  outfit: string;
  accent: string;
  glasses: boolean;
};

export type Character = { id: string; name: string; look: Look };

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
};

export type Project = { characters: Character[]; scenes: Scene[] };

export const MOODS: Mood[] = ["calm", "happy", "sad", "angry", "surprised"];
export const BGS: Bg[] = ["night", "sunset", "classroom", "forest", "studio", "city"];
export const FXS: Fx[] = ["none", "stars", "petals", "rain", "sparkles", "snow"];
export const CAMERAS: Camera[] = ["push", "pull", "pan", "static"];
export const HAIR_STYLES: HairStyle[] = ["short", "messy", "long", "bun", "cap"];

export const starterCharacters: Character[] = [
  { id: "c1", name: "Shubham", look: { skin: "#f1c9a5", hair: "#1b1b1f", hairStyle: "messy", outfit: "#26262e", accent: "#8b5cf6", glasses: false } },
  { id: "c2", name: "Aman", look: { skin: "#e8b88f", hair: "#2a1d17", hairStyle: "short", outfit: "#f3e6cf", accent: "#f59e0b", glasses: false } },
  { id: "c3", name: "Kabir", look: { skin: "#d9a67a", hair: "#111111", hairStyle: "cap", outfit: "#5b7a3a", accent: "#22c55e", glasses: true } },
  { id: "c4", name: "Priya", look: { skin: "#f4cfae", hair: "#1a1014", hairStyle: "long", outfit: "#f472b6", accent: "#ec4899", glasses: false } },
];

let counter = 0;
export const uid = (p = "s") => `${p}${Date.now().toString(36)}${(counter++).toString(36)}`;

export const starterScenes: Scene[] = [
  { id: "s1", title: "Hook", speakerId: "c1", listenerId: "c2", text: "Bhai, kabhi lagta hai hum apne liye jee bhi rahe hain ya sirf zimmedariyan nibha rahe hain?", duration: 6, mood: "sad", bg: "night", fx: "stars", camera: "push" },
  { id: "s2", title: "Hope", speakerId: "c2", listenerId: "c1", text: "Arey bhai, ek din sab theek hoga. Apne bhi sapne poore honge!", duration: 5, mood: "happy", bg: "sunset", fx: "sparkles", camera: "pull" },
  { id: "s3", title: "Truth", speakerId: "c4", listenerId: "c3", text: "Lekin yaad rakhna, apno ke liye jeete-jeete khud ko khona mat.", duration: 6, mood: "calm", bg: "city", fx: "rain", camera: "pan" },
  { id: "s4", title: "Ending", speakerId: "c3", listenerId: "", text: "Khud ke liye jeena bhi zaroori hai.", duration: 4, mood: "surprised", bg: "studio", fx: "sparkles", camera: "push" },
];
