import type { LyricLine } from "./types";
import { mkLine, splitLongLines } from "./lyrics";

export type AsrModel = "tiny" | "base";
export type AsrLang = "hi" | "en" | "auto";
type Asr = (audio: Float32Array, opts: Record<string, unknown>) => Promise<unknown>;
let cached: { model: AsrModel; run: Asr } | null = null;

async function toMono16k(buffer: AudioBuffer, start: number, len: number): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.ceil(len * 16000), 16000);
  const src = ctx.createBufferSource(); src.buffer = buffer; src.connect(ctx.destination); src.start(0, start, len);
  return (await ctx.startRendering()).getChannelData(0);
}

/** Listens to a song clip with Whisper running inside the browser (no API key) and returns timed lyric lines. */
export async function transcribeClip(buffer: AudioBuffer, start: number, len: number, opts: { lang: AsrLang; model: AsrModel; onStatus: (s: string) => void }): Promise<LyricLine[]> {
  const { pipeline, env } = await import("@huggingface/transformers");
  env.allowLocalModels = false;
  try { (env.backends.onnx.wasm as { proxy?: boolean }).proxy = true; } catch { /* older runtime */ }
  if (!cached || cached.model !== opts.model) {
    opts.onStatus("Model download ho raha hai (sirf pehli baar)…");
    const pipe = await pipeline("automatic-speech-recognition", `Xenova/whisper-${opts.model}`, {
      dtype: "q8", device: "wasm",
      progress_callback: (p: { status?: string; progress?: number }) => { if (p.status === "progress" && typeof p.progress === "number") opts.onStatus(`Model download: ${Math.round(p.progress)}%`); },
    });
    cached = { model: opts.model, run: pipe as unknown as Asr };
  }
  opts.onStatus("Gaana sun raha hu, lyrics likh raha hu… (1-3 minute lag sakte hain)");
  const audio = await toMono16k(buffer, start, len);
  const language = opts.lang === "hi" ? "hindi" : opts.lang === "en" ? "english" : undefined;
  const raw = await cached.run(audio, { task: "transcribe", ...(language ? { language } : {}), chunk_length_s: 30, stride_length_s: 5, return_timestamps: true });
  const res = (Array.isArray(raw) ? raw[0] : raw) as { text?: string; chunks?: { text: string; timestamp: [number, number | null] }[] };
  let lines: LyricLine[] = (res.chunks ?? []).map((c) => mkLine(c.timestamp[0] ?? 0, c.timestamp[1] ?? Math.min(len, (c.timestamp[0] ?? 0) + 3), c.text.trim())).filter((l) => l.text.length > 1);
  if (!lines.length && res.text?.trim()) lines = [mkLine(0, len, res.text.trim())];
  lines = lines.filter((l, i) => i === 0 || l.text !== lines[i - 1].text); // whisper sometimes repeats a line over music
  return splitLongLines(lines, 7);
}
