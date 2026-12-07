import { describe, expect, it } from 'vitest';
import { getMaterialType, type MaterialId } from '@pixel-hotel/shared';
import { SEED_POD_ICONS } from './iconBakeList.ts';
import { SEED_SHAPES, seedKind, seedParts, seedPodModel, seedRankMarks, seedShapeOf } from './seedPodCharms3d.ts';

const seeds = SEED_POD_ICONS.filter((id) => seedKind(id) !== 'sapling');

describe('seed charms R2 (owner 7 Dec: one little seed, many shapes and colours)', () => {
  it('every block / splice seed builds a model in its own shape', () => {
    for (const id of seeds) {
      expect(SEED_SHAPES).toContain(seedShapeOf(id));
      const g = seedPodModel(id);
      expect(g, id).not.toBeNull();
    }
  });
  it('the seeds use many different shapes (at least 15), no shape for more than 9 seeds', () => {
    const by = new Map<string, number>();
    for (const id of seeds) by.set(seedShapeOf(id), (by.get(seedShapeOf(id)) ?? 0) + 1);
    expect(by.size).toBeGreaterThanOrEqual(15);
    expect(Math.max(...by.values())).toBeLessThanOrEqual(9);
  });
  it('no two seeds share both shape and first colour (each one is recognisable)', () => {
    const seen = new Map<string, string>();
    for (const id of seeds) {
      const p = seedParts(id, 'common', (getMaterialType(id as MaterialId).icon as { colors: string[] }).colors);
      const key = `${seedShapeOf(id)}|${p[0]!.c}`;
      expect(seen.get(key), `${id} looks like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, id);
    }
  });
  it('rarer seeds look rarer: more glints, a halo only for legendary', () => {
    expect(seedRankMarks('common').glints).toEqual([]);
    expect(seedRankMarks('rare').glints.length).toBe(1);
    expect(seedRankMarks('ultra_rare').glints).toContain('gold');
    expect(seedRankMarks('legendary')).toMatchObject({ halo: true });
    const n = (r: 'common' | 'legendary'): number => seedParts('stone_seed', r, ['slate', 'steel']).length;
    expect(n('legendary')).toBe(n('common') + 3);
  });
  it('a seed added later still gets a stable shape', () => {
    expect(seedShapeOf('some_future_seed')).toBe(seedShapeOf('some_future_seed'));
  });
});
