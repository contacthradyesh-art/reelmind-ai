// 500 ready-made 1080x1920 photo-style backgrounds (20 categories x 25) served from /public/backgrounds.
export type PhotoBackground = { id: string; name: string; category: string; src: string; thumb: string };

const CATEGORIES: Array<{ slug: string; label: string; count: number }> = [
  { slug: "bokeh", label: "Bokeh Lights", count: 25 },
  { slug: "nebula_space", label: "Nebula & Space", count: 25 },
  { slug: "neon_streaks", label: "Neon Streaks", count: 25 },
  { slug: "sunset_mountains", label: "Sunset Mountains", count: 25 },
  { slug: "ocean_waves", label: "Ocean Waves", count: 25 },
  { slug: "forest_light", label: "Forest Light", count: 25 },
  { slug: "fire_energy", label: "Fire & Energy", count: 25 },
  { slug: "snow_winter", label: "Snow & Winter", count: 25 },
  { slug: "tech_grid", label: "Tech Grid", count: 25 },
  { slug: "glitter_particles", label: "Glitter Particles", count: 25 },
  { slug: "abstract_flow", label: "Abstract Flow", count: 25 },
  { slug: "lowpoly", label: "Low Poly", count: 25 },
  { slug: "cartoon_landscape", label: "Cartoon Landscape", count: 25 },
  { slug: "night_city", label: "Night City", count: 25 },
  { slug: "hearts_love", label: "Hearts & Love", count: 25 },
  { slug: "soft_clouds", label: "Soft Clouds", count: 25 },
  { slug: "light_rays", label: "Light Rays", count: 25 },
  { slug: "parchment_history", label: "Parchment (History)", count: 25 },
  { slug: "chalkboard_study", label: "Chalkboard (Study)", count: 25 },
  { slug: "aurora_night", label: "Aurora Night", count: 25 },
];

export const PHOTO_PREFIX = "photo:";
const pad = (n: number) => String(n).padStart(2, "0");

export const PHOTO_BACKGROUNDS: PhotoBackground[] = CATEGORIES.flatMap((c) =>
  Array.from({ length: c.count }, (_, i) => ({
    id: `${PHOTO_PREFIX}${c.slug}:${pad(i + 1)}`,
    name: `${c.label} ${pad(i + 1)}`,
    category: c.label,
    src: `/backgrounds/${c.slug}/${pad(i + 1)}.webp`,
    thumb: `/backgrounds/thumbs/${c.slug}/${pad(i + 1)}.webp`,
  })),
);

export const PHOTO_CATEGORIES = CATEGORIES.map((c) => c.label);
export const isPhotoBackground = (id?: string) => !!id && id.startsWith(PHOTO_PREFIX);
export const photoBackgroundSrc = (id: string) => {
  const [slug, n] = id.slice(PHOTO_PREFIX.length).split(":");
  if (slug === "pexels") return `/api/pexels?photo=${n}`;
  return `/backgrounds/${slug}/${n}.webp`;
};
