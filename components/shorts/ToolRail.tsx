"use client";
import { BoxIcon, CaptionsIcon, DownloadIcon, ImageIcon, MicIcon, MusicIcon, ScrollTextIcon, SparklesIcon, TypeIcon, UsersIcon, type LucideIcon } from "lucide-react";

export type Tool = "templates" | "story" | "backgrounds" | "world" | "elements" | "characters" | "subtitles" | "lyrics" | "audio" | "export";

// Ordered the way a video gets made: start, script, look, sound, export.
export const TOOLS: { id: Tool; icon: LucideIcon; label: string }[] = [
  { id: "templates", icon: SparklesIcon, label: "Shuru" },
  { id: "story", icon: ScrollTextIcon, label: "Script" },
  { id: "characters", icon: UsersIcon, label: "Characters" },
  { id: "backgrounds", icon: ImageIcon, label: "Background" },
  { id: "world", icon: BoxIcon, label: "3D Set" },
  { id: "elements", icon: TypeIcon, label: "Text" },
  { id: "audio", icon: MicIcon, label: "Awaaz" },
  { id: "lyrics", icon: MusicIcon, label: "Gaana" },
  { id: "subtitles", icon: CaptionsIcon, label: "Captions" },
  { id: "export", icon: DownloadIcon, label: "Export" },
];

/** On phones the panel sits below the preview, so bring it into view after a tool is tapped. */
function showPanel() {
  if (window.innerWidth >= 1024) return;
  setTimeout(() => {
    const panel = document.getElementById("tool-panel"), preview = document.getElementById("preview-box");
    if (!panel) return;
    const pinned = preview && getComputedStyle(preview).position === "sticky" ? preview.offsetHeight + 8 : 8;
    window.scrollTo({ top: window.scrollY + panel.getBoundingClientRect().top - pinned, behavior: "smooth" });
  }, 150);
}

/** Canva-style tool rail: a vertical bar on desktop, a bottom bar on phones. */
export default function ToolRail({ tab, setTab }: { tab: Tool; setTab: (t: Tool) => void }) {
  return (
    <nav aria-label="Tools" className="fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-white/10 bg-[#0a0814]/92 px-2 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] backdrop-blur-xl lg:static lg:z-auto lg:flex-col lg:overflow-visible lg:rounded-3xl lg:border lg:bg-[rgba(19,16,31,.78)] lg:p-2 lg:sticky lg:top-3">
      {TOOLS.map((t) => {
        const on = tab === t.id;
        return (
          <button key={t.id} type="button" onClick={() => { setTab(t.id); showPanel(); }} aria-current={on ? "page" : undefined}
            data-stage={t.id}
            className={`${["story", "characters", "audio", "export"].includes(t.id) ? "lg:mt-2 lg:shadow-[0_-5px_0_-4px_rgba(255,255,255,.18)]" : ""} group flex min-w-[66px] shrink-0 flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[10px] font-semibold tracking-tight transition lg:min-w-0 lg:text-[9.5px] ${on ? "bg-violet-600 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}>
            <t.icon aria-hidden size={20} strokeWidth={1.8} />{t.label}
          </button>
        );
      })}
    </nav>
  );
}
