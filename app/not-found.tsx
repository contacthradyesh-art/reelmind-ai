import Link from "next/link";
export default function NotFound() {
  return (
    <main className="site-bg relative grid min-h-screen place-items-center overflow-hidden px-6 text-center">
      <div className="aurora"><i /><i /><i /></div>
      <div className="relative z-10">
        <p className="gradient-text text-[8rem] font-black leading-none sm:text-[11rem]">404</p>
        <h1 className="mt-2 text-2xl font-black sm:text-3xl">This scene is not in the timeline</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-zinc-400">The page you wanted does not exist or was moved. Let us get you back to creating.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="gradient-button rounded-2xl px-6 py-3.5 font-bold">Go home</Link>
          <Link href="/studio" className="btn-ghost inline-flex items-center justify-center gap-2 px-6 py-3.5 font-semibold">My projects</Link>
        </div>
      </div>
    </main>
  );
}
