import { NextResponse } from "next/server";

export const runtime = "nodejs";

const kinds = ["student","teacher","doctor","police","farmer","grandfather","grandmother","business","artist","athlete","chef","astronaut","royal","hero","villain","robot","cat","dog","fairy","custom"] as const;
const hairs = ["short","messy","long","bun","cap"] as const;
const outfits = ["tee","jacket","traditional","uniform","dress","armor"] as const;
const accessories = ["none","headband","earrings","scarf","crown","mask"] as const;
const poses = ["idle","explaining","shocked","thinking","hands-hips","expressive","walking","running","sitting","jumping","waving","dancing"] as const;
const hex = (v: unknown, fallback: string) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "AI character design needs GEMINI_API_KEY in Vercel environment variables." }, { status: 503 });
  let body: { prompt?: string; name?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const prompt = String(body.prompt ?? "").trim().slice(0, 700);
  if (prompt.length < 8) return NextResponse.json({ error: "Describe the character in at least 8 characters." }, { status: 400 });
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const instruction = `Design one original, production-friendly character for a 2D animation rig from this brief: "${prompt}". Return only JSON with keys name, kind, skin, hair, hairStyle, outfit, accent, glasses, outfitStyle, accessory, defaultPose. kind must be one of ${kinds.join(", ")}; hairStyle one of ${hairs.join(", ")}; outfitStyle one of ${outfits.join(", ")}; accessory one of ${accessories.join(", ")}; defaultPose one of ${poses.join(", ")}. skin, hair, outfit, accent must be six-digit hex colours. name max 24 characters. Make a coherent Indian-friendly character when nationality is not specified. No extra keys.`;
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: instruction }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.75 } }),
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) return NextResponse.json({ error: "Character AI provider request failed." }, { status: 502 });
    const data = await response.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = JSON.parse(raw.replace(/^```json|\`\`\`$/g, "").trim());
    const result = {
      name: String(parsed.name ?? body.name ?? "AI Character").slice(0,24),
      kind: kinds.includes(parsed.kind) ? parsed.kind : "custom",
      look: {
        skin: hex(parsed.skin,"#d9a67a"), hair: hex(parsed.hair,"#211813"),
        hairStyle: hairs.includes(parsed.hairStyle) ? parsed.hairStyle : "short",
        outfit: hex(parsed.outfit,"#2563eb"), accent: hex(parsed.accent,"#f59e0b"),
        glasses: Boolean(parsed.glasses),
        outfitStyle: outfits.includes(parsed.outfitStyle) ? parsed.outfitStyle : "tee",
        accessory: accessories.includes(parsed.accessory) ? parsed.accessory : "none",
      },
      defaultPose: poses.includes(parsed.defaultPose) ? parsed.defaultPose : "idle",
    };
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Character design failed. Please retry." }, { status: 502 });
  }
}
