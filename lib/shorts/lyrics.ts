import type { LyricLine, Scene } from "./types";

const rid = () => Math.random().toString(36).slice(2, 9);
export const mkLine = (start: number, end: number, text: string): LyricLine => ({ id: rid(), start: Math.max(0, start), end: Math.max(start + 0.3, end), text });

/** The lyric line showing at project time t (lines are in project time, 0 = start of the chosen song clip). */
export function lyricAt(lines: LyricLine[] | undefined, t: number): LyricLine | undefined {
  if (!lines?.length) return undefined;
  return lines.find((l) => t >= l.start && t < l.end);
}

/** Scales scene durations so the whole video is `target` seconds long (e.g. the song clip length). */
export function fitDurations(scenes: Scene[], target: number): Scene[] {
  const total = scenes.reduce((a, s) => a + s.duration, 0) || 1; const k = target / total;
  return scenes.map((s) => ({ ...s, duration: Math.max(1, Math.round(s.duration * k * 10) / 10) }));
}

/** Splits long lines into shorter ones (about `maxWords` each) so they fit nicely on screen, keeping timing proportional. */
export function splitLongLines(lines: LyricLine[], maxWords = 7): LyricLine[] {
  const out: LyricLine[] = [];
  for (const l of lines) {
    const words = l.text.split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) { out.push(l); continue; }
    const parts = Math.ceil(words.length / maxWords), per = Math.ceil(words.length / parts);
    const chunks: string[][] = []; for (let i = 0; i < words.length; i += per) chunks.push(words.slice(i, i + per));
    const total = chunks.reduce((a, c) => a + c.join(" ").length, 0); let t = l.start;
    for (const c of chunks) { const d = ((l.end - l.start) * c.join(" ").length) / total; out.push({ id: rid(), start: t, end: t + d, text: c.join(" ") }); t += d; }
  }
  return out;
}

/** Reads an .lrc style text ([mm:ss.xx] line). Returns null when the text has no timestamps. */
export function parseLrc(text: string, clipLen: number): LyricLine[] | null {
  const rows: { t: number; text: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.match(/^\s*\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\]\s*(.*)$/);
    if (m && m[3].trim()) rows.push({ t: Number(m[1]) * 60 + Number(m[2]), text: m[3].trim() });
  }
  if (rows.length < 2) return null;
  rows.sort((a, b) => a.t - b.t); const t0 = rows[0].t;
  return rows.map((r, i) => mkLine(r.t - t0, Math.min((rows[i + 1]?.t ?? r.t + 4) - t0 - 0.05, clipLen), r.text));
}

/** Finds likely phrase boundaries (loudness dips / breaths) in the clip. Times are relative to the clip start. */
export function detectBoundaries(buf: AudioBuffer, start: number, len: number): number[] {
  const sr = buf.sampleRate, ch = buf.getChannelData(0), hop = Math.floor(sr * 0.05);
  const from = Math.floor(start * sr), to = Math.min(buf.length, Math.floor((start + len) * sr));
  const env: number[] = [];
  for (let i = from; i + hop <= to; i += hop) { let sum = 0, n = 0; for (let j = 0; j < hop; j += 4) { const v = ch[i + j]; sum += v * v; n++; } env.push(Math.sqrt(sum / n)); }
  const avg = (a: number[], w: number) => a.map((_, i) => { let s = 0, c = 0; for (let k = Math.max(0, i - w); k <= Math.min(a.length - 1, i + w); k++) { s += a[k]; c++; } return s / c; });
  const short = avg(env, 2), long = avg(env, 20);
  const bounds: number[] = []; let run = 0;
  for (let i = 0; i < short.length; i++) {
    const dip = short[i] < 0.62 * long[i];
    if (dip) run++; else { if (run >= 3) bounds.push(((i - run / 2) * hop) / sr); run = 0; }
  }
  return bounds;
}

/** Lays pasted lyrics (one line each) over the clip. Uses loudness dips to snap line changes to real phrase breaks. */
export function syncLines(rows: string[], clipLen: number, bounds: number[] = []): LyricLine[] {
  const texts = rows.map((r) => r.trim()).filter(Boolean);
  if (!texts.length) return [];
  const weights = texts.map((t) => Math.max(4, t.length)); const total = weights.reduce((a, b) => a + b, 0);
  const cuts: number[] = [0]; let cum = 0;
  for (let i = 0; i < texts.length - 1; i++) {
    cum += weights[i]; const ideal = (clipLen * cum) / total, tol = Math.max(1.6, clipLen * 0.12);
    let best = ideal, bd = tol;
    for (const b of bounds) { const d = Math.abs(b - ideal); if (d < bd && b > cuts[cuts.length - 1] + 0.8) { bd = d; best = b; } }
    cuts.push(Math.max(best, cuts[cuts.length - 1] + 0.6));
  }
  cuts.push(clipLen);
  return texts.map((t, i) => mkLine(cuts[i], Math.max(cuts[i] + 0.4, cuts[i + 1] - 0.05), t));
}
