import {
  deleteWorkspaceProject,
  listWorkspaceProjects,
  loadWorkspaceProject,
  saveWorkspaceProject
} from "../workspace/project-library";

export type StoredEditorProject = {
  scenes: unknown[];
  activeSceneId: string;
  activeLayerId: string;
  aspect: "9:16" | "4:5" | "1:1" | "3:4" | "2:3" | "3:2" | "16:9";
  musicUrl: string;
  musicName: string;
  savedAt: number;
  id?: string;
  name?: string;
  brandKit?: EditorBrandKit;
};

export type SavedEditorProject = StoredEditorProject & { id: string; name: string };
export type SavedEditorProjectSummary = { id: string; name: string; savedAt: number };
export type EditorBrandKit = { name: string; colors: string[]; fontFamily: string };

const DB_NAME = "reelmind-ai-projects";
const STORE_NAME = "projects";
const SAVED_STORE_NAME = "savedProjects";
const SETTINGS_STORE_NAME = "settings";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
      if (!request.result.objectStoreNames.contains(SAVED_STORE_NAME)) {
        request.result.createObjectStore(SAVED_STORE_NAME, { keyPath: "id" });
      }
      if (!request.result.objectStoreNames.contains(SETTINGS_STORE_NAME)) {
        request.result.createObjectStore(SETTINGS_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open draft storage."));
  });
}

export async function loadEditorProject(): Promise<StoredEditorProject | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get("active") as IDBRequest<StoredEditorProject | undefined>;
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not restore draft."));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not restore draft.")); };
  });
}

export async function saveEditorProject(project: StoredEditorProject): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(project, "active");
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not save draft.")); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error("Draft save was interrupted.")); };
  });
}

export async function listSavedEditorProjects(): Promise<SavedEditorProjectSummary[]> {
  const db = await openDatabase();
  const legacyProjects = await new Promise<SavedEditorProject[]>((resolve, reject) => {
    const transaction = db.transaction(SAVED_STORE_NAME, "readonly");
    const request = transaction.objectStore(SAVED_STORE_NAME).getAll() as IDBRequest<SavedEditorProject[]>;
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not migrate saved projects."));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not migrate saved projects.")); };
  });
  await Promise.all(legacyProjects.map((project) => saveWorkspaceProject({
    id: project.id,
    name: project.name,
    studio: "design",
    updatedAt: project.savedAt,
    payload: project
  })));
  const projects = await listWorkspaceProjects();
  return projects.filter((project) => project.studio === "design").map((project) => ({
    id: project.id,
    name: project.name,
    savedAt: project.updatedAt
  }));
}

export async function saveNamedEditorProject(project: SavedEditorProject): Promise<void> {
  await saveWorkspaceProject({
    id: project.id,
    name: project.name,
    studio: "design",
    updatedAt: project.savedAt,
    payload: project
  });
}

export async function loadNamedEditorProject(id: string): Promise<SavedEditorProject | undefined> {
  const record = await loadWorkspaceProject(id);
  if (!record || record.studio !== "design" || typeof record.payload !== "object" || record.payload === null) return undefined;
  return { ...(record.payload as StoredEditorProject), id: record.id, name: record.name };
}

export async function deleteNamedEditorProject(id: string): Promise<void> {
  await deleteWorkspaceProject(id);
}

export async function loadEditorBrandKit(): Promise<EditorBrandKit | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SETTINGS_STORE_NAME, "readonly");
    const request = transaction.objectStore(SETTINGS_STORE_NAME).get("brand-kit") as IDBRequest<EditorBrandKit | undefined>;
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not restore brand kit."));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not restore brand kit.")); };
  });
}

export async function saveEditorBrandKit(brandKit: EditorBrandKit): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SETTINGS_STORE_NAME, "readwrite");
    transaction.objectStore(SETTINGS_STORE_NAME).put(brandKit, "brand-kit");
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not save brand kit.")); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error("Brand kit save was interrupted.")); };
  });
}

export function fileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read file."));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}
