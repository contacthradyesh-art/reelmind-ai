"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import StudioSwitcher from "../../components/StudioSwitcher";
import { deleteWorkspaceProject, listWorkspaceProjects, type WorkspaceProjectSummary, type WorkspaceStudio } from "../../lib/workspace/project-library";

const studioLinks: Record<WorkspaceStudio, string> = {
  design: "/editor",
  shorts: "/shorts-studio",
  anime: "/anime-studio"
};
const studioNames: Record<WorkspaceStudio, string> = {
  design: "Design Studio",
  shorts: "2D Shorts Studio",
  anime: "Anime Story Studio"
};

const studios: Array<{ id: WorkspaceStudio; title: string; description: string; action: string }> = [
  { id: "design", title: "Design Studio", description: "Templates, text and photo layers, stickers, layouts, brand kit and MP4 export.", action: "Create a design" },
  { id: "shorts", title: "2D Shorts Studio", description: "Scripted scenes, animated characters, captions, audio and WebM export.", action: "Create a short" },
  { id: "anime", title: "Anime Story Studio", description: "Storyboards, character references, dialogue audio and vertical video drafts.", action: "Create a story" }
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

  return (
    <main className="site-bg min-h-screen px-4 pb-16 text-white sm:px-6">
      <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 py-5">
        <Link href="/" className="font-bold">ReelMind <span className="gradient-text">Creative Studio</span></Link>
        <StudioSwitcher active="workspace" />
      </header>
      <section className="mx-auto max-w-7xl">
        <p className="text-xs font-bold uppercase tracking-[.25em] text-fuchsia-300">Personal workspace · Saved on this device</p>
        <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-6xl">Make something <span className="gradient-text">beautiful.</span></h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">Choose a studio to start. Your projects stay in this browser; export a backup from each studio before clearing browser data or switching devices.</p>
      </section>
      <section className="mx-auto mt-8 grid max-w-7xl gap-4 md:grid-cols-3">
        {studios.map((studio) => (
          <article key={studio.id} className="glass flex flex-col rounded-3xl p-6">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-fuchsia-300">{studioNames[studio.id]}</p>
            <h2 className="mt-3 text-2xl font-black">{studio.title}</h2>
            <p className="mt-2 flex-1 text-sm leading-6 text-zinc-400">{studio.description}</p>
            <Link href={studioLinks[studio.id]} className="gradient-button mt-5 rounded-xl px-4 py-3 text-center text-sm font-bold">{studio.action} →</Link>
          </article>
        ))}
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
                <Link href={`${studioLinks[project.studio]}?project=${encodeURIComponent(project.id)}`} className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{project.name}</span>
                  <span className="mt-1 block text-xs text-fuchsia-200">{studioNames[project.studio]}</span>
                  <span className="mt-1 block text-[10px] text-zinc-500">Updated {new Date(project.updatedAt).toLocaleString()}</span>
                </Link>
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
