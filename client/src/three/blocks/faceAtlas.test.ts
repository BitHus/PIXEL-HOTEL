import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import baked from '../../assets/blocks/faces.json';
import { PAINTED } from '../realm/realmMeshCore.ts';
import { blockLook } from './blockLooks.ts';
import { faceSlot, ROOM_FACES, SHEET_H, SHEET_W, tileAt } from './faceAtlas.ts';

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

  it('stay a light download', () => {
    expect(readFileSync(new URL('../../assets/blocks/faces.webp', import.meta.url)).length).toBeLessThan(2_000_000);
  });
});
