import { describe, expect, it } from 'vitest';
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
