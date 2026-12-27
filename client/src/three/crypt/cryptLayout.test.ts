import { describe, expect, it } from 'vitest';
import { generateFloor, type DungeonMap } from '@pixel-hotel/shared';
import { CRYPT_GHOST_RING, CRYPT_WALL_H, CRYPT_WALL_LOW, frontWall, hungDrop, lowWalls, wallDrop, ghostCells, canSee, easeToward, evenLowRuns, floorCells, gateAcrossX, nearestOnScreen, pillarCells, propLook, torchCells, wallCells, wallCut, wallNorth } from './cryptLayout.ts';

describe('crypt 3D layout', () => {
  const plan = generateFloor(1234, 1, 1);
  const m = plan.map;

  it('draws every floor block and only walls that touch the floor', () => {
    const floors = floorCells(m);
    expect(floors.length).toBe(m.blocks.filter((b) => b === 'floor').length);
    const walls = wallCells(m);
    expect(walls.length).toBeGreaterThan(0);
    expect(walls.length).toBeLessThan(m.blocks.filter((b) => b === 'wall').length);
    for (const w of walls) expect(m.blocks[w.r * m.cols + w.c]).toBe('wall');
  });

  it('RT1: dim rock silhouettes ring what was seen, never on floor (unexplored rooms stay unknown)', () => {
    const start = floorCells(m)[0]!;
    const seen = new Set<number>();
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) seen.add((start.r + dr) * m.cols + start.c + dc);
    const drawn = new Set(wallCells(m).map((w) => w.r * m.cols + w.c).filter((k) => seen.has(k)));
    const ghosts = ghostCells(m, seen, drawn);
    expect(ghosts.length).toBeGreaterThan(0);
    const cheb = (k: number): number =>
      Math.min(...[...seen].map((s) => Math.max(Math.abs((s % m.cols) - (k % m.cols)), Math.abs(Math.floor(s / m.cols) - Math.floor(k / m.cols)))));
    for (const k of ghosts) {
      expect(m.blocks[k]).not.toBe('floor');
      expect(drawn.has(k) || seen.has(k)).toBe(false);
      expect(cheb(k)).toBeLessThanOrEqual(CRYPT_GHOST_RING);
    }
    expect(new Set(ghosts).size).toBe(ghosts.length);
    expect(ghostCells(m, new Set(), drawn)).toEqual([]);
  });

  it('puts torches on walls with floor below, never above a chest', () => {
    const chests = new Set((m.chestBlocks ?? []).map((b) => `${b.c},${b.r}`));
    for (const t of torchCells(m)) {
      expect(m.blocks[(t.r + 1) * m.cols + t.c]).toBe('floor');
      expect(chests.has(`${t.c},${t.r + 1}`)).toBe(false);
    }
  });

  it('gives every decor kind of the floor a look, gates span between their walls', () => {
    for (const d of m.decor ?? []) expect(propLook(d.kind)).toBeTruthy();
    expect(propLook('gate_arch')).toBe('gate');
    expect(propLook('sarcophagus_small')).toBe('sarcophagus');
    expect(propLook('something_new')).toBe('stone');
    for (const g of (m.decor ?? []).filter((d) => propLook(d.kind) === 'gate')) expect(typeof gateAcrossX(m, g)).toBe('boolean');
  });

  it('cuts only walls between the avatar and the camera', () => {
    const g = { x: Math.SQRT1_2, z: Math.SQRT1_2 };
    expect(wallCut(11, 11, 10, 10, g)).toBe(true);
    expect(wallCut(9, 9, 10, 10, g)).toBe(false);
    expect(wallCut(14, 6, 10, 10, g)).toBe(false);
    expect(wallCut(20, 20, 10, 10, g)).toBe(false);
  });

  it('picks the nearest thing on screen within reach', () => {
    const list = [
      { item: 'a', x: 10, y: 10 },
      { item: 'b', x: 30, y: 10 },
    ];
    expect(nearestOnScreen({ x: 25, y: 12 }, list, 20)).toBe('b');
    expect(nearestOnScreen({ x: 100, y: 100 }, list, 20)).toBe(null);
  });

  it('eases smoothly and jumps when far', () => {
    const a = easeToward({ x: 0, y: 0 }, { x: 10, y: 0 }, 0.016);
    expect(a.x).toBeGreaterThan(0);
    expect(a.x).toBeLessThan(10);
    expect(easeToward({ x: 0, y: 0 }, { x: 500, y: 0 }, 0.016).x).toBe(500);
  });

  it('RUN 3D-5 #10: an enemy behind a wall is not seen, one in the open is; a solid prop never hides it', () => {
    // 7 x 3: two rooms (cols 0-2 and 4-6) split by a wall column 3.
    const rows = ['fffwfff', 'fffwfff', 'fffwfff'];
    const map = { cols: 7, rows: 3, blocks: rows.join('').split('').map((ch) => (ch === 'f' ? 'floor' : 'wall')) } as unknown as DungeonMap;
    expect(canSee(map, 0.5, 1.5, 2.5, 1.5)).toBe(true);
    expect(canSee(map, 0.5, 1.5, 5.5, 1.5)).toBe(false);
    expect(canSee(map, 0.5, 0.5, 6.5, 2.5)).toBe(false);
    // The wall column as solid props (a row of barrels): the view goes over them.
    expect(canSee(map, 0.5, 1.5, 5.5, 1.5, new Set([3, 10, 17]))).toBe(true);
    // The own cell and the target cell never block.
    expect(canSee(map, 3.5, 1.5, 4.5, 1.5)).toBe(true);
  });

  it('FIXLIST CX-9: a gap of one or two full walls inside a low run drops low (one cap); longer gaps, open ends and floor stay', () => {
    const even = (drawn: number[], low: number[]): number[] => {
      const out = new Set(low);
      evenLowRuns(out, new Set(drawn), 10);
      return [...out].sort((a, b) => a - b);
    };
    // Row 0: L F L F F L F F F L (gaps of 1, 2, then 3). Index = column.
    expect(even([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [0, 2, 5, 9])).toEqual([0, 1, 2, 3, 4, 5, 9]);
    // A missing cell (floor or rock) breaks the run; a full wall with low on one side only stays full; never wraps a row end.
    expect(even([0, 1, 3], [0, 3])).toEqual([0, 3]);
    expect(even([0, 1], [0])).toEqual([0]);
    expect(even([9, 10, 11], [9, 11])).toEqual([9, 11]);
    // A vertical run (one column, rows 0..2) evens too.
    expect(even([3, 13, 23], [3, 23])).toEqual([3, 13, 23]);
  });

  it('27 Dec: a wall gets out of the way as a WHOLE face, never a few blocks of it, at every angle and place', () => {
    const drawn = new Set(wallCells(m).map((w) => w.r * m.cols + w.c));
    const floor = (c: number, r: number): boolean => m.blocks[r * m.cols + c] === 'floor';
    let faces = 0;
    let alone = 0;
    for (const at of floorCells(m).filter((_, i) => i % 5 === 0)) {
      for (let a = 0.05; a < 6.28; a += 0.7) {
        const g = { x: Math.sin(a), z: Math.cos(a) };
        const low = lowWalls(m, drawn, { x: at.c + 0.5, z: at.r + 0.5 }, g);
        for (const k of drawn) {
          const c = k % m.cols;
          const r = (k - c) / m.cols;
          // Everything that hides floor or the avatar is low.
          if (frontWall(m, c, r, g) || wallCut(c + 0.5, r + 0.5, at.c + 0.5, at.r + 0.5, g)) expect(low.has(k)).toBe(true);
          const next = [k - 1, k + 1, k - m.cols, k + m.cols].filter((n) => drawn.has(n));
          if (next.length > 0 && next.every((n) => low.has(n))) alone += low.has(k) ? 0 : 1;
          // Two blocks side by side in one face you look at, neither hiding floor: both or none (a corner that closes a gap aside).
          const sz = Math.sign(g.z);
          if (!drawn.has(k + 1) || !floor(c, r + sz) || !floor(c + 1, r + sz) || frontWall(m, c, r, g) || frontWall(m, c + 1, r, g)) continue;
          if (wallCut(c + 0.5, r + 0.5, at.c + 0.5, at.r + 0.5, g)) {
            faces++;
            expect(low.has(k + 1)).toBe(true);
          }
        }
      }
    }
    expect(faces).toBeGreaterThan(20);
    expect(alone).toBe(0);
  });

  it('27 Dec: what hangs on a wall sinks with it and is under the floor once the wall is low', () => {
    expect(wallDrop(1)).toBe(0);
    expect(hungDrop(1)).toBe(0);
    expect(CRYPT_WALL_H - wallDrop(0)).toBeCloseTo(CRYPT_WALL_LOW);
    expect(CRYPT_WALL_H + 0.05 - hungDrop(0)).toBeLessThan(0);
    for (let u = 0; u < 1; u += 0.1) expect(hungDrop(u)).toBeGreaterThanOrEqual(wallDrop(u));
  });

  it('FIXLIST S-11: a banner hangs on a wall only when the block north of it is not floor', () => {
    const rows = ['www', 'fff', 'fff'];
    const map = { cols: 3, rows: 3, blocks: rows.join('').split('').map((ch) => (ch === 'f' ? 'floor' : 'wall')) } as unknown as DungeonMap;
    expect(wallNorth(map, 1, 1)).toBe(true);
    expect(wallNorth(map, 1, 2)).toBe(false);
  });
});

describe('crypt pillars (WALLS 17 DEC round 2)', () => {
  it('a pillar is a drawn wall cell with floor on all four sides; a tiny map finds its one pillar', () => {
    const blocks = ['wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'floor', 'floor', 'floor', 'wall', 'wall', 'floor', 'wall', 'floor', 'wall', 'wall', 'floor', 'floor', 'floor', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall'];
    const tiny = { cols: 5, rows: 5, blocks, decor: [] } as unknown as DungeonMap;
    expect([...pillarCells(tiny)]).toEqual([12]);
    const m = generateFloor(1234, 1, 1).map;
    const walls = new Set(wallCells(m).map((w) => w.r * m.cols + w.c));
    for (const k of pillarCells(m)) {
      expect(walls.has(k)).toBe(true);
      for (const d of [-1, 1, -m.cols, m.cols]) expect(m.blocks[k + d]).toBe('floor');
    }
  });
});
