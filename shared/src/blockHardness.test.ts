import { describe, expect, it } from 'vitest';
import { BLOCK_HARDNESS, hitsToBreak, kindHardness, terrainHardnessRows } from './blockHardness.ts';
import { BLOCK_TYPES, isBasicTerrain } from './blockTypes.ts';
import { REALM_BASE_PALETTE_2 } from './realm/grid.ts';
import { realmHardness } from './realm/kinds.ts';
import { toolHardness } from './sweep.ts';

describe('W-B8 hardness per block', () => {
  it('every block has a hardness of 1 to 8; basic terrain is soft to medium (1 to 5)', () => {
    for (const b of BLOCK_TYPES) {
      expect(BLOCK_HARDNESS[b.id], b.id).toBe(b.hardness);
      expect(b.hardness, b.id).toBeGreaterThanOrEqual(1);
      expect(b.hardness, b.id).toBeLessThanOrEqual(8);
      if (isBasicTerrain(b.id)) expect(b.hardness, b.id).toBeLessThanOrEqual(5);
    }
  });

  it('a terrain kind with its own hardness is never softer than the block it drops as (digging never speeds up)', () => {
    for (const r of terrainHardnessRows()) {
      expect(r.breaksAs, r.kind).not.toBeNull();
      expect(r.hardness, r.kind).toBeGreaterThanOrEqual(r.blockHardness!);
    }
  });

  it('kindHardness is the one table: block ids, terrain kinds, stairs; air, bedrock and lava never break', () => {
    expect(kindHardness('stone')).toBe(4);
    expect(kindHardness('t:stone')).toBe(4);
    expect(kindHardness('t:cobble')).toBe(5);
    expect(kindHardness('t:path')).toBe(2);
    expect(kindHardness('grass')).toBe(2); // WG10 follow-up: basic soil 2 by hand
    expect(kindHardness('oak_stairs@2')).toBe(3);
    for (const k of ['air', 'bedrock', 'lava']) expect(kindHardness(k), k).toBeNull();
    for (const k of REALM_BASE_PALETTE_2) expect(kindHardness(k), k).toBe(realmHardness(k));
  });

  it('hitsToBreak feeds the GP3-5 tool tiers and quick break unchanged', () => {
    for (const b of BLOCK_TYPES)
      for (const tier of ['hand', 'copper', 'iron', 'steel'] as const) expect(hitsToBreak(b.id, { tier }), b.id).toBe(toolHardness(b.hardness, tier));
    expect(hitsToBreak('t:stone', { quick: true })).toBe(realmHardness('t:stone', true));
    expect(hitsToBreak('t:cobble', { tier: 'copper' })).toBe(4); // ceil(5 x 0.75)
    expect(hitsToBreak('bedrock')).toBeNull();
  });
});
