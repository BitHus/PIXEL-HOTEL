import { describe, expect, it } from 'vitest';
import { generateFloor } from '@pixel-hotel/shared';
import { CHAIN_CAP, SCONCE_CAP, WEB_CAP, RIM_REACH, LF18_EVERY, dressingCells, rimEdges, rimWarmth } from './cryptDressing.ts';
import { DEFAULT_MOOD_DRESSING, getFloorMood, moodDressing } from '@pixel-hotel/shared';
import { torchCells, wallCells } from './cryptLayout.ts';

describe('LF18 crypt dressing', () => {
  const seeds = [1234, 77, 4242, 9001];

  it('chains and sconces hang on free wall faces with floor below, never on a torch wall, a skipped wall or above a chest', () => {
    let chains = 0;
    let sconces = 0;
    let webs = 0;
    for (const seed of seeds) {
      for (const floor of [1, 2, 3]) {
        const m = generateFloor(seed, floor, 2).map;
        const isFloor = (c: number, r: number): boolean => m.blocks[r * m.cols + c] === 'floor';
        const torches = new Set(torchCells(m).map((t) => t.r * m.cols + t.c));
        const d = dressingCells(m, torches);
        const chests = new Set((m.chestBlocks ?? []).map((b) => `${b.c},${b.r}`));
        const walls = [...d.chains, ...d.sconces];
        expect(new Set(walls.map((w) => w.r * m.cols + w.c)).size).toBe(walls.length);
        const keys = new Set(walls.map((w) => w.r * m.cols + w.c));
        for (const w of walls) {
          expect(isFloor(w.c, w.r)).toBe(false);
          expect(isFloor(w.c, w.r + 1)).toBe(true);
          expect(torches.has(w.r * m.cols + w.c)).toBe(false);
          expect(chests.has(`${w.c},${w.r + 1}`)).toBe(false);
          expect(keys.has(w.r * m.cols + w.c - 1)).toBe(false);
        }
        for (const w of d.webs) {
          expect(isFloor(w.c, w.r)).toBe(true);
          expect(isFloor(w.c, w.r - 1)).toBe(false);
          expect(isFloor(w.c + w.side, w.r)).toBe(false);
        }
        expect(d.chains.length).toBeLessThanOrEqual(CHAIN_CAP);
        expect(d.sconces.length).toBeLessThanOrEqual(SCONCE_CAP);
        expect(d.webs.length).toBeLessThanOrEqual(WEB_CAP);
        chains += d.chains.length;
        sconces += d.sconces.length;
        webs += d.webs.length;
        // The same floor always dresses the same (no rng).
        expect(dressingCells(m, torches)).toEqual(d);
      }
    }
    expect(chains).toBeGreaterThan(seeds.length * 3);
    expect(sconces).toBeGreaterThan(seeds.length * 2);
    expect(webs).toBeGreaterThan(seeds.length * 3);
  });

  it('wall-top rims sit only on edges that look onto floor', () => {
    const m = generateFloor(1234, 1, 2).map;
    const heights = new Map(wallCells(m).map((w) => [w.r * m.cols + w.c, 1.6] as [number, number]));
    const edges = rimEdges(m, heights, new Set());
    expect(edges.length).toBeGreaterThan(heights.size * 0.8);
    const step = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    for (const e of edges) {
      const [dc, dr] = step[e.side]!;
      expect(m.blocks[(e.r + dr!) * m.cols + e.c + dc!]).toBe('floor');
      expect(m.blocks[e.r * m.cols + e.c]).not.toBe('floor');
    }
  });

  it('rim warmth is full by the torch, fades past its reach, and a wall fire keeps its own glow', () => {
    const reach = 8;
    expect(rimWarmth(0, reach)).toBe(1);
    expect(rimWarmth(reach * 0.5, reach)).toBe(1);
    expect(rimWarmth(reach, reach)).toBeGreaterThan(0);
    expect(rimWarmth(reach, reach)).toBeLessThan(0.5);
    expect(rimWarmth(reach * RIM_REACH, reach)).toBe(0);
    for (let d = 0; d < 12; d += 0.5) expect(rimWarmth(d + 0.5, reach)).toBeLessThanOrEqual(rimWarmth(d, reach));
    expect(rimWarmth(30, reach, 0.2)).toBeCloseTo(0.7);
    expect(rimWarmth(30, reach, 5)).toBe(0);
  });

  it('BIG-CRYPT-1 19 Dec: the mood sets the density; the Old Crypt = LF18 exactly, the Bone Hall hangs more chains, 0 = none', () => {
    expect(LF18_EVERY).toEqual({ chainEvery: DEFAULT_MOOD_DRESSING.chainEvery, sconceEvery: DEFAULT_MOOD_DRESSING.sconceEvery, webEvery: DEFAULT_MOOD_DRESSING.webEvery });
    let plain = 0;
    let bone = 0;
    let frostWebs = 0;
    let plainWebs = 0;
    for (const seed of seeds) {
      for (const floor of [1, 2, 3]) {
        const m = generateFloor(seed, floor, 2).map;
        const torches = new Set(torchCells(m).map((t) => t.r * m.cols + t.c));
        const base = dressingCells(m, torches);
        expect(dressingCells(m, torches, moodDressing(getFloorMood('old_crypt')!))).toEqual(base);
        plain += base.chains.length;
        plainWebs += base.webs.length;
        bone += dressingCells(m, torches, moodDressing(getFloorMood('bone_hall')!)).chains.length;
        frostWebs += dressingCells(m, torches, moodDressing(getFloorMood('frost_vault')!)).webs.length;
        const none = dressingCells(m, torches, { chainEvery: 0, sconceEvery: 0, webEvery: 0 });
        expect(none.chains.length + none.sconces.length + none.webs.length).toBe(0);
      }
    }
    expect(bone).toBeGreaterThan(plain);
    expect(frostWebs).toBeGreaterThan(plainWebs);
  });
});
