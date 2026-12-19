import Link from "next/link";
import CountUp from "../components/home/CountUp";
import HeroPhone from "../components/home/HeroPhone";
import HomeNav from "../components/home/HomeNav";
import IntroSplash from "../components/IntroSplash";
import Reveal from "../components/Reveal";
import { CAPTION_FONTS, CAPTION_STYLES } from "../lib/shorts/captions";
import { HISTORY_TOPICS } from "../lib/shorts/history-templates";
import { PHOTO_BACKGROUNDS } from "../lib/shorts/photo-backgrounds";

const rowA = ["bokeh/03", "sunset_mountains/11", "neon_streaks/06", "ocean_waves/04", "nebula_space/14", "forest_light/08", "fire_energy/02", "aurora_night/05", "cartoon_landscape/09", "night_city/12", "hearts_love/07", "soft_clouds/10"];
const rowB = ["parchment_history/06", "chalkboard_study/04", "tech_grid/08", "light_rays/13", "glitter_particles/05", "snow_winter/09", "lowpoly/12", "abstract_flow/07", "sunset_mountains/20", "neon_streaks/15", "bokeh/18", "ocean_waves/21"];
const thumb = (k: string) => { const [c, n] = k.split("/"); return `/backgrounds/thumbs/${c}/${n}.webp`; };

const features = [
  { icon: "🪄", title: "Script to video", text: "Type a topic, pick a style, and get scenes with characters, voice and captions in seconds.", tint: "from-violet-500/25" },
  { icon: "🖼", title: "500 ready backgrounds", text: "Neon, space, sunsets, parchment, chalkboard and more. Each one drifts slowly so a still image feels alive.", tint: "from-pink-500/25" },
  { icon: "✨", title: "Canva-style captions", text: "13 animated looks, 12 fonts including Hindi ones, your colours, and drag them anywhere on the video.", tint: "from-fuchsia-500/25" },
  { icon: "🎵", title: "Song lyrics, automatic", text: "Add a song and the lyrics write themselves, or paste your own and Smart Sync lines them up.", tint: "from-indigo-500/25" },
  { icon: "📜", title: "History for exam prep", text: "Ready Hindi explainers for ancient history, with parchment and chalkboard looks and one-tap exam tips.", tint: "from-amber-500/25" },
  { icon: "🔒", title: "Private and free", text: "Everything runs in your browser and saves on your device. No sign-up, no watermark.", tint: "from-emerald-500/25" },
];

const steps = [
  { n: "1", title: "Start with an idea", text: "Write a topic, load a ready history scene, or drop in a song." },
  { n: "2", title: "Pick the look", text: "Choose backgrounds, characters, caption style and colours. Drag to place." },
  { n: "3", title: "Play and export", text: "Preview instantly, then export a vertical video for Reels, Shorts or WhatsApp." },
];

export default function HomePage() {
  return (
    <main className="site-bg relative min-h-screen overflow-x-clip">
      <IntroSplash />
      <HomeNav />

      {/* hero */}
      <section className="relative">
        <div className="aurora"><i /><i /><i /></div>
        <div className="grain" />
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-32 md:grid-cols-[1.1fr_.9fr] md:px-8 md:pb-28 md:pt-40">
          <div>
            <Reveal><div className="mb-6 inline-flex items-center gap-2 rounded-full border border-fuchsia-300/25 bg-fuchsia-400/10 px-4 py-2 text-xs font-semibold text-fuchsia-100"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>FREE · WORKS IN YOUR BROWSER</div></Reveal>
            <Reveal delay={0.08}><h1 className="max-w-2xl text-5xl font-black leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">Imagine it.<br />Create it.<br /><span className="gradient-text">Reel it.</span></h1></Reveal>
            <Reveal delay={0.16}><p className="mt-6 max-w-xl text-base leading-7 text-zinc-300 sm:text-lg">Make vertical videos and designs in minutes. Add a script or a song, pick a look from hundreds of backgrounds and caption styles, and export. No design skills needed.</p></Reveal>
            <Reveal delay={0.24}>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/shorts-studio" className="gradient-button inline-flex items-center gap-2 rounded-2xl px-6 py-4 font-bold">Open 2D Shorts Studio <span>→</span></Link>
                <Link href="/editor" className="btn-ghost inline-flex items-center justify-center gap-2 px-6 py-4 font-semibold">Design a poster</Link>
              </div>
            </Reveal>
            <Reveal delay={0.32}>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-zinc-400">
                {["No sign-up", "No watermark", "Hindi + English", "Saves on your device"].map((t) => <li key={t} className="flex items-center gap-2"><span className="text-emerald-400">✓</span>{t}</li>)}
              </ul>
            </Reveal>
          </div>
          <Reveal delay={0.2}><HeroPhone /></Reveal>
        </div>
      </section>

      {/* stats */}
      <section className="relative z-10 mx-auto max-w-5xl px-5 pb-16 md:px-8">
        <Reveal>
          <div className="glass grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-white/10 md:grid-cols-4">
            {[[PHOTO_BACKGROUNDS.length, "Backgrounds"], [CAPTION_STYLES.length, "Caption styles"], [CAPTION_FONTS.length, "Fonts (5 Hindi)"], [HISTORY_TOPICS.length, "History explainers"]].map(([n, label]) => (
              <div key={label as string} className="bg-[#100d1c]/90 px-4 py-7 text-center">
                <p className="gradient-text text-4xl font-black sm:text-5xl"><CountUp to={n as number} /></p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-zinc-400">{label}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* studios */}
      <section id="studios" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-5 pb-24 md:px-8">
        <Reveal><p className="text-xs font-bold uppercase tracking-[.25em] text-fuchsia-300">Pick your studio</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">Two studios, one <span className="gradient-text">workspace</span></h2></Reveal>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            { href: "/shorts-studio", tag: "For animated videos", title: "2D Shorts Studio", text: "Characters, voice-over, 500 backgrounds, captions and song lyrics. Built for Reels and Shorts.", art: "from-pink-600 via-fuchsia-700 to-violet-900", bg: "sunset_mountains/05", hot: true },
            { href: "/editor", tag: "For posters and posts", title: "Design Studio", text: "Start from a template, change the words, add your photo and download. Posts, stories and slides.", art: "from-violet-600 via-indigo-700 to-sky-800", bg: "lowpoly/09" },
            { href: "/studio", tag: "Your saved work", title: "Workspace", text: "Every project you save shows up here, ready to continue from any studio.", art: "from-amber-600 via-rose-700 to-fuchsia-900", bg: "parchment_history/04" },
          ].map((c, i) => (
            <Reveal key={c.href} delay={i * 0.08}>
              <Link href={c.href} className="glass group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] p-5">
                <div className={`relative mb-5 aspect-[16/10] overflow-hidden rounded-2xl bg-gradient-to-br ${c.art}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/backgrounds/${c.bg.split("/")[0]}/${c.bg.split("/")[1]}.webp`} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80 transition duration-700 group-hover:scale-110" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  {c.hot && <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-[10px] font-extrabold tracking-wider text-fuchsia-700">NEW: LYRICS</span>}
                </div>
                <p className="text-[11px] font-bold uppercase tracking-[.2em] text-fuchsia-300">{c.tag}</p>
                <h3 className="mt-2 text-2xl font-black">{c.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-zinc-400">{c.text}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-fuchsia-200 transition group-hover:gap-3 group-hover:text-white">Open <span>→</span></span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* features */}
      <section id="features" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-5 pb-24 md:px-8">
        <Reveal><p className="text-xs font-bold uppercase tracking-[.25em] text-fuchsia-300">Everything built in</p><h2 className="mt-3 max-w-2xl text-3xl font-black tracking-tight sm:text-5xl">All the tools of a video app, none of the <span className="gradient-text">hassle</span></h2></Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 0.07}>
              <article className={`glass card-glow h-full rounded-3xl bg-gradient-to-br ${f.tint} to-transparent p-6`}>
                <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/15 bg-white/5 text-2xl">{f.icon}</span>
                <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-400">{f.text}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* backgrounds marquee */}
      <section id="backgrounds" className="relative z-10 scroll-mt-24 pb-24">
        <Reveal className="mx-auto max-w-7xl px-5 md:px-8"><p className="text-xs font-bold uppercase tracking-[.25em] text-fuchsia-300">Background library</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">500 looks, <span className="gradient-text">20 moods</span></h2><p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">Auto-pick matches each scene to your words, or choose by hand. Hover to pause.</p></Reveal>
        <div className="mt-9 space-y-3">
          {[rowA, rowB].map((row, r) => (
            <div key={r} className="marquee"><div className={`marquee-row ${r ? "rev" : ""}`}>
              {[...row, ...row].map((k, i) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={i} src={thumb(k)} alt="" loading="lazy" draggable={false} />)}
            </div></div>
          ))}
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-5 pb-24 md:px-8">
        <Reveal className="text-center"><p className="text-xs font-bold uppercase tracking-[.25em] text-fuchsia-300">How it works</p><h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">From idea to reel in <span className="gradient-text">3 steps</span></h2></Reveal>
        <div className="relative mt-12 grid gap-5 md:grid-cols-3">
          <div className="absolute left-[16%] right-[16%] top-7 hidden h-px bg-gradient-to-r from-transparent via-fuchsia-400/40 to-transparent md:block" />
          {steps.map((s, i) => (
            <Reveal key={s.n} delay={i * 0.1}>
              <div className="relative text-center">
                <span className="gradient-button relative z-10 mx-auto grid h-14 w-14 place-items-center rounded-2xl text-xl font-black">{s.n}</span>
                <h3 className="mt-5 text-lg font-bold">{s.title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-zinc-400">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 mx-auto max-w-5xl px-5 pb-24 md:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-gradient-to-br from-violet-700/40 via-fuchsia-700/30 to-rose-700/40 p-10 text-center sm:p-16">
            <div className="aurora opacity-60"><i /><i /><i /></div>
            <div className="relative z-10">
              <h2 className="text-3xl font-black tracking-tight sm:text-5xl">Your next reel starts <span className="gradient-text">now</span></h2>
              <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-zinc-200">Free to use and nothing to install. Pick a studio and make something you are proud to post.</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href="/shorts-studio" className="gradient-button rounded-2xl px-7 py-4 font-bold">Create a short video</Link>
                <Link href="/studio" className="btn-ghost inline-flex items-center justify-center gap-2 px-7 py-4 font-semibold">See my projects</Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="relative z-10 border-t border-white/10 px-5 py-9 text-center text-xs text-zinc-500">
        <div className="mx-auto mb-4 flex max-w-md flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-zinc-400">
          <Link href="/shorts-studio" className="hover:text-white">2D Shorts</Link><Link href="/editor" className="hover:text-white">Design</Link><Link href="/studio" className="hover:text-white">Workspace</Link>
        </div>
        © {new Date().getFullYear()} ReelMind AI · Imagine It. Create It. Reel It. · Made with ❤ in India
      </footer>
    </main>
  );
}
