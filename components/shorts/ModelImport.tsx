"use client";
import { useState } from "react";
import { imported, readModel, removeModel, saveModel, type ModelRecord } from "../../lib/shorts/model3d";

/** Lets a character use an uploaded 3D model and animation files. */
export default function ModelImport({ charId, name, onChange }: { charId: string; name: string; onChange: (has: boolean) => void }) {
  const [msg, setMsg] = useState("");
  const has = imported.get(charId);
  const save = async (make: () => Promise<ModelRecord>) => {
    setMsg("Load ho raha hai…");
    try { const m = await saveModel(charId, await make()); setMsg(`Lag gaya. Animations: ${m.clips.join(", ") || "koi nahi (model khada rahega)"}`); onChange(true); }
    catch (e) { setMsg(`File load nahi hui. GLB ya FBX (bina Draco compression) try karo. ${e instanceof Error ? e.message : ""}`); }
  };
  const file = async (f: File) => ({ name: f.name, buf: await f.arrayBuffer() });
  const pick = "block cursor-pointer rounded-xl border border-white/15 px-3 py-2.5 text-center text-xs font-bold hover:bg-white/5";
  return (
    <div className="mb-4 rounded-2xl border border-white/10 bg-black/20 p-4">
      <p className="text-sm font-bold">Apna 3D character ({name})</p>
      <p className="mb-3 mt-1 text-[11px] leading-5 text-zinc-400">1. Character ki GLB ya FBX file lagao. 2. mixamo.com se Idle, Talking aur Walking animation download karke jodo. File ke naam me Idle, Talk, Walk hona chahiye.</p>
      <label className={pick}>{has ? "Character file badlo" : "1. Character file lagao"}
        <input type="file" accept=".glb,.fbx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void save(async () => ({ model: await file(f), anims: [] })); }} />
      </label>
      {has && (<div className="mt-2 space-y-2">
        <label className={pick}>2. Animation files jodo
          <input type="file" accept=".glb,.fbx" multiple className="hidden" onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ""; if (fs.length) void save(async () => { const r = (await readModel(charId))!; return { ...r, anims: [...r.anims, ...(await Promise.all(fs.map(file)))] }; }); }} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={pick} onClick={() => void save(async () => { const r = (await readModel(charId))!; return { ...r, flip: !r.flip }; })}>Peeth dikh rahi? Ghumao</button>
          <button type="button" className={pick} onClick={() => void removeModel(charId).then(() => { setMsg("Hata diya."); onChange(false); })}>Model hatao</button>
        </div>
      </div>)}
      {msg && <p role="status" className="mt-2 text-[11px] leading-5 text-amber-100">{msg}</p>}
    </div>
  );
}
