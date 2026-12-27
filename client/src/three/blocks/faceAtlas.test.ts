import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import baked from '../../assets/blocks/faces.json';
import { PAINTED } from '../realm/realmMeshCore.ts';
import { blockLook } from './blockLooks.ts';
import { faceSlot, ROOM_FACES, SHEET_H, SHEET_W, tileAt } from './faceAtlas.ts';

afterEach(() => vi.unstubAllGlobals());

describe('the baked block faces', () => {
  const ids = [...PAINTED, ...ROOM_FACES];

  it('were baked for the looks of today (after a change in blockLooks.json or PAINTED: npx tsx art-src/blocks/bake.ts)', () => {
    expect(Object.keys(baked)).toEqual(ids);
    for (const id of ids) expect((baked as Record<string, string>)[id], id).toBe(blockLook(id).key);
  });

  it('give every block its own place inside the sheet, clear of the land\'s ground', () => {
    const slots = ids.map(faceSlot);
    expect(new Set(slots).size).toBe(ids.length);
    expect(Math.min(...slots)).toBeGreaterThan(0);
    for (const s of slots) for (const side of [false, true]) {
      const { x, y } = tileAt(s, side);
      expect(x >= 0 && x < SHEET_W && y >= 0 && y < SHEET_H).toBe(true);
    }
    expect(faceSlot('toy_door')).toBe(-1);
  });

  it('are fetched once, and only when a face is needed', async () => {
    const made: { src?: string; onload?: () => void }[] = [];
    vi.stubGlobal('document', {});
    vi.stubGlobal('Image', class { src?: string; onload?: () => void; constructor() { made.push(this); } });
    vi.resetModules();
    const atlas = await import('./faceAtlas.ts');
    expect(atlas.faceSheet()).toBe(null);
    expect(made).toHaveLength(0);
    let drawn = 0;
    atlas.onFaceSheet(() => drawn++);
    atlas.onFaceSheet(() => drawn++);
    atlas.loadFaceSheet();
    expect(made).toHaveLength(1);
    expect(made[0]!.src).toContain('faces.webp');
    made[0]!.onload!();
    expect(drawn).toBe(2);
    expect(atlas.faceSheet()).toBe(made[0]);
  });

  it('stay a light download', () => {
    expect(readFileSync(new URL('../../assets/blocks/faces.webp', import.meta.url)).length).toBeLessThan(2_000_000);
  });
});
