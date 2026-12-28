import { generateFloor } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { SIDES } from './cryptLayout.ts';
import { CLUTTER_MAX, ROOM_KINDS, TILE_COUNT, TILE_FAMILIES, clutterSpots, floorTile, roomCells, roomKindOf, tileSpan, wallBays, wallLayer, WALL_VARIANTS, waterCells } from './cryptRooms.ts';

const FLOORS = [1, 8, 15, 22, 44].flatMap((seed) => [1, 2, 3].map((n) => generateFloor(seed, n).map));

describe('cryptRooms (look only)', () => {
  it('every room theme of the rules is its own kind of place; an unknown one is a passage', () => {
    const themes = ['campfire', 'arena', 'bone_hall', 'crossroads', 'sarcophagus', 'library', 'guard_post', 'crypt_garden', 'storeroom'];
    expect(new Set(themes.map(roomKindOf)).size).toBe(themes.length);
    expect(roomKindOf('new_theme')).toBe('passage');
    expect(roomKindOf(undefined)).toBe('passage');
  });

  it('the tile families lie one after the other and every floor cell gets a real tile', () => {
    expect(TILE_FAMILIES.map(([f]) => tileSpan(f).at)).toEqual(TILE_FAMILIES.map((_, i) => TILE_FAMILIES.slice(0, i).reduce((s, [, n]) => s + n, 0)));
    for (const m of FLOORS) {
      const cells = roomCells(m);
      for (let k = 0; k < cells.length; k++) {
        if (m.blocks[k] !== 'floor') continue;
        const t = floorTile(m, cells, k % m.cols, Math.floor(k / m.cols));
        expect(Number.isInteger(t.layer) && t.layer >= 0 && t.layer < TILE_COUNT).toBe(true);
        expect(t.sink).toBeGreaterThanOrEqual(0);
        expect(t.sink).toBeLessThan(0.06); // the tile is 0.06 thick: never a gap under it
        const w = wallLayer(cells[k]!.kind, k % m.cols, 3);
        expect(w).toBeLessThan(ROOM_KINDS.length * WALL_VARIANTS);
      }
    }
  });

  it('bays stand on wall faces towards a floor, never on a busy wall', () => {
    for (const m of FLOORS) {
      const cells = roomCells(m);
      const all = wallBays(m, cells, new Set());
      expect(all.some((b) => b.piece)).toBe(true);
      for (const b of all) {
        const [dc, dr] = SIDES[b.side]!;
        expect(m.blocks[b.r * m.cols + b.c]).not.toBe('floor');
        expect(m.blocks[(b.r + dr) * m.cols + b.c + dc]).toBe('floor');
      }
      const busy = new Set(all.slice(0, 20).map((b) => b.r * m.cols + b.c));
      for (const b of wallBays(m, cells, busy)) if (busy.has(b.r * m.cols + b.c)) expect(b.piece).toBeNull();
    }
  });

  it('clutter lies on free floor inside its own cell, off the wall, within the cap and always the same', () => {
    for (const m of FLOORS) {
      const cells = roomCells(m);
      const skip = new Set((m.decor ?? []).map((d) => d.r * m.cols + d.c));
      const a = clutterSpots(m, cells, skip);
      expect(a.length).toBeGreaterThan(3);
      expect(a.length).toBeLessThanOrEqual(CLUTTER_MAX);
      expect(clutterSpots(m, cells, skip)).toEqual(a);
      for (const s of a) {
        expect(s.kind).toBeTruthy();
        expect(skip.has(s.cell)).toBe(false);
        expect(Math.floor(s.z) * m.cols + Math.floor(s.x)).toBe(s.cell);
        // 28 Dec: the book stacks stood inside the bookcases of the wall (0.24 deep), so nobody ever saw one.
        if (cells[s.cell]!.kind !== 'library') continue;
        const c = Math.floor(s.x);
        const r = Math.floor(s.z);
        const solid = (cc: number, rr: number): boolean => m.blocks[rr * m.cols + cc] !== 'floor';
        if (solid(c - 1, r)) expect(s.x - c).toBeGreaterThanOrEqual(0.4);
        if (solid(c + 1, r)) expect(c + 1 - s.x).toBeGreaterThanOrEqual(0.4);
        if (solid(c, r - 1)) expect(s.z - r).toBeGreaterThanOrEqual(0.4);
        if (solid(c, r + 1)) expect(r + 1 - s.z).toBeGreaterThanOrEqual(0.4);
      }
    }
  });

  it('water lies only in the flooded room', () => {
    for (const m of FLOORS) {
      const cells = roomCells(m);
      for (const w of waterCells(m, cells)) expect(cells[w.r * m.cols + w.c]!.kind).toBe('flooded');
    }
  });
});
