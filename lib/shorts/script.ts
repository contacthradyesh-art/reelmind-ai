import { BGS, CAMERAS, FXS, MOODS, uid, type Character, type Scene } from "./types";

export type ScriptStyle = "emotional" | "funny" | "motivation" | "story";
export type RawScene = { title?: string; speaker?: string; text?: string; mood?: string; bg?: string; fx?: string; camera?: string };

const pick = <T extends string>(list: readonly T[], v: string | undefined, fallback: T): T => (list as readonly string[]).includes(v ?? "") ? (v as T) : fallback;

export function toScenes(raw: RawScene[], characters: Character[]): Scene[] {
  return raw.slice(0, 12).filter((r) => r.text && r.text.trim()).map((r, i) => {
    const sp = characters.find((c) => c.name.toLowerCase() === (r.speaker ?? "").toLowerCase()) ?? characters[i % characters.length];
    const lis = characters.find((c) => c.id !== sp.id && characters.indexOf(c) === (characters.indexOf(sp) + 1) % characters.length);
    const text = r.text!.trim().slice(0, 220);
    return {
      id: uid("s"),
      title: (r.title ?? `Scene ${i + 1}`).slice(0, 24),
      speakerId: sp.id,
      listenerId: lis?.id ?? "",
      text,
      duration: Math.max(3, Math.min(9, Math.round(text.split(/\s+/).length * 0.42 + 1.2))),
      mood: pick(MOODS, r.mood, "calm"),
      bg: pick(BGS, r.bg, "night"),
      fx: pick(FXS, r.fx, "none"),
      camera: pick(CAMERAS, r.camera, "push"),
    };
  });
}

const TEMPLATES: Record<ScriptStyle, (t: string) => RawScene[]> = {
  emotional: (t) => [
    { title: "Hook", text: `Kya aapne kabhi ${t} ke baare mein sach mein socha hai?`, mood: "sad", bg: "night", fx: "stars", camera: "push" },
    { title: "Dard", text: `Sab kehte hain ${t} aasaan hai, par jisne jhela hai wahi jaanta hai.`, mood: "sad", bg: "city", fx: "rain", camera: "pan" },
    { title: "Umeed", text: "Lekin har raat ke baad ek subah zaroor aati hai.", mood: "happy", bg: "sunset", fx: "sparkles", camera: "pull" },
    { title: "Seekh", text: "Girna galat nahi, ruk jaana galat hai. Chalte raho.", mood: "calm", bg: "forest", fx: "petals", camera: "push" },
    { title: "Ending", text: "Agar dil ko choo gaya, toh share karo aur follow karo.", mood: "happy", bg: "studio", fx: "sparkles", camera: "static" },
  ],
  funny: (t) => [
    { title: "Setup", text: `Bhai, aaj maine ${t} karne ki koshish ki. Bahut bada galti thi.`, mood: "surprised", bg: "classroom", fx: "none", camera: "push" },
    { title: "Twist", text: "Plan 5 minute ka tha, aur ho gaya 5 ghante ka!", mood: "angry", bg: "city", fx: "none", camera: "pan" },
    { title: "Reaction", text: "Tu pagal hai kya? Pehle hi bol deta, main bacha leta!", mood: "surprised", bg: "studio", fx: "sparkles", camera: "push" },
    { title: "Punchline", text: "Ab se jo bhi karunga, pehle Google karunga. Promise!", mood: "happy", bg: "sunset", fx: "sparkles", camera: "pull" },
  ],
  motivation: (t) => [
    { title: "Hook", text: `${t} mushkil lag raha hai? Bas ye 30 second suno.`, mood: "surprised", bg: "studio", fx: "sparkles", camera: "push" },
    { title: "Point 1", text: "Roz sirf ek percent behtar bano. Chhota kadam bhi kadam hai.", mood: "calm", bg: "sunset", fx: "none", camera: "pull" },
    { title: "Point 2", text: "Doosron se nahi, kal ke apne aap se muqabla karo.", mood: "happy", bg: "forest", fx: "petals", camera: "pan" },
    { title: "Point 3", text: "Discipline motivation se bada hota hai. Roz karo, chahe mann ho ya na ho.", mood: "angry", bg: "city", fx: "none", camera: "push" },
    { title: "Ending", text: "Shuru aaj hi karo. Follow karo roz ek naye idea ke liye!", mood: "happy", bg: "night", fx: "stars", camera: "static" },
  ],
  story: (t) => [
    { title: "Intro", text: `Ek baar ki baat hai, ek ladka ${t} ke sapne dekhta tha.`, mood: "calm", bg: "sunset", fx: "petals", camera: "pull" },
    { title: "Problem", text: "Sab ne kaha, ye tumse nahi hoga. Par usne haar nahi maani.", mood: "sad", bg: "city", fx: "rain", camera: "pan" },
    { title: "Mehnat", text: "Raat din mehnat ki, har naakami se kuch naya seekha.", mood: "angry", bg: "classroom", fx: "none", camera: "push" },
    { title: "Jeet", text: "Aur ek din wahi log taali bajane lage.", mood: "happy", bg: "studio", fx: "sparkles", camera: "push" },
  ],
};

export function buildLocalScript(topic: string, style: ScriptStyle, characters: Character[]): Scene[] {
  return toScenes(TEMPLATES[style](topic || "zindagi").map((s, i) => ({ ...s, speaker: characters[i % characters.length].name })), characters);
}
