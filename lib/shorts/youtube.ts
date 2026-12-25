import type { Project } from "./types";

export type YtMeta = { title: string; description: string; tags: string[] };

const stamp = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** YouTube chapters: first at 0:00, each at least 10s long, at least 3 in total. */
export function chapters(p: Project): string {
  const total = p.scenes.reduce((a, s) => a + s.duration, 0);
  const marks: { at: number; title: string }[] = [];
  let acc = 0;
  for (const s of p.scenes) {
    if (!marks.length || (acc - marks[marks.length - 1].at >= 10 && total - acc >= 10)) marks.push({ at: acc, title: s.title });
    acc += s.duration;
  }
  return marks.length >= 3 ? marks.map((m) => `${stamp(m.at)} ${m.title}`).join("\n") : "";
}

/** Offline fallback when no Gemini key is available. */
export function localMeta(p: Project, topic: string): YtMeta {
  const t = (topic.trim() || p.scenes[0]?.text || "ReelMind video").slice(0, 80);
  const short = (p.aspect ?? "9:16") === "9:16";
  const words = [...new Set(t.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length > 2))];
  return {
    title: `${t}${short ? " #Shorts" : ""}`.slice(0, 100),
    description: `${t}\n\n${p.scenes.slice(0, 2).map((s) => s.text).join(" ")}\n\nVideo pasand aaye to like aur subscribe karein.`,
    tags: [...words, "hindi", short ? "shorts" : "explainer"].slice(0, 15),
  };
}
