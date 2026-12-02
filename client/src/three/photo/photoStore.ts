// I4 PHOTO MODE: the last PHOTO_KEEP snapshots on this device (IndexedDB). Every call is wrapped: without IndexedDB (private window,
// blocked storage, a test) the list lives in memory for the session and the game works the same. Nothing is uploaded.
import { keepSnapshots } from '@pixel-hotel/shared';

export interface Snapshot {
  /** The time it was taken (ms): the key, newest = biggest. */
  id: number;
  blob: Blob;
  w: number;
  h: number;
  /** The caption card was drawn on it. */
  caption: boolean;
}

const DB = 'pocketbarrel-photos';
const STORE = 'shots';

export interface PhotoStore {
  /** Newest first. */
  list(): Promise<Snapshot[]>;
  /** Adds one, drops the oldest past the limit. */
  add(s: Snapshot): Promise<void>;
  remove(id: number): Promise<void>;
  /** True while the list is only in memory (no IndexedDB). */
  readonly memoryOnly: boolean;
}

const wrap = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });

function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
    req.onblocked = () => rej(new Error('blocked'));
  });
}

export function createPhotoStore(keep?: number): PhotoStore {
  let mem: Snapshot[] = [];
  let db: Promise<IDBDatabase | null> | null = null;
  let memoryOnly = false;
  const open = (): Promise<IDBDatabase | null> => {
    db ??= (async () => {
      try {
        if (typeof indexedDB === 'undefined') throw new Error('no indexedDB');
        return await openDb();
      } catch {
        memoryOnly = true;
        return null;
      }
    })();
    return db;
  };
  const store = (d: IDBDatabase, mode: IDBTransactionMode): IDBObjectStore => d.transaction(STORE, mode).objectStore(STORE);

  const list = async (): Promise<Snapshot[]> => {
    const d = await open();
    if (d) {
      try {
        const all = (await wrap(store(d, 'readonly').getAll())) as Snapshot[];
        return all.sort((a, b) => b.id - a.id);
      } catch {
        memoryOnly = true;
      }
    }
    return [...mem];
  };
  return {
    list,
    async add(s) {
      const d = await open();
      if (d && !memoryOnly) {
        try {
          const cur = (await wrap(store(d, 'readonly').getAll())) as Snapshot[];
          const { dropped } = keepSnapshots(cur, s, keep);
          await wrap(store(d, 'readwrite').put(s));
          for (const id of dropped) await wrap(store(d, 'readwrite').delete(id));
          return;
        } catch {
          memoryOnly = true;
        }
      }
      mem = keepSnapshots(mem, s, keep).list;
    },
    async remove(id) {
      const d = await open();
      if (d && !memoryOnly) {
        try {
          await wrap(store(d, 'readwrite').delete(id));
        } catch {
          memoryOnly = true;
        }
      }
      mem = mem.filter((s) => s.id !== id);
    },
    get memoryOnly() {
      return memoryOnly;
    },
  };
}
