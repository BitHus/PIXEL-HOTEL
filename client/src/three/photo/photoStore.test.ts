import { afterEach, describe, expect, it, vi } from 'vitest';
import { PHOTO_KEEP } from '@pixel-hotel/shared';
import { createPhotoStore, type Snapshot } from './photoStore.ts';

const snap = (id: number): Snapshot => ({ id, blob: new Blob(['x']), w: 2, h: 2, caption: false });

describe('photoStore without IndexedDB (memory fallback)', () => {
  it('keeps the newest 12, newest first', async () => {
    const s = createPhotoStore();
    for (let i = 1; i <= PHOTO_KEEP + 3; i++) await s.add(snap(i));
    const l = await s.list();
    expect(l).toHaveLength(PHOTO_KEEP);
    expect(l[0]!.id).toBe(PHOTO_KEEP + 3);
    expect(l.at(-1)!.id).toBe(4);
    expect(s.memoryOnly).toBe(true);
  });
  it('removes one', async () => {
    const s = createPhotoStore();
    await s.add(snap(1));
    await s.add(snap(2));
    await s.remove(2);
    expect((await s.list()).map((x) => x.id)).toEqual([1]);
  });
});

/** A device whose photo storage can be full: puts then fail like a quota error does (the transaction aborts). */
function fakeDisk() {
  const disk = { full: false, rows: new Map<number, Snapshot>() };
  const later = (f: () => void): void => void setTimeout(f, 0);
  const objectStore = (tx: { oncomplete?: () => void; onabort?: () => void; error?: Error }) => {
    const req = (run: () => unknown, writes: boolean) => {
      const r: { result?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
      later(() => {
        const bad = writes && disk.full;
        if (!bad) r.result = run();
        r.onsuccess?.();
        later(() => (bad ? ((tx.error = new Error('quota')), tx.onabort?.()) : tx.oncomplete?.()));
      });
      return r;
    };
    return {
      transaction: tx,
      getAll: () => req(() => [...disk.rows.values()], false),
      put: (s: Snapshot) => req(() => disk.rows.set(s.id, s), true),
      delete: (id: number) => req(() => disk.rows.delete(id), false),
    };
  };
  const db = { transaction: () => { const tx = {}; return Object.assign(tx, { objectStore: () => objectStore(tx) }); } };
  vi.stubGlobal('indexedDB', { open: () => { const r: { result: unknown; onsuccess?: () => void } = { result: db }; later(() => r.onsuccess?.()); return r; } });
  return disk;
}

describe('photoStore on a full device', () => {
  afterEach(() => void vi.unstubAllGlobals());

  it('lists new and old photos, and deleting an old one makes room again', async () => {
    const disk = fakeDisk();
    const s = createPhotoStore();
    await s.add(snap(1));
    await s.add(snap(2));
    expect(s.memoryOnly).toBe(false);
    disk.full = true;
    await s.add(snap(3));
    expect((await s.list()).map((x) => x.id)).toEqual([3, 2, 1]);
    expect(s.memoryOnly).toBe(true);
    await s.remove(1);
    expect([...disk.rows.keys()]).toEqual([2]);
    disk.full = false;
    await s.add(snap(4));
    expect([...disk.rows.keys()]).toEqual([2, 4]);
    expect((await s.list()).map((x) => x.id)).toEqual([4, 3, 2]);
  });
});
