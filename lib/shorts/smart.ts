import type { Mood, Scene } from "./types";

type Rule = { re: RegExp; mood: Mood; pose: string; shot: NonNullable<Scene["shot3d"]> };
// Order matters: the first rule that matches the dialogue wins.
const RULES: Rule[] = [
  { re: /namaste|hello|\bhi\b|welcome|swagat|alvida|\bbye\b|नमस्ते|स्वागत|अलविदा/i, mood: "happy", pose: "waving", shot: "medium" },
  { re: /jeet|badhai|mubarak|hurray|\byay\b|party|जीत|बधाई|मुबारक/i, mood: "happy", pose: "jumping", shot: "wide" },
  { re: /gussa|chup|bas karo|himmat kaise|गुस्सा|चुप/i, mood: "angry", pose: "hands-hips", shot: "close" },
  { re: /dukh|udaas|akela|rona|afsos|yaad aat|दुख|उदास|अकेला|अफ़?सोस/i, mood: "sad", pose: "idle", shot: "close" },
  { re: /kya\s*[?!]+|sach me|arre wah|kamaal|हैरान|सच में|कमाल|!\?|\?!/i, mood: "surprised", pose: "shocked", shot: "close" },
  { re: /\?|soch |socho|kyun|kaise|सोचो|क्यों|कैसे/i, mood: "calm", pose: "thinking", shot: "medium" },
  { re: /yaani|matlab|dekho|samjho|pehla|dusra|isliye|यानी|मतलब|देखो|समझो|पहला|इसलिए/i, mood: "calm", pose: "explaining", shot: "medium" },
  { re: /khush|mazaa|achha|sapne|pyaar|खुश|अच्छा|सपने|प्यार/i, mood: "happy", pose: "expressive", shot: "medium" },
];

/** Picks expression, body pose and shot for every scene from what is being said. Runs on the device, no API. */
export function smartAct(scenes: Scene[]): Scene[] {
  return scenes.map((s, i) => {
    const r = RULES.find((x) => x.re.test(s.text));
    const fallback = i % 2 ? "expressive" : "explaining";
    return { ...s, mood: r?.mood ?? s.mood, pose3d: r?.pose ?? fallback, listenerPose3d: r?.mood === "sad" ? "thinking" : "idle", shot3d: i === 0 ? "medium" : r?.shot ?? "medium", camera: r?.shot === "close" ? "push" : s.camera };
  });
}
