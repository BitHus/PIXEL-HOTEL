import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES, seedProduct, materialGroup, type SeedId } from '@pixel-hotel/shared';
import { SEED_POD_ICONS } from './iconBakeList.ts';
import { seedKind } from './seedPodCharms3d.ts';
import { PATTERN_AROUND, SEED_LOOK_ROWS, SEED_PATTERNS, SEED_TREES, derivedSeedRow, patternAt, patternCover, seedLook } from './seedLooks.ts';
import { lifted, lumOf } from './seedPip3d.ts';

const seeds = SEED_POD_ICONS.filter((id) => seedKind(id) !== 'sapling');
/** SPLICE TREE S1: the worked blocks' seeds get a DERIVED row (pattern by work, colour + tree by material; derivedSeedRow), no data line. */
const handSeeds = seeds.filter((id) => !derivedSeedRow(id));
const blockSeeds = seeds.filter((id) => materialGroup(seedProduct(id as SeedId)) === 'block');

describe('seed looks (two colours + one pattern per seed)', () => {
  it('every pip seed has its own data line (or a derived splice tree row) with a known pattern, palette colours and tree', () => {
    for (const id of seeds) {
      const row = SEED_LOOK_ROWS[id] ?? derivedSeedRow(id);
      expect(row, id).toBeDefined();
      expect(SEED_PATTERNS as readonly string[], id).toContain(row![0]);
      expect(SEED_TREES as readonly string[], id).toContain(row![3]);
      const l = seedLook(id);
      expect(l.a, id).toBe(row![1]);
      expect(l.b, id).toBe(row![2]);
    }
  });
  it('no two seeds look the same: hand rows keep pattern + base colour unique, and pattern + both colours (either way round) too', () => {
    const base = new Map<string, string>();
    const both = new Map<string, string>();
    for (const id of handSeeds) {
      const l = seedLook(id);
      const k1 = `${l.pattern}|${l.a}`;
      const k2 = `${l.pattern}|${[l.a, l.b].sort().join('+')}`;
      expect(base.get(k1), `${id} looks like ${base.get(k1)}`).toBeUndefined();
      expect(both.get(k2), `${id} looks like ${both.get(k2)}`).toBeUndefined();
      base.set(k1, id);
      both.set(k2, id);
    }
  });
  it('SPLICE TREE (plan 2.5): every seed, derived ones too, differs in pattern + both colours + tree', () => {
    const all = new Map<string, string>();
    for (const id of seeds) {
      const l = seedLook(id);
      const k = `${l.pattern}|${[l.a, l.b].sort().join('+')}|${l.tree}`;
      expect(all.get(k), `${id} looks like ${all.get(k)}`).toBeUndefined();
      all.set(k, id);
    }
    expect(seeds.length - handSeeds.length).toBe(18 + 33 + 33 + 47 + 20); // S1 + S2 worked blocks + S3 dyed blocks + S4 shapes + S5 rare works
  });
  it('the two colours of every pip differ enough in light to show the pattern', () => {
    const weak: string[] = [];
    for (const id of seeds) {
      const l = seedLook(id);
      const la = lumOf(lifted(l.a, 0.035));
      const lb = lumOf(lifted(l.b, 0.03));
      const ratio = (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
      if (ratio < 1.45) weak.push(`${id} ${ratio.toFixed(2)}`);
    }
    expect(weak).toEqual([]);
  });
  it('the patterns are used widely (at least 12 of 13, none for more than 9 hand rows; derived rows share their work pattern); every block seed tree shape is used', () => {
    const by = new Map<string, number>();
    for (const id of handSeeds) by.set(seedLook(id).pattern, (by.get(seedLook(id).pattern) ?? 0) + 1);
    expect(by.size).toBeGreaterThanOrEqual(12);
    expect(Math.max(...by.values())).toBeLessThanOrEqual(9);
    expect(new Set(blockSeeds.map((id) => seedLook(id).tree)).size).toBe(SEED_TREES.length);
    expect(blockSeeds.length).toBe(BLOCK_TYPES.filter((b) => seeds.includes(`${b.id}_seed`)).length);
  });
  it('every pattern reads: it covers 12% to 65% of the pip and wraps around without a seam', () => {
    for (const p of SEED_PATTERNS) {
      const c = patternCover(p);
      expect(c, p).toBeGreaterThan(0.12);
      expect(c, p).toBeLessThan(0.65);
      // the seam column pair (last -> first) changes no more often than the busiest other column pair
      const flips = (u0: number, u1: number): number => {
        let d = 0;
        for (let j = 0; j < 64; j++) if (patternAt(p, u0, (j + 0.5) / 64) !== patternAt(p, u1, (j + 0.5) / 64)) d++;
        return d;
      };
      let most = 0;
      for (let i = 0; i < 127; i++) most = Math.max(most, flips((i + 0.5) / 128, (i + 1.5) / 128));
      expect(flips(127.5 / 128, 0.5 / 128), `${p} seam`).toBeLessThanOrEqual(most);
    }
    expect(PATTERN_AROUND).toBe(6);
  });
  it('no two patterns are the same picture (they differ on at least 20% of the surface)', () => {
    const n = 48;
    for (let i = 0; i < SEED_PATTERNS.length; i++) {
      for (let k = i + 1; k < SEED_PATTERNS.length; k++) {
        let d = 0;
        for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) if (patternAt(SEED_PATTERNS[i]!, x / n, y / n) !== patternAt(SEED_PATTERNS[k]!, x / n, y / n)) d++;
        expect(d / (n * n), `${SEED_PATTERNS[i]} vs ${SEED_PATTERNS[k]}`).toBeGreaterThan(0.2);
      }
    }
  });
  it('a seed added later still gets a stable look', () => {
    expect(seedLook('some_future_seed')).toEqual(seedLook('some_future_seed'));
    expect(seedLook('some_future_seed').a).not.toBe(seedLook('some_future_seed').b);
  });
});
