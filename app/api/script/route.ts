import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Body = { topic?: string; style?: string; names?: string[]; count?: number };

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "no_key" }, { status: 503 });
  let body: Body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad_json" }, { status: 400 }); }
  const topic = String(body.topic ?? "").slice(0, 200).trim();
  if (!topic) return NextResponse.json({ error: "topic_required" }, { status: 400 });
  const names = (Array.isArray(body.names) ? body.names : []).map((n) => String(n).slice(0, 20)).slice(0, 6);
  const count = Math.min(40, Math.max(3, Number(body.count) || 5));
  const long = count > 8;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const prompt = `Write a ${long ? "YouTube explainer video script (3-5 minutes, clear intro, numbered sections and a strong ending with a call to action)" : "viral 2D animated YouTube Short / Instagram Reel script"} in natural, fluent spoken Hindi.
Topic: ${topic}
Style: ${String(body.style ?? "emotional").slice(0, 20)}${String(body.style) === "history" ? " (educational ancient Indian history explainer for competitive exam prep: only well-established facts, teacher and student dialogue, include one exam tip)" : ""}
Characters (use only these names as speaker): ${names.join(", ") || "Narrator"}
Exactly ${count} scenes. Scene 1 must be a strong hook in under 10 words. Each line max ${long ? 30 : 22} words, spoken-style, no emojis. ${long ? "Teach step by step, keep facts accurate and vary the speakers." : ""}
Write every "text" in Devanagari Hindi (so the Hindi voice-over sounds clear); spell numbers as Hindi words. Keep "title" short in Roman letters and "speaker" exactly as given.
Return ONLY JSON: {"scenes":[{"title":string,"speaker":string,"text":string,"mood":"calm|happy|sad|angry|surprised","bg":"night|sunset|classroom|forest|studio|city","fx":"none|stars|petals|rain|sparkles|snow","camera":"push|pull|pan|static"}]}`;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.9, maxOutputTokens: 16000 } }),
    });
    if (!res.ok) return NextResponse.json({ error: "upstream", status: res.status }, { status: 502 });
    const data = await res.json();
    const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = JSON.parse(text.replace(/^```json|```$/g, "").trim());
    if (!Array.isArray(parsed?.scenes)) return NextResponse.json({ error: "bad_shape" }, { status: 502 });
    return NextResponse.json({ scenes: parsed.scenes });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
