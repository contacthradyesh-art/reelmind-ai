"use client";

import Link from "next/link";

type Studio = "workspace" | "design" | "shorts";

const studios: Array<{ id: Studio; label: string; href: string; icon: string }> = [
  { id: "workspace", label: "Workspace", href: "/studio", icon: "🗂" },
  { id: "design", label: "Design", href: "/editor", icon: "🎨" },
  { id: "shorts", label: "2D Shorts", href: "/shorts-studio", icon: "🎬" }
];

export default function StudioSwitcher({ active }: { active: Studio }) {
  return (
    <nav aria-label="Creative studios" className="flex items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-black/20 p-1 backdrop-blur">
      {studios.map((studio) => (
        <Link
          key={studio.id}
          href={studio.href}
          aria-current={active === studio.id ? "page" : undefined}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[10px] font-semibold transition sm:text-xs ${
            active === studio.id ? "bg-gradient-to-r from-violet-600/60 to-fuchsia-600/60 text-white shadow-[0_4px_18px_rgba(168,85,247,.35)]" : "text-zinc-400 hover:bg-white/5 hover:text-white"
          }`}
        >
          <span aria-hidden className="text-[13px] leading-none">{studio.icon}</span>{studio.label}
        </Link>
      ))}
    </nav>
  );
}
