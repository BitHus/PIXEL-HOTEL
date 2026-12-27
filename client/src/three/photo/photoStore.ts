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
  /** True while new photos stay in memory only (no IndexedDB, or it is full). */
  readonly memoryOnly: boolean;
}

const wrap = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });

/** A write counts once its transaction is through: a full device says so only then, after the request itself went well. */
const written = (os: IDBObjectStore, write: (os: IDBObjectStore) => void): Promise<void> =>
  new Promise((res, rej) => {
    const tx = os.transaction;
    tx.oncomplete = () => res();
    tx.onabort = tx.onerror = () => rej(tx.error);
    write(os);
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
        // What did not fit on the device stands between the stored ones, so an old one can be deleted to make room.
        return [...mem, ...all.filter((s) => !mem.some((m) => m.id === s.id))].sort((a, b) => b.id - a.id);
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
      if (d) {
        try {
          const cur = (await wrap(store(d, 'readonly').getAll())) as Snapshot[];
          const { dropped } = keepSnapshots(cur, s, keep);
          await written(store(d, 'readwrite'), (os) => void os.put(s));
          memoryOnly = false;
          for (const id of dropped) await written(store(d, 'readwrite'), (os) => void os.delete(id));
          return;
        } catch {
          memoryOnly = true;
        }
      }
      mem = keepSnapshots(mem, s, keep).list;
    },
    async remove(id) {
      const d = await open();
      if (d) {
        try {
          await written(store(d, 'readwrite'), (os) => void os.delete(id));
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
