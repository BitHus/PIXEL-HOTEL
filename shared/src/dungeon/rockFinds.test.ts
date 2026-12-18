import { describe, expect, it } from 'vitest';
import { CRATE_NODES, FINDS_SPAWN_CLEAR, GAS_FROM_DEPTH, GAS_MAX } from '../config.ts';
import { generateCaveFloor } from './caveGen.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import { findHits, placeRockFinds, type FindsInput } from './rockFinds.ts';
import { mineDepthLook } from './mineDepths.ts';

const COLS = 20;
/** A synthetic 20 x 20 floor: stone, dirt and copper / iron nodes in stripes, two rares, the spawn in a corner. */
function floor(): FindsInput {
  const kinds: (MineBlockId | '')[] = [];
  for (let i = 0; i < COLS * COLS; i++) kinds.push((['stone', 'dirt', 'copper', 'iron', '', 'stone'] as const)[i % 6]!);
  kinds[150] = 'crystal';
  kinds[260] = 'diamond';
  return { kinds, cols: COLS, rare: [150, 260], ladder: 205, veins: [8, 9, 14], spawn: 0 };
}
const isOre = (k: MineBlockId | ''): boolean => k !== '' && !getMineBlock(k).filler && !getMineBlock(k).rare && !!getMineBlock(k).drop;

describe('D4 M2 placeRockFinds', () => {
  it('is seeded (same seed and depth = same finds) and off = nothing changes', () => {
    expect(placeRockFinds(5, 4, floor())).toEqual(placeRockFinds(5, 4, floor()));
    const off = placeRockFinds(5, 4, floor(), false);
    expect(off.finds).toEqual({});
    expect(off.kinds).toEqual(floor().kinds);
  });

  it('keeps the ore of the floor: ore nodes after + what the crate holds = ore nodes before', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const f = floor();
      const before = f.kinds.filter(isOre).length;
      const out = placeRockFinds(seed, 6, f);
      const held = Object.values(out.finds).reduce((a, x) => a + (x.holds?.length ?? 0), 0);
      expect(out.kinds.filter(isOre).length + held, `seed ${seed}`).toBe(before);
    }
  });

  it('puts each find on the right kind, never on the ladder, a vein or near the spawn', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const f = floor();
      const out = placeRockFinds(seed, 5, f);
      const gas = Object.values(out.finds).filter((x) => x.kind === 'gas').length;
      expect(gas).toBeLessThanOrEqual(GAS_MAX);
      for (const [key, find] of Object.entries(out.finds)) {
        const cell = Number(key);
        expect(cell).not.toBe(f.ladder);
        expect(f.veins).not.toContain(cell);
        const k = out.kinds[cell];
        if (find.kind === 'geode') expect(f.rare).toContain(cell);
        else expect((cell % COLS) + Math.floor(cell / COLS)).toBeGreaterThanOrEqual(FINDS_SPAWN_CLEAR);
        if (find.kind === 'gas' || find.kind === 'fossil') expect(k).toBe('stone');
        if (find.kind === 'crate') {
          expect(k).toBe('dirt');
          expect(find.holds!.length).toBeGreaterThan(0);
          expect(find.holds!.length).toBeLessThanOrEqual(CRATE_NODES);
        }
      }
    }
  });

  it('no gas pocket before GAS_FROM_DEPTH', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const out = placeRockFinds(seed, GAS_FROM_DEPTH - 1, floor());
      expect(Object.values(out.finds).some((x) => x.kind === 'gas')).toBe(false);
    }
  });

  it('a crate needs its own hits; other cells keep the kind hits', () => {
    expect(findHits({ finds: { 3: { kind: 'crate', holds: ['copper'] } } }, 3, 1)).toBeGreaterThan(1);
    expect(findHits({ finds: {} }, 3, 2)).toBe(2);
  });
});

describe('D4 M2 on the real cave floors', () => {
  it('depths 2-10 over many seeds show every kind of find, and finds only sit on nodes', () => {
    const seen = new Set<string>();
    for (let depth = 2; depth <= 10; depth++) {
      for (let seed = 1; seed <= 6; seed++) {
        const plan = generateCaveFloor(seed * 31, depth);
        for (const [key, find] of Object.entries(plan.dig.finds ?? {})) {
          seen.add(find.kind);
          const cell = Number(key);
          expect(plan.dig.kinds[cell]).not.toBe('');
          expect(cell).not.toBe(plan.ladder);
        }
      }
    }
    expect([...seen].sort()).toEqual(['crate', 'fossil', 'gas', 'geode', 'vault']); // D12 M4 added the vault wall
  }, 60_000);
});

describe('D4 L1 depth looks', () => {
  it('every depth 1-11 has its own name and tint (11 = the Lantern Hollow, BIG-MINE-1); past it repeats the last', () => {
    const names = new Set<string>();
    for (let d = 1; d <= 11; d++) names.add(mineDepthLook(d).name);
    expect(names.size).toBe(11);
    expect(mineDepthLook(12)).toEqual(mineDepthLook(11));
    expect(mineDepthLook(0)).toEqual(mineDepthLook(1));
  });
});
