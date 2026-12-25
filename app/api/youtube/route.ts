import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "no_key" }, { status: 503 });
  let body: { topic?: string; script?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad_json" }, { status: 400 }); }
  const script = String(body.script ?? "").slice(0, 6000).trim();
  if (!script) return NextResponse.json({ error: "script_required" }, { status: 400 });
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const prompt = `Write YouTube metadata in natural Hinglish for this video. Be accurate to the script, no false clickbait.
Topic: ${String(body.topic ?? "").slice(0, 200)}
Script:
${script}
Return ONLY JSON: {"title": string (max 90 chars), "description": string (3-5 lines plus 3 hashtags, no timestamps), "tags": string[] (10-15)}`;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } }),
    });
    if (!res.ok) return NextResponse.json({ error: "upstream" }, { status: 502 });
    const data = await res.json();
    const m = JSON.parse(String(data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "").replace(/^```json|```$/g, "").trim());
    if (typeof m?.title !== "string" || typeof m?.description !== "string" || !Array.isArray(m?.tags)) return NextResponse.json({ error: "bad_shape" }, { status: 502 });
    return NextResponse.json({ title: m.title.slice(0, 100), description: m.description.slice(0, 4000), tags: m.tags.map(String).slice(0, 15) });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
