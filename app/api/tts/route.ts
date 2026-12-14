import { NextResponse } from "next/server";
import { guardApiRequest, guardedBodyError, readGuardedJson } from "@/lib/server/guard";


export const runtime = "nodejs";
const VOICES = ["Kore", "Puck", "Charon", "Fenrir", "Aoede", "Leda", "Orus", "Zephyr"];

function wav(pcm: Buffer, rate: number) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export async function POST(req: Request) {
  const blocked = await guardApiRequest(req, "tts", { limit: 20 });
  if (blocked) return blocked;
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "GEMINI_API_KEY Vercel mein set nahi hai. Settings, Environment Variables mein add karke Redeploy karo." }, { status: 503 });
  let body: { text?: string; voice?: string; mood?: string };
  try { body = await readGuardedJson<typeof body>(req); } catch (error) { return guardedBodyError(error); }
  const text = String(body.text ?? "").trim().slice(0, 500);
  if (!text) return NextResponse.json({ error: "Dialogue khali hai." }, { status: 400 });
  const voice = VOICES.includes(String(body.voice)) ? String(body.voice) : "Kore";
  const mood = String(body.mood ?? "calm").slice(0, 12);
  const model = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Say this naturally in Hindi/Hinglish with a ${mood} tone, clear and expressive: ${text}` }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
      }),
    });
    if (!res.ok) return NextResponse.json({ error: res.status === 429 ? "Gemini quota khatam ho gayi. Thodi der baad try karo." : `Gemini voice error (${res.status}). Model ya key check karo.` }, { status: 502 });
    const data = await res.json();
    const part = (data?.candidates?.[0]?.content?.parts ?? []).find((x: { inlineData?: { data?: string; mimeType?: string } }) => x.inlineData?.data);
    if (!part?.inlineData?.data) return NextResponse.json({ error: "Gemini ne audio nahi di." }, { status: 502 });
    const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType ?? "")?.[1]) || 24000;
    return NextResponse.json({ audio: wav(Buffer.from(part.inlineData.data, "base64"), rate).toString("base64"), mimeType: "audio/wav" });
  } catch {
    return NextResponse.json({ error: "Voice generate nahi ho payi." }, { status: 502 });
  }
}
