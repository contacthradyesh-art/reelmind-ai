import { pickPhotoBackground } from "./auto-background";
import { findHistoryTopic, HISTORY_TOPICS } from "./history-templates";
import { BGS, CAMERAS, FXS, MOODS, uid, type Character, type Scene } from "./types";

export type ScriptStyle = "emotional" | "funny" | "motivation" | "story" | "history";
export type SceneOptions = { topic?: string; style?: ScriptStyle; autoBackground?: boolean };
export type RawScene = { title?: string; speaker?: string; text?: string; mood?: string; bg?: string; fx?: string; camera?: string; photo?: string };

const pick = <T extends string>(list: readonly T[], v: string | undefined, fallback: T): T => (list as readonly string[]).includes(v ?? "") ? (v as T) : fallback;

export function toScenes(raw: RawScene[], characters: Character[], opts: SceneOptions = {}): Scene[] {
  const used = new Set<string>(); let prevSlug: string | undefined;
  return raw.slice(0, 12).filter((r) => r.text && r.text.trim()).map((r, i) => {
    const sp = characters.find((c) => c.name.toLowerCase() === (r.speaker ?? "").toLowerCase()) ?? characters[i % characters.length];
    const lis = characters.find((c) => c.id !== sp.id && characters.indexOf(c) === (characters.indexOf(sp) + 1) % characters.length);
    const text = r.text!.trim().slice(0, 220);
    const mood = pick(MOODS, r.mood, "calm");
    let backgroundPresetId: string | undefined = r.photo && r.photo.startsWith("photo:") ? r.photo : undefined;
    if (!backgroundPresetId && opts.autoBackground) {
      const choice = pickPhotoBackground({ title: r.title, text, mood, topic: opts.topic, style: opts.style, index: i, used, prevSlug });
      backgroundPresetId = choice.id; prevSlug = choice.slug;
    }
    return {
      id: uid("s"),
      title: (r.title ?? `Scene ${i + 1}`).slice(0, 24),
      speakerId: sp.id,
      listenerId: lis?.id ?? "",
      text,
      duration: Math.max(3, Math.min(9, Math.round(text.split(/\s+/).length * 0.42 + 1.2))),
      mood,
      backgroundPresetId,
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
  history: (t) => [
    { title: "Hook", text: `${t} ke baare me ye baat exam me zaroor poochi jaati hai. Dhyan se suno!`, mood: "surprised", bg: "classroom", fx: "sparkles", camera: "push" },
    { title: "Background", text: `Pehle samjho ki ${t} itihas me kyun important hai. Yahin se aage ki puri kahani jud jaati hai.`, mood: "calm", bg: "classroom", fx: "none", camera: "pan" },
    { title: "Mukhya Tathya", text: `${t} ke mukhya tathya sirf teen line me yaad rakho: kab, kahan aur kisne. Baaki sab isi se nikalta hai.`, mood: "calm", bg: "classroom", fx: "none", camera: "push" },
    { title: "Exam Tip", text: "Exam tip: tareekh aur jagah ka naam jodkar yaad karo. Aisa karne se option me confusion nahi hota.", mood: "happy", bg: "classroom", fx: "sparkles", camera: "pull" },
    { title: "Ending", text: "Aisi aur history shorts ke liye follow karo, aur comment me agla topic batao.", mood: "happy", bg: "studio", fx: "sparkles", camera: "static" },
  ],
  story: (t) => [
    { title: "Intro", text: `Ek baar ki baat hai, ek ladka ${t} ke sapne dekhta tha.`, mood: "calm", bg: "sunset", fx: "petals", camera: "pull" },
    { title: "Problem", text: "Sab ne kaha, ye tumse nahi hoga. Par usne haar nahi maani.", mood: "sad", bg: "city", fx: "rain", camera: "pan" },
    { title: "Mehnat", text: "Raat din mehnat ki, har naakami se kuch naya seekha.", mood: "angry", bg: "classroom", fx: "none", camera: "push" },
    { title: "Jeet", text: "Aur ek din wahi log taali bajane lage.", mood: "happy", bg: "studio", fx: "sparkles", camera: "push" },
  ],
};

export function buildLocalScript(topic: string, style: ScriptStyle, characters: Character[], autoBackground = false): Scene[] {
  const ready = style === "history" ? findHistoryTopic(topic) : undefined;
  const duo = Math.max(1, Math.min(2, characters.length));
  const raw = ready ? ready.scenes.map((s, i) => ({ ...s, speaker: characters[i % duo].name })) : TEMPLATES[style](topic || "zindagi").map((s, i) => ({ ...s, speaker: characters[i % characters.length].name }));
  return toScenes(raw, characters, { topic, style, autoBackground });
}

/** Loads one of the ready-made ancient-history explainers (parchment + chalkboard looks). */
export function buildHistoryScript(topicId: string, characters: Character[]): Scene[] | null {
  const t = HISTORY_TOPICS.find((x) => x.id === topicId);
  if (!t) return null;
  const duo = Math.max(1, Math.min(2, characters.length));
  return toScenes(t.scenes.map((s, i) => ({ ...s, speaker: characters[i % duo].name })), characters, { topic: t.title, style: "history", autoBackground: true });
}
