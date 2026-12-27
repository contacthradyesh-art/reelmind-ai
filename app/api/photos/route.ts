import { NextResponse } from "next/server";

/**
 * Free Pixabay photos. ?q=words returns photo ids; ?photo=id streams the picture from our own origin,
 * because Pixabay does not allow permanent hotlinking and a same-origin image keeps video export working.
 */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const photo = p.get("photo");
  if (photo && !/^\d{1,12}$/.test(photo)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const key = process.env.PIXABAY_API_KEY;
  if (!key) return NextResponse.json({ error: "no-key" }, { status: 501 });
  const orientation = p.get("o") === "landscape" ? "horizontal" : "vertical";
  const query = photo ? `id=${photo}` : `q=${encodeURIComponent((p.get("q") || "nature").slice(0, 80))}&orientation=${orientation}&image_type=photo&safesearch=true&per_page=15`;
  try {
    // Pixabay asks API users to cache responses for 24 hours.
    const r = await fetch(`https://pixabay.com/api/?key=${encodeURIComponent(key)}&${query}`, { next: { revalidate: 86400 } });
    if (!r.ok) return NextResponse.json({ error: "search failed" }, { status: 502 });
    const hits = ((await r.json()) as { hits?: { id: number; largeImageURL: string }[] }).hits || [];
    if (!photo) return NextResponse.json({ ids: hits.map((x) => x.id) });
    if (!hits[0]) return NextResponse.json({ error: "photo not found" }, { status: 404 });
    const img = await fetch(hits[0].largeImageURL, { cache: "no-store" });
    if (!img.ok) return NextResponse.json({ error: "photo not found" }, { status: 404 });
    return new Response(img.body, { headers: { "content-type": img.headers.get("content-type") || "image/jpeg", "cache-control": "public, max-age=604800, s-maxage=2592000" } });
  } catch {
    return NextResponse.json({ error: "network" }, { status: 502 });
  }
}
