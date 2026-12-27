import { NextResponse } from "next/server";

/** Free Pexels photos. ?q=words&page=n returns photo ids; ?photo=id streams the picture from our own origin so video export is not blocked by CORS. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const photo = p.get("photo");
  try {
    if (photo) {
      if (!/^\d{1,12}$/.test(photo)) return NextResponse.json({ error: "bad id" }, { status: 400 });
      const r = await fetch(`https://images.pexels.com/photos/${photo}/pexels-photo-${photo}.jpeg?auto=compress&cs=tinysrgb&w=1080&h=1920&fit=crop`);
      if (!r.ok) return NextResponse.json({ error: "photo not found" }, { status: 404 });
      return new Response(r.body, { headers: { "content-type": r.headers.get("content-type") || "image/jpeg", "cache-control": "public, max-age=604800, immutable" } });
    }
    const key = process.env.PEXELS_API_KEY;
    if (!key) return NextResponse.json({ error: "no-key" }, { status: 501 });
    const q = (p.get("q") || "aesthetic background").slice(0, 80);
    const orientation = p.get("o") === "landscape" ? "landscape" : "portrait";
    const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&orientation=${orientation}&per_page=15`, { headers: { Authorization: key }, next: { revalidate: 3600 } });
    if (!r.ok) return NextResponse.json({ error: "search failed" }, { status: 502 });
    const d = (await r.json()) as { photos?: { id: number }[] };
    return NextResponse.json({ ids: (d.photos || []).map((x) => x.id) });
  } catch {
    return NextResponse.json({ error: "network" }, { status: 502 });
  }
}
