"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

const links = [["#studios", "Studios"], ["#features", "Features"], ["#backgrounds", "Backgrounds"], ["#how", "How it works"]] as const;

export default function HomeNav() {
  const [solid, setSolid] = useState(false); const [open, setOpen] = useState(false);
  useEffect(() => { const on = () => setSolid(window.scrollY > 12); on(); window.addEventListener("scroll", on, { passive: true }); return () => window.removeEventListener("scroll", on); }, []);
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${solid || open ? "border-b border-white/10 bg-[#0a0814]/80 backdrop-blur-xl" : "border-b border-transparent"}`}>
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 md:px-8" aria-label="Main">
        <Link href="/" className="flex items-center gap-3 font-bold tracking-tight">
          <span className="grid h-10 w-10 place-items-center rounded-2xl gradient-button text-xl font-black">R</span>
          <span className="whitespace-nowrap text-base sm:text-lg">ReelMind <span className="gradient-text">AI</span></span>
        </Link>
        <div className="hidden items-center gap-7 text-sm text-zinc-300 md:flex">
          {links.map(([href, label]) => <a key={href} href={href} className="transition hover:text-white">{label}</a>)}
        </div>
        <div className="flex items-center gap-2">
          <Link href="/studio" className="btn-ghost hidden px-4 py-2.5 text-sm font-semibold sm:inline-flex">My projects</Link>
          <Link href="/shorts-studio" className="gradient-button whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold">Start creating</Link>
          <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 md:hidden">
            <span className="block h-0.5 w-4 bg-white before:absolute before:-translate-y-1.5 before:block before:h-0.5 before:w-4 before:bg-white after:absolute after:translate-y-1.5 after:block after:h-0.5 after:w-4 after:bg-white" />
          </button>
        </div>
      </nav>
      {open && (
        <div className="grid gap-1 border-t border-white/10 px-5 pb-5 pt-3 md:hidden">
          {links.map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 text-sm text-zinc-200 hover:bg-white/5">{label}</a>)}
          <Link href="/studio" className="rounded-xl px-3 py-3 text-sm text-zinc-200 hover:bg-white/5">My projects</Link>
        </div>
      )}
    </header>
  );
}
