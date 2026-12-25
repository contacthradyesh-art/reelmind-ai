/* User-imported 3D characters (GLB / FBX) with their own or Mixamo animations. Files stay on this device (IndexedDB). */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export type ModelFile = { name: string; buf: ArrayBuffer };
export type ModelRecord = { model: ModelFile; anims: ModelFile[]; flip?: boolean };
type State = { t: number; pose: string; talking: boolean; mouth: number };
export type Imported = { root: THREE.Group; clips: string[]; update: (st: State) => void };

export const imported = new Map<string, Imported>();
const HEIGHT = 3.1; // same height as the built-in toon characters

async function parse(f: ModelFile): Promise<{ obj: THREE.Object3D; clips: THREE.AnimationClip[] }> {
  if (/\.fbx$/i.test(f.name)) { const o = new FBXLoader().parse(f.buf, ""); return { obj: o, clips: o.animations }; }
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  const g = await l.parseAsync(f.buf, ""); return { obj: g.scene, clips: g.animations };
}

async function build(rec: ModelRecord): Promise<Imported> {
  const { obj, clips } = await parse(rec.model);
  const all = [...clips];
  for (const a of rec.anims) {
    const r = await parse(a), label = a.name.replace(/\.\w+$/, "");
    r.clips.forEach((c, i) => { c.name = i ? `${label} ${i}` : label; all.push(c); });
  }
  // Rotation tracks only: keeps the character on its mark and works across different file units.
  const usable = all.map((c) => new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((tr) => tr.name.endsWith(".quaternion")))).filter((c) => c.tracks.length);
  const morphs: { list: number[]; i: number }[] = [];
  obj.traverse((o) => {
    o.frustumCulled = false;
    const m = o as THREE.Mesh, dict = m.morphTargetDictionary;
    const key = dict && Object.keys(dict).find((k) => /mouthopen|jawopen|viseme_aa/i.test(k));
    if (dict && key && m.morphTargetInfluences) morphs.push({ list: m.morphTargetInfluences, i: dict[key] });
  });
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), h = box.max.y - box.min.y;
  if (!(h > 0)) throw new Error("Is file me character nahi mila.");
  const k = HEIGHT / h, c = box.getCenter(new THREE.Vector3());
  const fit = new THREE.Group(); fit.add(obj); fit.scale.setScalar(k); fit.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  const turn = new THREE.Group(); turn.add(fit); turn.rotation.y = rec.flip ? Math.PI : 0;
  const root = new THREE.Group(); root.add(turn);
  const mixer = new THREE.AnimationMixer(obj);
  const pick = (re: RegExp) => usable.find((x) => re.test(x.name));
  const idle = pick(/idle|breath|stand/i) ?? usable[0];
  let current: THREE.AnimationAction | null = null;
  return {
    root, clips: usable.map((x) => x.name),
    update: (st) => {
      const clip = st.pose === "walking" || st.pose === "running" ? pick(st.pose === "running" ? /run/i : /walk/i) ?? idle : st.talking ? pick(/talk|speak|gestur|explain/i) ?? idle : pick(new RegExp(st.pose, "i")) ?? idle;
      if (clip) {
        const next = mixer.clipAction(clip);
        if (next !== current) { current?.stop(); next.play(); current = next; }
        mixer.setTime(st.t % Math.max(0.1, clip.duration));
      }
      for (const m of morphs) m.list[m.i] = st.talking ? st.mouth : 0;
    },
  };
}

function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    const open = indexedDB.open("reelmind-models", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("m");
    open.onerror = () => rej(open.error);
    open.onsuccess = () => { const tx = open.result.transaction("m", mode), r = run(tx.objectStore("m")); tx.oncomplete = () => { res(r.result); open.result.close(); }; tx.onerror = () => rej(tx.error); };
  });
}
export const readModel = (id: string) => store<ModelRecord | undefined>("readonly", (s) => s.get(id));
export async function saveModel(id: string, rec: ModelRecord) {
  const m = await build(rec); // parse first, so a broken file is never saved
  await store("readwrite", (s) => s.put(rec, id)); imported.set(id, m); return m;
}
export async function removeModel(id: string) { await store("readwrite", (s) => s.delete(id)); imported.delete(id); }
export async function restoreModels(ids: string[]) {
  let n = 0;
  for (const id of ids) { if (imported.has(id)) continue; try { const rec = await readModel(id); if (rec) { imported.set(id, await build(rec)); n++; } } catch { /* unreadable: fall back to the built-in character */ } }
  return n;
}
