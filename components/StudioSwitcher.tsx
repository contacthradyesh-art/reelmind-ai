"use client";

import Link from "next/link";

type Studio = "workspace" | "design" | "shorts" | "anime";

const studios: Array<{ id: Studio; label: string; href: string }> = [
  { id: "workspace", label: "Workspace", href: "/studio" },
  { id: "design", label: "Design", href: "/editor" },
  { id: "shorts", label: "2D Shorts", href: "/shorts-studio" },
  { id: "anime", label: "Anime Story", href: "/anime-studio" }
];

export default function StudioSwitcher({ active }: { active: Studio }) {
  return (
    <nav aria-label="Creative studios" className="flex items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-black/10 p-1">
      {studios.map((studio) => (
        <Link
          key={studio.id}
          href={studio.href}
          aria-current={active === studio.id ? "page" : undefined}
          className={`shrink-0 rounded-full px-3 py-2 text-[10px] font-semibold transition sm:text-xs ${
            active === studio.id ? "bg-fuchsia-500/20 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white"
          }`}
        >
          {studio.label}
        </Link>
      ))}
    </nav>
  );
}
