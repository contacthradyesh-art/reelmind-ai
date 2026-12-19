"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="site-bg grid min-h-screen place-items-center px-6 text-center">
      <div>
        <p className="text-5xl">😵</p>
        <h1 className="mt-4 text-2xl font-black sm:text-3xl">Something went wrong</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-zinc-400">Do not worry, your saved projects are safe on this device. Try again.</p>
        <div className="mt-7 flex justify-center gap-3">
          <button onClick={reset} className="gradient-button rounded-2xl px-6 py-3.5 font-bold">Try again</button>
          <Link href="/" className="btn-ghost inline-flex items-center justify-center gap-2 px-6 py-3.5 font-semibold">Home</Link>
        </div>
      </div>
    </main>
  );
}
