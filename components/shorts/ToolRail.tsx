"use client";
import { BoxIcon, CaptionsIcon, DownloadIcon, ImageIcon, MicIcon, MusicIcon, ScrollTextIcon, SparklesIcon, TypeIcon, UsersIcon, type LucideIcon } from "lucide-react";

export type Tool = "templates" | "story" | "backgrounds" | "world" | "elements" | "characters" | "subtitles" | "lyrics" | "audio" | "export";

export const TOOLS: { id: Tool; icon: LucideIcon; label: string }[] = [
  { id: "templates", icon: SparklesIcon, label: "Templates" },
  { id: "story", icon: ScrollTextIcon, label: "Script" },
  { id: "backgrounds", icon: ImageIcon, label: "Backgrounds" },
  { id: "world", icon: BoxIcon, label: "3D Set" },
  { id: "elements", icon: TypeIcon, label: "Text" },
  { id: "characters", icon: UsersIcon, label: "Characters" },
  { id: "subtitles", icon: CaptionsIcon, label: "Captions" },
  { id: "lyrics", icon: MusicIcon, label: "Lyrics" },
  { id: "audio", icon: MicIcon, label: "Audio" },
  { id: "export", icon: DownloadIcon, label: "Export" },
];

/** Canva-style tool rail: a vertical bar on desktop, a bottom bar on phones. */
export default function ToolRail({ tab, setTab }: { tab: Tool; setTab: (t: Tool) => void }) {
  return (
    <nav aria-label="Tools" className="fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-white/10 bg-[#0a0814]/92 px-2 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] backdrop-blur-xl lg:static lg:z-auto lg:flex-col lg:overflow-visible lg:rounded-3xl lg:border lg:bg-[rgba(19,16,31,.78)] lg:p-2 lg:sticky lg:top-3">
      {TOOLS.map((t) => {
        const on = tab === t.id;
        return (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-current={on ? "page" : undefined}
            className={`group flex min-w-[66px] shrink-0 flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[10px] font-semibold tracking-tight transition lg:min-w-0 lg:text-[9.5px] ${on ? "bg-violet-600 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}>
            <t.icon aria-hidden size={20} strokeWidth={1.8} />{t.label}
          </button>
        );
      })}
    </nav>
  );
}
