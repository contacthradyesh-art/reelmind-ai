import { NextResponse } from "next/server";
import { guardApiRequest, guardedBodyError, readGuardedJson } from "@/lib/server/guard";


export const runtime = "nodejs";
export const maxDuration = 90;

export async function POST(req: Request) {
  const blocked = await guardApiRequest(req, "character-image", { limit: 3 });
  if (blocked) return blocked;
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "AI artwork needs GEMINI_API_KEY in Vercel environment variables." }, { status: 503 });
  let body: { prompt?: string; name?: string };
  try { body = await readGuardedJson<typeof body>(req); } catch (error) { return guardedBodyError(error); }
  const prompt = String(body.prompt ?? "").trim().slice(0, 700);
  const name = String(body.name ?? "Original character").trim().slice(0, 40);
  if (prompt.length < 8) return NextResponse.json({ error: "Character description is too short." }, { status: 400 });
  const model = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
  const artPrompt = `Create ONE premium-quality original stylized 3D animated feature-film character, full body, head to toe, front three-quarter view, centered, complete silhouette with both hands and both feet visible. Character name: ${name}. Design brief: ${prompt}. Beautiful expressive face, detailed natural hair strands, realistic skin shading, expressive eyes, detailed fabric and seams, cinematic soft studio lighting, polished high-end family animation quality. Isolated character on a perfectly flat vivid chroma green background (#00FF00), no props, no text, no watermark, no cast shadow touching the background. Keep clothing colours away from bright green. Maintain anatomically coherent hands and feet. Portrait 3:4 composition.`;
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: artPrompt }] }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "3:4", imageSize: "1K" }, thinkingConfig: { thinkingLevel: "MINIMAL" } } }),
      signal: AbortSignal.timeout(80000),
    });
    if (!response.ok) return NextResponse.json({ error: "Image provider failed. Check Gemini image model access and billing." }, { status: 502 });
    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts ?? [];
    const image = parts.find((part: { inlineData?: { mimeType?: string; data?: string } }) => part.inlineData?.data);
    if (!image?.inlineData?.data) return NextResponse.json({ error: "Image provider returned no character artwork." }, { status: 502 });
    return NextResponse.json({ mimeType: image.inlineData.mimeType || "image/png", image: image.inlineData.data });
  } catch {
    return NextResponse.json({ error: "Artwork generation timed out or failed. Please retry." }, { status: 502 });
  }
}
