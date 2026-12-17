export type WorkspaceStudio = "design" | "shorts";
export type ArchivedWorkspaceStudio = "anime";
export type WorkspaceProjectStudio = WorkspaceStudio | ArchivedWorkspaceStudio;
export type WorkspaceProjectSummary = { id: string; name: string; studio: WorkspaceProjectStudio; updatedAt: number };
export type WorkspaceProjectRecord = WorkspaceProjectSummary & { payload: unknown };

const DATABASE = "reelmind-local-workspace";
const VERSION = 1;
const PROJECTS = "projects";
const PAYLOADS = "payloads";

function openWorkspaceDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(PROJECTS)) {
        request.result.createObjectStore(PROJECTS, { keyPath: "id" });
      }
      if (!request.result.objectStoreNames.contains(PAYLOADS)) {
        request.result.createObjectStore(PAYLOADS, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the local workspace."));
  });
}

export async function listWorkspaceProjects(): Promise<WorkspaceProjectSummary[]> {
  const db = await openWorkspaceDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(PROJECTS, "readonly");
    const request = transaction.objectStore(PROJECTS).getAll() as IDBRequest<WorkspaceProjectSummary[]>;
    request.onsuccess = () => resolve(request.result.sort((a, b) => b.updatedAt - a.updatedAt));
    request.onerror = () => reject(request.error ?? new Error("Could not list local projects."));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not list local projects.")); };
  });
}

export async function saveWorkspaceProject(record: WorkspaceProjectRecord): Promise<void> {
  const db = await openWorkspaceDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([PROJECTS, PAYLOADS], "readwrite");
    transaction.objectStore(PROJECTS).put({
      id: record.id,
      name: record.name,
      studio: record.studio,
      updatedAt: record.updatedAt
    } satisfies WorkspaceProjectSummary);
    transaction.objectStore(PAYLOADS).put({ id: record.id, payload: record.payload });
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not save local project.")); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error("Local project save was interrupted.")); };
  });
}

export async function loadWorkspaceProject(id: string): Promise<WorkspaceProjectRecord | undefined> {
  const db = await openWorkspaceDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([PROJECTS, PAYLOADS], "readonly");
    const metadataRequest = transaction.objectStore(PROJECTS).get(id) as IDBRequest<WorkspaceProjectSummary | undefined>;
    const payloadRequest = transaction.objectStore(PAYLOADS).get(id) as IDBRequest<{ id: string; payload: unknown } | undefined>;
    let metadata: WorkspaceProjectSummary | undefined;
    let payload: unknown;
    let metadataReady = false;
    let payloadReady = false;
    const settle = () => {
      if (metadataReady && payloadReady) {
        resolve(metadata && payloadRequest.result ? { ...metadata, payload } : undefined);
      }
    };
    metadataRequest.onsuccess = () => { metadata = metadataRequest.result; metadataReady = true; settle(); };
    payloadRequest.onsuccess = () => { payload = payloadRequest.result?.payload; payloadReady = true; settle(); };
    metadataRequest.onerror = () => reject(metadataRequest.error ?? new Error("Could not open local project."));
    payloadRequest.onerror = () => reject(payloadRequest.error ?? new Error("Could not open local project data."));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not open local project.")); };
  });
}

export async function deleteWorkspaceProject(id: string): Promise<void> {
  const db = await openWorkspaceDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([PROJECTS, PAYLOADS], "readwrite");
    transaction.objectStore(PROJECTS).delete(id);
    transaction.objectStore(PAYLOADS).delete(id);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("Could not delete local project.")); };
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error("Local project delete was interrupted.")); };
  });
}
