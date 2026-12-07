import { describe, expect, it } from 'vitest';
import { MATERIAL_TYPES } from './materials.ts';
import { groupBySeedFamily, SEED_FAMILIES, seedFamily, sortBySeedFamily } from './seedFamily.ts';

describe('seed families (owner 7 Dec: food seeds and block seeds apart)', () => {
  it('sorts each seed by what it grows', () => {
    expect(seedFamily('turnip_seed')).toBe('food');
    expect(seedFamily('glowcap_spore')).toBe('food');
    expect(seedFamily('dirt_seed')).toBe('block');
    expect(seedFamily('cinder_block_seed')).toBe('block');
    expect(seedFamily('gilded_chair_seed')).toBe('splice');
    expect(seedFamily('hopvine_seed')).toBe('splice');
    expect(seedFamily('oak_sapling')).toBe('sapling');
  });
  it('every seed item of the game has a family, and every family has seeds', () => {
    const seeds = MATERIAL_TYPES.filter((m) => m.group === 'seed').map((m) => m.id);
    const fams = new Set(seeds.map(seedFamily));
    expect([...fams].sort()).toEqual([...SEED_FAMILIES].sort());
  });
  it('sorting keeps the order inside a family (stable) and puts families in a fixed order', () => {
    const list = ['dirt_seed', 'turnip_seed', 'oak_sapling', 'stone_seed', 'tunic_seed', 'carrot_seed'];
    expect(sortBySeedFamily(list, (x) => x)).toEqual(['turnip_seed', 'carrot_seed', 'dirt_seed', 'stone_seed', 'tunic_seed', 'oak_sapling']);
  });
  it('groups carry a label and leave empty families out', () => {
    const g = groupBySeedFamily([{ id: 'stone_seed' }, { id: 'turnip_seed' }, { id: 'dirt_seed' }], (x) => x.id);
    expect(g.map((x) => [x.label, x.items.map((i) => i.id)])).toEqual([
      ['Food seeds', ['turnip_seed']],
      ['Block seeds', ['stone_seed', 'dirt_seed']],
    ]);
  });
});
