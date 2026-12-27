import { PHOTO_PREFIX } from "./photo-backgrounds";
import { pickPhotoBackground } from "./auto-background";
import type { Scene } from "./types";

// English search words for each background mood that the text matcher returns.
const QUERY: Record<string, string> = {
  parchment_history: "ancient indian fort temple", chalkboard_study: "study desk books", night_city: "city night lights", sunset_mountains: "sunset mountains",
  ocean_waves: "calm ocean", forest_light: "forest sunlight", fire_energy: "fire flames dark", snow_winter: "winter snow", tech_grid: "technology neon",
  nebula_space: "night sky stars", hearts_love: "friends family warm light", cartoon_landscape: "indian village fields", bokeh: "festival lights bokeh",
  neon_streaks: "light trails", glitter_particles: "golden sparkle", light_rays: "sun rays", aurora_night: "aurora night", soft_clouds: "pastel sky clouds",
  abstract_flow: "abstract gradient", lowpoly: "business office skyline",
};

/** Returns the scenes with a real photo chosen for each line. Throws "no-key" when the server has no Pexels key. */
export async function pexelsBackgrounds(scenes: Scene[], opts: { topic?: string; style?: string; landscape?: boolean }): Promise<Map<string, string>> {
  const out = new Map<string, string>(), used = new Set<number>(), cache = new Map<string, number[]>(), seen = new Set<string>();
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const { slug } = pickPhotoBackground({ title: s.title, text: s.text, mood: s.mood, topic: opts.topic, style: opts.style, index: i, used: seen });
    const q = QUERY[slug] || "aesthetic background";
    let ids = cache.get(q);
    if (!ids) {
      const r = await fetch(`/api/pexels?q=${encodeURIComponent(q)}${opts.landscape ? "&o=landscape" : ""}`);
      if (!r.ok) throw new Error(r.status === 501 ? "no-key" : "failed");
      ids = ((await r.json()) as { ids: number[] }).ids;
      cache.set(q, ids);
    }
    const id = ids.find((n) => !used.has(n)) ?? ids[0];
    if (id) { used.add(id); out.set(s.id, `${PHOTO_PREFIX}pexels:${id}`); }
  }
  return out;
}
