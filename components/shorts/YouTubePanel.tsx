"use client";

import { useRef, useState } from "react";
import { preloadPhotoBackgrounds, renderFrame, totalDuration } from "../../lib/shorts/engine";
import { chapters, localMeta, type YtMeta } from "../../lib/shorts/youtube";
import type { Project } from "../../lib/shorts/types";

export default function YouTubePanel({ project, time }: { project: Project; time: () => number }) {
  const [topic, setTopic] = useState("");
  const [meta, setMeta] = useState<YtMeta | null>(null);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasThumb, setHasThumb] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  async function generate() {
    setBusy(true); setNote("");
    let m: YtMeta | null = null;
    try {
      const res = await fetch("/api/youtube", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic, script: project.scenes.map((s) => s.text).join("\n") }) });
      if (res.ok) m = await res.json();
    } catch { /* offline: fallback below */ }
    if (!m) { m = localMeta(project, topic); setNote("AI abhi available nahi, isliye basic draft bana hai. Edit kar lo."); }
    const ch = (project.aspect ?? "9:16") === "16:9" ? chapters(project) : "";
    setMeta({ ...m, description: ch ? `${m.description}\n\n${ch}` : m.description });
    setText((v) => v || (topic.trim() || project.scenes[0]?.title || "").slice(0, 40));
    setBusy(false);
  }

  /** Current video frame rendered in 16:9 (1280x720) with big headline text on top. */
  async function thumbnail() {
    const c = canvas.current; const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const wide: Project = { ...project, aspect: "16:9" };
    await preloadPhotoBackgrounds(wide);
    renderFrame(ctx, wide, Math.min(time(), Math.max(0, totalDuration(wide) - 0.1)), { captions: false, quality: 1280 / 1920, noTransition: true });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (words.length) {
      let size = 110; let lines: string[] = [];
      for (; size > 40; size -= 6) {
        ctx.font = `900 ${size}px "Baloo 2", system-ui, sans-serif`;
        lines = [];
        for (const w of words) {
          const last = lines[lines.length - 1];
          if (last && ctx.measureText(`${last} ${w}`).width <= 1180) lines[lines.length - 1] = `${last} ${w}`; else lines.push(w);
        }
        if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= 1180)) break;
      }
      const lh = size * 1.25;
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = size * 0.18; ctx.strokeStyle = "#000";
      lines.forEach((l, i) => {
        const y = 40 + lh / 2 + i * lh;
        ctx.strokeText(l, 640, y); ctx.fillStyle = i ? "#fff" : "#ffe600"; ctx.fillText(l, 640, y);
      });
    }
    setHasThumb(true);
  }

  function download() {
    canvas.current?.toBlob((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      const a = document.createElement("a"); a.href = url; a.download = "reelmind-thumbnail.jpg"; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }, "image/jpeg", 0.9);
  }

  const copy = (v: string) => void navigator.clipboard.writeText(v).then(() => setNote("Copy ho gaya."), () => setNote("Copy nahi hua, select karke copy karo."));
  const btn = "rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold disabled:opacity-60";

  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-4">
      <p className="text-[11px] font-extrabold tracking-widest text-fuchsia-300">YOUTUBE KIT</p>
      <input className="field" placeholder="Video ka topic (optional)" value={topic} onChange={(e) => setTopic(e.target.value)} />
      <button type="button" className="gradient-button rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-60" disabled={busy} onClick={() => void generate()}>{busy ? "Ban raha hai…" : "Title, description aur tags banao"}</button>
      {meta && (
        <div className="space-y-2">
          <input className="field" aria-label="Title" maxLength={100} value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} />
          <button type="button" className={btn} onClick={() => copy(meta.title)}>Title copy</button>
          <textarea className="field" aria-label="Description" rows={8} value={meta.description} onChange={(e) => setMeta({ ...meta, description: e.target.value })} />
          <button type="button" className={btn} onClick={() => copy(meta.description)}>Description copy</button>
          <p className="text-xs text-zinc-400">{meta.tags.join(", ")}</p>
          <button type="button" className={btn} onClick={() => copy(meta.tags.join(", "))}>Tags copy</button>
        </div>
      )}
      <input className="field" placeholder="Thumbnail par bada text" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex gap-2">
        <button type="button" className={btn} onClick={() => void thumbnail()}>Thumbnail banao (current frame)</button>
        <button type="button" className={btn} disabled={!hasThumb} onClick={download}>Download</button>
      </div>
      <canvas ref={canvas} width={1280} height={720} className={hasThumb ? "w-full rounded-xl" : "hidden"} />
      {note && <p className="text-xs text-amber-200">{note}</p>}
    </div>
  );
}
