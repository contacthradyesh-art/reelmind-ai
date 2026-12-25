"use client";
import { useEffect, useRef } from "react";
import type { Tool } from "./ToolRail";

const STEPS: { name: string; tabs: Tool[] }[] = [
  { name: "Shuru", tabs: ["templates"] },
  { name: "Script", tabs: ["story"] },
  { name: "Look", tabs: ["backgrounds", "world", "characters", "elements"] },
  { name: "Awaaz", tabs: ["audio", "lyrics", "subtitles"] },
  { name: "Export", tabs: ["export"] },
];

const HELP: Record<Tool, { title: string; text: string; next?: Tool; nextLabel?: string }> = {
  templates: { title: "Video shuru karo", text: "Topic likho aur “Poori video banao” dabao. Ya koi template chuno. Baad me sab badal sakte ho.", next: "story", nextLabel: "Script dekho" },
  story: { title: "Har scene me kya bola jayega", text: "Video ke neeche se scene chuno, phir uska dialogue, speaker aur time badlo.", next: "backgrounds", nextLabel: "Look sajao" },
  backgrounds: { title: "Peeche ki tasveer", text: "Jo background dabaoge, wo chune hue scene par lagega. 3D jagah chahiye to 3D Set tab kholo.", next: "characters", nextLabel: "Characters chuno" },
  world: { title: "3D jagah aur camera", text: "Set chuno, phir din/raat, camera aur chaal. Play dabakar asar dekho.", next: "characters", nextLabel: "Characters chuno" },
  characters: { title: "Kaun dikhega", text: "Character chuno, uske kapde aur baal badlo, aur use scene ka speaker banao.", next: "audio", nextLabel: "Awaaz jodo" },
  elements: { title: "Text aur sticker", text: "Jodne ke baad video par hi ungli ya mouse se khiskao, chhota-bada karo.", next: "audio", nextLabel: "Awaaz jodo" },
  audio: { title: "Voice, music aur sound effects", text: "Har scene ki voice record, upload ya AI se banao. Music aur sound effects bhi yahin hain.", next: "subtitles", nextLabel: "Captions set karo" },
  lyrics: { title: "Gaane wali video", text: "Gaana lagao, lyrics likho ya auto banao, phir Smart Sync se timing milao.", next: "subtitles", nextLabel: "Captions set karo" },
  subtitles: { title: "Screen par likhe shabd", text: "Style chuno. Caption ko video par khiskakar jagah badal sakte ho.", next: "export", nextLabel: "Video download karo" },
  export: { title: "Video download karo", text: "Pehle ek baar Play karke dekho. Export ke time ye tab khula rakho; video jitni lambi, utna time lagega." },
};

/** Tells the person where they are, what this panel does and what to do next. */
export default function StudioGuide({ tab, setTab, voiced, total }: { tab: Tool; setTab: (t: Tool) => void; voiced: number; total: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.parentElement?.scrollTo({ top: 0 }); }, [tab]);
  const help = HELP[tab];
  return (
    <div ref={ref} className="mb-4 space-y-3 border-b border-white/10 pb-4">
      <nav aria-label="Video banane ke steps" className="grid grid-cols-5 gap-1">
        {STEPS.map((s, i) => {
          const on = s.tabs.includes(tab);
          return (
            <button key={s.name} type="button" onClick={() => setTab(s.tabs[0])} aria-current={on ? "step" : undefined}
              className={`border-t-4 pt-1.5 whitespace-nowrap text-[10px] font-bold ${on ? "border-fuchsia-400 text-white" : "border-white/15 text-zinc-400 hover:text-white"}`}>
              <span className="block opacity-60">{i + 1}</span>{s.name}
            </button>
          );
        })}
      </nav>
      <div>
        <h2 className="text-base font-extrabold">{help.title}</h2>
        <p className="mt-1 text-xs leading-5 text-zinc-300">{help.text}</p>
        {(tab === "audio" || tab === "export") && <p className={`mt-1 text-xs font-semibold ${voiced < total ? "text-amber-200" : "text-emerald-300"}`}>Voice: {total} me se {voiced} scenes me lag chuki hai.</p>}
      </div>
      {help.next && <button type="button" onClick={() => setTab(help.next!)} className="w-full rounded-xl border border-fuchsia-400/50 py-2 text-xs font-bold hover:bg-fuchsia-500/15">Aage: {help.nextLabel}</button>}
    </div>
  );
}
