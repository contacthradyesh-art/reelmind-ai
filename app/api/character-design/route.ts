import { NextResponse } from "next/server";
import { guardApiRequest, guardedBodyError, readGuardedJson } from "@/lib/server/guard";


export const runtime = "nodejs";
export const maxDuration = 45;

const kinds = ["student","teacher","doctor","police","farmer","grandfather","grandmother","business","artist","athlete","chef","astronaut","royal","hero","villain","robot","cat","dog","fairy","custom"] as const;
const hairs = ["short","messy","long","bun","cap"] as const;
const outfits = ["tee","jacket","traditional","uniform","dress","armor"] as const;
const accessories = ["none","headband","earrings","scarf","crown","mask"] as const;
const poses = ["idle","explaining","shocked","thinking","hands-hips","expressive","walking","running","sitting","jumping","waving","dancing"] as const;
const hex = (v: unknown, fallback: string) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;

function providerMessage(status: number, message: string) {
  const m = message.toLowerCase();
  if (status === 401 || status === 403 || /api key not valid|permission_denied|api_key_invalid|unauthorized/.test(m))
    return "Gemini API key invalid hai ya is project ko Gemini API ki permission nahi mili. Vercel → Settings → Environment Variables mein GEMINI_API_KEY check karke Production/Preview ke liye redeploy karo.";
  if (status === 404 || /not found|model.*not supported/.test(m))
    return "Configured Gemini model available nahi hai. Vercel mein GEMINI_MODEL ko gemini-3.5-flash-lite set karke redeploy karo.";
  if (status === 429 || /quota|resource_exhausted|rate limit/.test(m))
    return "Gemini API quota/rate limit khatam hai. Google AI Studio mein quota/billing check karke kuch der baad retry karo.";
  if (status >= 500) return "Google Gemini service abhi unavailable hai. Thodi der baad retry karo.";
  return `Gemini request reject hui (HTTP ${status}): ${message.slice(0, 220)}`;
}

export async function POST(req: Request) {
  const blocked = await guardApiRequest(req, "character-design", { limit: 10 });
  if (blocked) return blocked;
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "GEMINI_API_KEY Vercel environment mein set nahi hai. Settings → Environment Variables mein key add karke redeploy karo." }, { status: 503 });

  let body: { prompt?: string; name?: string };
  try { body = await readGuardedJson<typeof body>(req); } catch (error) { return guardedBodyError(error); }
  const prompt = String(body.prompt ?? "").trim().slice(0, 700);
  if (prompt.length < 8) return NextResponse.json({ error: "Character ka description kam se kam 8 characters ka likho." }, { status: 400 });

  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const instruction = `Design one original, production-friendly character for a 2D animation rig from this brief: "${prompt}". Return only JSON with keys name, kind, skin, hair, hairStyle, outfit, accent, glasses, outfitStyle, accessory, defaultPose. kind must be one of ${kinds.join(", ")}; hairStyle one of ${hairs.join(", ")}; outfitStyle one of ${outfits.join(", ")}; accessory one of ${accessories.join(", ")}; defaultPose one of ${poses.join(", ")}. skin, hair, outfit, accent must be six-digit hex colours. name max 24 characters. Make a coherent Indian-friendly character when nationality is not specified. No extra keys.`;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: instruction }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.4, maxOutputTokens: 700 },
      }),
      signal: AbortSignal.timeout(40000),
      cache: "no-store",
    });

    if (!response.ok) {
      const providerBody = await response.text();
      let detail = providerBody;
      try { const parsed = JSON.parse(providerBody); detail = parsed?.error?.message || parsed?.error?.status || providerBody; } catch { /* keep raw response */ }
      console.error("[character-design] Gemini provider error", { status: response.status, model, detail });
      return NextResponse.json({ error: providerMessage(response.status, String(detail)) }, { status: 502 });
    }

    const data = await response.json();
    const candidate = data?.candidates?.[0];
    const raw = candidate?.content?.parts?.map((part: { text?: string }) => part.text || "").join("").trim() || "";
    if (!raw) {
      const reason = candidate?.finishReason || data?.promptFeedback?.blockReason || "empty response";
      console.error("[character-design] Gemini returned no JSON", { model, reason });
      return NextResponse.json({ error: `Gemini ne character details return nahi kiye (${reason}). Prompt ko simple karke retry karo.` }, { status: 502 });
    }

    let parsed: Record<string, unknown>;
    try { parsed = JSON.parse(raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")); }
    catch {
      console.error("[character-design] Invalid JSON from Gemini", { model, sample: raw.slice(0, 300) });
      return NextResponse.json({ error: "Gemini ka response sahi format mein nahi aaya. Dobara generate karo." }, { status: 502 });
    }

    const result = {
      name: String(parsed.name ?? body.name ?? "AI Character").slice(0, 24),
      kind: kinds.includes(parsed.kind as typeof kinds[number]) ? parsed.kind : "custom",
      look: {
        skin: hex(parsed.skin, "#d9a67a"), hair: hex(parsed.hair, "#211813"),
        hairStyle: hairs.includes(parsed.hairStyle as typeof hairs[number]) ? parsed.hairStyle : "short",
        outfit: hex(parsed.outfit, "#2563eb"), accent: hex(parsed.accent, "#f59e0b"),
        glasses: Boolean(parsed.glasses),
        outfitStyle: outfits.includes(parsed.outfitStyle as typeof outfits[number]) ? parsed.outfitStyle : "tee",
        accessory: accessories.includes(parsed.accessory as typeof accessories[number]) ? parsed.accessory : "none",
      },
      defaultPose: poses.includes(parsed.defaultPose as typeof poses[number]) ? parsed.defaultPose : "idle",
    };
    return NextResponse.json(result);
  } catch (error) {
    console.error("[character-design] Request failed", error);
    return NextResponse.json({ error: error instanceof Error && error.name === "TimeoutError" ? "Gemini response mein timeout ho gaya. Dobara try karo." : "Gemini se connection nahi ho paya. Vercel function logs check karo aur retry karo." }, { status: 502 });
  }
}
