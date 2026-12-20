export type Generation = {
  id: string;
  text: string;
  mode: "tts" | "clone";
  createdAt: number;
  duration: number;
  elapsedSeconds: number;
  audio: Blob;
};

export const HISTORY_LIMIT = 20;
export const HISTORY_BYTES = 50 * 1024 * 1024;
const STORE = "generations";

function openHistory(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("khmervoice-history", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Close other KhmerVoice tabs to update local history."));
  });
}

async function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore, complete: (value: T) => void) => void) {
  const db = await openHistory();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      let result: T;
      tx.oncomplete = () => resolve(result);
      tx.onerror = tx.onabort = () => reject(tx.error ?? new Error("Local history could not be updated."));
      action(tx.objectStore(STORE), (value) => { result = value; });
    });
  } finally {
    db.close();
  }
}

const newest = (entries: Generation[]) => entries.sort((a, b) => b.createdAt - a.createdAt);

export function readHistory() {
  return transaction<Generation[]>("readonly", (store, done) => {
    store.getAll().onsuccess = (event) => done(newest((event.target as IDBRequest<Generation[]>).result));
  });
}

export function saveGeneration(entry: Generation) {
  if (entry.audio.size > HISTORY_BYTES) return Promise.reject(new Error("This clip exceeds the 50 MB history limit."));
  return transaction<Generation[]>("readwrite", (store, done) => {
    store.put(entry);
    store.getAll().onsuccess = (event) => {
      const entries = newest((event.target as IDBRequest<Generation[]>).result);
      let bytes = 0;
      const kept: Generation[] = [];
      for (const item of entries) {
        if (kept.length < HISTORY_LIMIT && bytes + item.audio.size <= HISTORY_BYTES) {
          kept.push(item);
          bytes += item.audio.size;
        } else store.delete(item.id);
      }
      done(kept);
    };
  });
}

export function deleteGeneration(id: string) {
  return transaction<void>("readwrite", (store, done) => { store.delete(id); done(); });
}

export function clearHistory() {
  return transaction<void>("readwrite", (store, done) => { store.clear(); done(); });
}
