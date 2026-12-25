"use client";
import { useCallback, useEffect, useState } from "react";

/** Opening animation shown once per browser session on the home page. Tap, click or Esc to skip. */
export default function IntroSplash() {
  const [phase, setPhase] = useState<"show" | "leave" | "gone">("show");
  const finish = useCallback(() => {
    try { sessionStorage.setItem("rm-intro", "1"); } catch { /* private mode */ }
    setPhase((p) => (p === "show" ? "leave" : p));
    window.setTimeout(() => setPhase("gone"), 700);
  }, []);

  useEffect(() => {
    if (document.documentElement.dataset.intro === "seen") { setPhase("gone"); return; }
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(finish, 3000);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") finish(); };
    window.addEventListener("keydown", key);
    return () => { window.clearTimeout(timer); window.removeEventListener("keydown", key); document.body.style.overflow = ""; };
  }, [finish]);

  useEffect(() => { if (phase === "gone") document.body.style.overflow = ""; }, [phase]);
  if (phase === "gone") return null;

  return (
    <div className={`intro-splash ${phase === "leave" ? "leaving" : ""}`} onClick={finish} role="presentation" aria-hidden="true">
      <div className="aurora"><i /><i /><i /></div>
      <div className="grain" />
      <div className="intro-center">
        <div className="intro-logo">
          <svg viewBox="0 0 104 104"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c084fc" /><stop offset="1" stopColor="#f472b6" /></linearGradient></defs><circle cx="52" cy="52" r="48" /></svg>
          <div className="mark">R</div>
        </div>
        <div className="intro-word" aria-label="ReelMind AI">
          {"ReelMind".split("").map((c, i) => <span key={i} style={{ ["--i" as string]: i }}>{c}</span>)}
          <span className="gradient-text" style={{ ["--i" as string]: 8, marginLeft: "0.3em" }}>AI</span>
        </div>
        <div className="intro-tag"><span>Imagine It.</span><span>Create It.</span><span>Reel It.</span></div>
        <p className="intro-credit">Created by <span>Shubham</span></p>
      </div>
      <div className="intro-bar" />
      <p className="intro-skip">Tap to skip</p>
    </div>
  );
}
