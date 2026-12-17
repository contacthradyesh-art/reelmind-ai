"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import StudioSwitcher from "../../components/StudioSwitcher";
import { deleteWorkspaceProject, listWorkspaceProjects, loadWorkspaceProject, type WorkspaceProjectSummary, type WorkspaceProjectStudio, type WorkspaceStudio } from "../../lib/workspace/project-library";

const studioLinks: Record<WorkspaceStudio, string> = {
  design: "/editor",
  shorts: "/shorts-studio"
};
const studioNames: Record<WorkspaceProjectStudio, string> = {
  design: "Design Studio",
  shorts: "2D Shorts Studio",
  anime: "Archived project"
};

const designFormats = [
  { title: "Social post", detail: "4:5 · Instagram & Facebook", size: "4:5", category: "Social" },
  { title: "Story", detail: "9:16 · Reels & stories", size: "9:16", category: "Story" },
  { title: "Poster", detail: "2:3 · Print & events", size: "2:3", category: "Events" },
  { title: "Presentation", detail: "16:9 · Slides & thumbnails", size: "16:9", category: "Creator" }
];

export default function StudioPage() {
  const [projects, setProjects] = useState<WorkspaceProjectSummary[]>([]);
  const [status, setStatus] = useState("Loading projects saved on this device…");

  const refreshProjects = async () => {
    try {
      const saved = await listWorkspaceProjects();
      setProjects(saved);
      setStatus(saved.length ? "Your local creative projects are ready." : "No saved projects yet. Start in any studio and save a project.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not read local projects.");
    }
  };

  useEffect(() => { void refreshProjects(); }, []);

  const removeProject = async (project: WorkspaceProjectSummary) => {
    if (!window.confirm(`Delete "${project.name}" from this device?`)) return;
    try {
      await deleteWorkspaceProject(project.id);
      await refreshProjects();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not delete this project.");
    }
  };

  const downloadArchivedProject = async (project: WorkspaceProjectSummary) => {
    try {
      const record = await loadWorkspaceProject(project.id);
      if (!record) throw new Error("Archived project data could not be found.");
      const backup = new Blob([JSON.stringify({ format: "reelmind-archived-project", version: 1, name: project.name, payload: record.payload }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(backup);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${project.name.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase() || "archived-project"}.json`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(`Downloaded archive for "${project.name}".`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not download archived project.");
    }
  };

  return (
    <main className="site-bg min-h-screen px-4 pb-16 text-white sm:px-6">
      <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 py-5">
        <Link href="/" className="font-bold">ReelMind <span className="gradient-text">Creative Studio</span></Link>
        <StudioSwitcher active="workspace" />
      </header>
      <section className="mx-auto max-w-7xl">
        <p className="text-xs font-bold uppercase tracking-[.25em] text-fuchsia-300">Your workspace · Saved on this device</p>
        <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-6xl">What would you like to <span className="gradient-text">make?</span></h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">Pick a ready-made size to start designing, or continue a project below. Your work saves in this browser.</p>
      </section>
      <section className="mx-auto mt-8 max-w-7xl">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Start a design</h2>
          <Link href="/editor?start=blank" className="text-sm font-semibold text-fuchsia-200 hover:text-white">Blank page →</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {designFormats.map((format) => (
            <Link key={format.title} href={`/editor?size=${encodeURIComponent(format.size)}&category=${encodeURIComponent(format.category)}`} className="glass group rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-fuchsia-300/40">
              <span className="grid aspect-[4/3] place-items-center rounded-xl bg-gradient-to-br from-violet-950 via-fuchsia-900 to-rose-700 text-3xl font-black text-white/90">{format.size}</span>
              <b className="mt-3 block">{format.title}</b>
              <span className="mt-1 block text-xs text-zinc-400">{format.detail}</span>
            </Link>
          ))}
        </div>
      </section>
      <section className="mx-auto mt-7 grid max-w-7xl gap-3 sm:grid-cols-2">
        <Link href="/shorts-studio" className="glass flex items-center justify-between gap-4 rounded-2xl p-5 transition hover:border-pink-300/40">
          <span><b className="block">Make an animated short</b><span className="mt-1 block text-xs text-zinc-400">Create a story with characters, voice and captions.</span></span><span className="text-xl text-pink-200">→</span>
        </Link>
        <Link href="/editor" className="glass flex items-center justify-between gap-4 rounded-2xl p-5 transition hover:border-fuchsia-300/40">
          <span><b className="block">See all templates</b><span className="mt-1 block text-xs text-zinc-400">Search designs and browse by category.</span></span><span className="text-xl text-fuchsia-200">→</span>
        </Link>
      </section>
      <section className="mx-auto mt-10 max-w-7xl">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div><h2 className="text-2xl font-black">Your projects</h2><p className="mt-1 text-xs text-zinc-500">Projects saved from any studio appear here.</p></div>
          <span className="text-xs text-zinc-500">{projects.length} saved locally</span>
        </div>
        {projects.length === 0 ? <p className="glass rounded-2xl p-6 text-sm text-zinc-400">{status}</p> : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <article key={project.id} className="glass flex items-center gap-3 rounded-2xl p-4">
                {project.studio === "anime" ? (
                  <div className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{project.name}</span>
                    <span className="mt-1 block text-xs text-amber-200">{studioNames[project.studio]} · editing has been removed</span>
                    <span className="mt-1 block text-[10px] text-zinc-500">Updated {new Date(project.updatedAt).toLocaleString()} · download a copy or delete</span>
                    <button onClick={() => void downloadArchivedProject(project)} className="mt-2 rounded-lg border border-white/10 px-3 py-1.5 text-xs hover:bg-white/5">Download archive</button>
                  </div>
                ) : (
                  <Link href={`${studioLinks[project.studio]}?project=${encodeURIComponent(project.id)}`} className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{project.name}</span>
                    <span className="mt-1 block text-xs text-fuchsia-200">{studioNames[project.studio]}</span>
                    <span className="mt-1 block text-[10px] text-zinc-500">Updated {new Date(project.updatedAt).toLocaleString()}</span>
                  </Link>
                )}
                <button onClick={() => void removeProject(project)} aria-label={`Delete ${project.name}`} className="rounded-lg border border-white/10 px-3 py-2 text-sm text-rose-300 hover:bg-rose-400/10">×</button>
              </article>
            ))}
          </div>
        )}
      </section>
      <p className="mx-auto mt-5 max-w-7xl text-xs text-zinc-500">{status}</p>
    </main>
  );
}
