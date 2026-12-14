import { PHOTO_PREFIX } from "./photo-backgrounds";
import type { Mood } from "./types";

// Keywords (Hinglish + English) that hint at which photo-background category fits a scene.
const KEYWORDS: Record<string, RegExp> = {
  parchment_history: /itihas|history|prachin|ancient|raja|samrat|maurya|gupt|gupta|harappa|sindhu|vedic|veda|ashoka|mughal|samrajya|empire|sabhyata|civili|abhilekh|inscription|buddh|jain|mahajanapad|vansh|dynasty|kaal\b|yug\b/i,
  chalkboard_study: /exam|pariksha|study|padh|ssc|upsc|upsssc|pet\b|chsl|constable|tip\b|trick|yaad|remember|question|sawal|mcq|notes|syllabus|class|teacher|\bgk\b|revision/i,
  night_city: /city|sheher|shehar|road|sadak|job|naukri|struggle|sangharsh|akela|alone/i,
  sunset_mountains: /sunset|ummeed|umeed|hope|subah|safar|journey|manzil|himmat|pahad|mountain/i,
  ocean_waves: /sagar|samundar|sea\b|ocean|wave|lehar|peace|shanti|sukoon|nadi\b|river/i,
  forest_light: /jungle|forest|nature|ped\b|prakriti|\bvan\b|hariyali/i,
  fire_energy: /aag|fire|josh|gussa|angry|junoon|mehnat|hard work|discipline|power|energy|taqat|jazba/i,
  snow_winter: /snow|baraf|sardi|winter|thand/i,
  tech_grid: /tech|\bai\b|code|coding|computer|internet|digital|\bapp\b|software|mobile|phone/i,
  nebula_space: /space|antariksh|chand\b|moon|tare\b|star|brahmand|universe|isro|planet|aasman ke/i,
  hearts_love: /pyaar|pyar|love|dil\b|ishq|mohabbat|dost|dosti|friend|family|parivar|\bmaa\b|mother|papa|rishta/i,
  cartoon_landscape: /bachpan|kids|bachche|gaon|village|khet|funny|masti|kahani|story|ek baar|ladka/i,
  bokeh: /party|celebrat|diwali|festival|tyohar|khushi|new year|birthday/i,
  neon_streaks: /neon|speed|race|fast|tez|raftaar/i,
  glitter_particles: /magic|jadu|sapne|sapna|dream|wish|sparkle|success|safalta|jeet|win\b/i,
  light_rays: /bhagwan|god|prarthana|divine|shakti|hero|roshni|light\b|motivat|kamyabi|sach\b|truth/i,
  aurora_night: /aurora|mystery|raaz|secret|andhera|dark|raat ka/i,
  soft_clouds: /aasman|sky|cloud|baadal|dua\b|soft|sukun/i,
  abstract_flow: /mind|dimaag|soch|thought|focus|brain|idea|vichar/i,
  lowpoly: /business|plan|strategy|money|paisa|startup|growth|invest|kamai/i,
};

// Fallbacks when no keyword matches: mood-driven picks.
const MOOD_FALLBACK: Record<Mood, string[]> = {
  sad: ["night_city", "aurora_night", "snow_winter"],
  happy: ["sunset_mountains", "bokeh", "cartoon_landscape"],
  angry: ["fire_energy", "neon_streaks"],
  surprised: ["light_rays", "glitter_particles"],
  calm: ["soft_clouds", "ocean_waves", "forest_light"],
};

// Categories each script style leans toward.
const STYLE_BIAS: Record<string, Record<string, number>> = {
  history: { parchment_history: 3, chalkboard_study: 1 },
  motivation: { sunset_mountains: 1.5, light_rays: 1.5, fire_energy: 1 },
  emotional: { night_city: 1, aurora_night: 1, bokeh: 0.5 },
  funny: { cartoon_landscape: 1.5, bokeh: 1, glitter_particles: 0.5 },
  story: { cartoon_landscape: 1.5, sunset_mountains: 1 },
};

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export type AutoBgInput = { title?: string; text: string; mood: Mood; topic?: string; style?: string; index: number; used: Set<string>; prevSlug?: string };

/** Picks a photo background id (e.g. "photo:parchment_history:07") that fits the scene's words, mood and script style. */
export function pickPhotoBackground(input: AutoBgInput): { id: string; slug: string } {
  const { title = "", text, mood, topic = "", style = "", index, used, prevSlug } = input;
  const scores: Record<string, number> = {};
  const bump = (slug: string, v: number) => { scores[slug] = (scores[slug] ?? 0) + v; };
  for (const [slug, re] of Object.entries(KEYWORDS)) {
    if (re.test(`${title} ${text}`)) bump(slug, 2);
    if (topic && re.test(topic)) bump(slug, 1);
  }
  for (const [slug, v] of Object.entries(STYLE_BIAS[style] ?? {})) bump(slug, v);
  if (!Object.keys(scores).length) { const f = MOOD_FALLBACK[mood] ?? MOOD_FALLBACK.calm; bump(f[index % f.length], 1); }
  else MOOD_FALLBACK[mood]?.forEach((slug, k) => bump(slug, 0.4 - k * 0.1));
  // avoid the same look on back-to-back scenes (history keeps one consistent paper look on purpose)
  if (prevSlug && style !== "history") bump(prevSlug, -1.5);
  const slug = Object.entries(scores).sort((a, b) => b[1] - a[1] || hash(`${topic}${a[0]}`) - hash(`${topic}${b[0]}`))[0][0];
  let n = (hash(`${topic}|${index}|${text}|${slug}`) % 25) + 1;
  for (let tries = 0; tries < 25 && used.has(`${slug}:${n}`); tries++) n = (n % 25) + 1;
  used.add(`${slug}:${n}`);
  return { id: `${PHOTO_PREFIX}${slug}:${String(n).padStart(2, "0")}`, slug };
}
