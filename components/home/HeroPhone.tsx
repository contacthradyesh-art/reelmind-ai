"use client";
import { useEffect, useState } from "react";

const SLIDES = [
  { bg: "/backgrounds/sunset_mountains/05.webp", cls: "karaoke", words: ["Imagine", "it.", "Create", "it."], tag: "Karaoke" },
  { bg: "/backgrounds/nebula_space/09.webp", cls: "pop", words: ["Viral", "pop", "captions"], tag: "Viral Pop" },
  { bg: "/backgrounds/parchment_history/04.webp", cls: "box", words: ["Maurya", "Samrajya", "ki", "kahani"], tag: "Highlight Box" },
  { bg: "/backgrounds/aurora_night/12.webp", cls: "neon", words: ["♪", "Lyrics", "synced", "to", "your", "song"], tag: "Neon Lyrics" },
];

export default function HeroPhone() {
  const [i, setI] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setI((n) => (n + 1) % SLIDES.length), 3600); return () => window.clearInterval(t); }, []);
  const s = SLIDES[i];
  return (
    <div className="relative mx-auto w-fit">
      <div className="chip-float float-a -left-10 top-[14%] hidden sm:flex"><span className="text-lg">🖼</span> 500 backgrounds</div>
      <div className="chip-float float-b -right-12 top-[34%] hidden sm:flex"><span className="text-lg">✨</span> 13 caption styles</div>
      <div className="chip-float float-c -left-6 bottom-[16%] hidden sm:flex"><span className="text-lg">🎵</span> Auto lyrics</div>
      <div className="phone">
        <div className="phone-notch" />
        <div className="phone-screen">
          {SLIDES.map((sl, k) => (
            <div key={sl.bg} className={`slide ${k === i ? "on" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sl.bg} alt="" loading="eager" draggable={false} />
            </div>
          ))}
          <div className="phone-dots">{SLIDES.map((_, k) => <b key={k} className={k === i ? "on" : ""} />)}</div>
          <p key={i} className={`cap ${s.cls}`}>{s.words.map((w, k) => <span key={k} style={{ ["--i" as string]: k }}>{w}</span>)}</p>
          <span className="absolute bottom-4 left-1/2 z-[5] -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[10px] font-bold tracking-wider text-white/85 backdrop-blur">{s.tag}</span>
        </div>
      </div>
    </div>
  );
}
