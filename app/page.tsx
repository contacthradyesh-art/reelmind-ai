import Link from "next/link";

export default function HomePage() {
  return (
    <main className="site-bg min-h-screen overflow-hidden">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-6 md:px-8">
        <Link href="/" className="flex items-center gap-3 font-bold tracking-tight">
          <span className="grid h-10 w-10 place-items-center rounded-2xl gradient-button text-xl">R</span>
          <span className="text-lg">ReelMind <span className="gradient-text">AI</span></span>
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/studio" className="gradient-button rounded-full px-4 py-2.5 text-sm font-bold">Open Workspace</Link>
        </div>
      </nav>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-10 md:grid-cols-2 md:px-8 md:pb-28 md:pt-20">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-fuchsia-300/20 bg-fuchsia-400/10 px-4 py-2 text-xs text-fuchsia-200"><span className="h-2 w-2 rounded-full bg-emerald-400" /> REELMIND · DESIGN STUDIO</div>
          <h1 className="max-w-2xl text-5xl font-black leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">Design anything.<br /><span className="gradient-text">Bring it to life.</span></h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-zinc-400 sm:text-lg">Create social posts, stories, posters, thumbnails and animated reels with ready-made templates, editable layers and local project backups.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/studio" className="gradient-button inline-flex items-center gap-2 rounded-2xl px-6 py-4 font-bold">Open local workspace <span>→</span></Link></div>
          <p className="mt-8 text-xs leading-6 text-zinc-500">Your projects are saved in this browser. Export a backup any time to move your work to another device.</p>
        </div>
        <div className="glass rounded-[2rem] p-4"><div className="mb-3 flex items-center justify-between px-2 text-xs text-zinc-400"><span>DESIGN PREVIEW</span><span>POSTER · 2:3</span></div><div className="mx-auto flex aspect-[2/3] max-h-[520px] max-w-[346px] flex-col items-center justify-center overflow-hidden rounded-[1.5rem] border border-fuchsia-100/10 bg-[radial-gradient(circle_at_75%_18%,#f9a8d4_0_9%,transparent_9.5%),linear-gradient(150deg,#1e1b4b,#7c3aed_56%,#ec4899)] p-8 text-center shadow-2xl"><p className="text-xs font-black tracking-[.3em] text-amber-200">YOUR NEXT BIG IDEA</p><h2 className="mt-8 text-5xl font-black leading-[.95]">MAKE<br />IT <span className="text-amber-200">HAPPEN.</span></h2><p className="mt-5 max-w-[220px] text-sm text-white/75">A bold new design, made by you and ready to share.</p><span className="mt-8 rounded-full bg-white px-5 py-2 text-xs font-black text-violet-950">START CREATING</span></div></div>
      </section>
      <section className="mx-auto grid max-w-7xl gap-4 px-5 pb-24 md:grid-cols-2 md:px-8">
        <Link href="/editor" className="glass rounded-3xl p-6 transition hover:border-fuchsia-300/40"><p className="text-xs font-bold uppercase tracking-[.2em] text-fuchsia-300">Templates · social · print · video</p><h2 className="mt-2 text-2xl font-black">Design Studio</h2><p className="mt-2 text-sm leading-6 text-zinc-400">Start from an original template, add photos, text, stickers and brand colors, then export a PNG or MP4.</p><span className="mt-5 inline-block text-sm font-bold text-fuchsia-200">Create a design →</span></Link>
        <Link href="/shorts-studio" className="glass rounded-3xl p-6 transition hover:border-pink-300/40"><p className="text-xs font-bold uppercase tracking-[.2em] text-pink-300">Animated video workspace</p><h2 className="mt-2 text-2xl font-black">2D Shorts Studio</h2><p className="mt-2 text-sm leading-6 text-zinc-400">Built-in animated characters, AI Hinglish scripts, voiceover and sound tracks, captions and WebM export.</p><span className="mt-5 inline-block text-sm font-bold text-pink-200">Create a short →</span></Link>
      </section>
      <footer className="border-t border-white/10 px-5 py-7 text-center text-xs text-zinc-500">© {new Date().getFullYear()} ReelMind AI · Imagine It. Create It. Reel It.</footer>
    </main>
  );
}
