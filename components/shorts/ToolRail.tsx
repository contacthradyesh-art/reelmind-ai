"use client";

export type Tool = "templates" | "story" | "backgrounds" | "world" | "elements" | "characters" | "subtitles" | "lyrics" | "audio" | "export";

export const TOOLS: { id: Tool; icon: string; label: string }[] = [
  { id: "templates", icon: "🧩", label: "Templates" },
  { id: "story", icon: "📖", label: "Script" },
  { id: "backgrounds", icon: "🖼", label: "Backgrounds" },
  { id: "world", icon: "🏠", label: "3D Set" },
  { id: "elements", icon: "🔤", label: "Text" },
  { id: "characters", icon: "🧑‍🎨", label: "Characters" },
  { id: "subtitles", icon: "💬", label: "Captions" },
  { id: "lyrics", icon: "🎵", label: "Lyrics" },
  { id: "audio", icon: "🎙", label: "Audio" },
  { id: "export", icon: "📤", label: "Export" },
];

/** Canva-style tool rail: a vertical bar on desktop, a bottom bar on phones. */
export default function ToolRail({ tab, setTab }: { tab: Tool; setTab: (t: Tool) => void }) {
  return (
    <nav aria-label="Tools" className="fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-white/10 bg-[#0a0814]/92 px-2 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] backdrop-blur-xl lg:static lg:z-auto lg:flex-col lg:overflow-visible lg:rounded-3xl lg:border lg:bg-[rgba(19,16,31,.78)] lg:p-2 lg:sticky lg:top-3">
      {TOOLS.map((t) => {
        const on = tab === t.id;
        return (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-current={on ? "page" : undefined}
            className={`group flex min-w-[66px] shrink-0 flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[10px] font-semibold tracking-tight transition lg:min-w-0 lg:text-[9.5px] ${on ? "bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-[0_6px_22px_rgba(168,85,247,.4)]" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}>
            <span aria-hidden className="text-xl leading-none transition group-hover:scale-110">{t.icon}</span>{t.label}
          </button>
        );
      })}
    </nav>
  );
}
