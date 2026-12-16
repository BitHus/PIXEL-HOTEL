import { describe, expect, it } from 'vitest';
import { newCaveRun, type MaterialId, type RunBag } from '@pixel-hotel/shared';
import { canProspect, orePair, prospectNote } from './prospect.ts';

const bag = (...ids: MaterialId[]): RunBag => ({
  slots: ids.map((id) => ({ kind: 'material', id, qty: 3 })),
  gold: 80,
  gems: 8,
});

describe('optional mine ore pair', () => {
  it('counts carried ore types once and ignores currency, furniture, filler and empty slots', () => {
    const haul = bag('stone', 'clay', 'dirt', 'coal', 'coal');
    haul.slots.push({ kind: 'furniture', typeId: 'lamp' }, { kind: 'material', id: 'iron_ore', qty: 0 });
    expect(orePair(haul)).toEqual(['coal']);
    expect(prospectNote(haul)).toBeNull();
  });

  it('reports the first pair from the haul without changing any stacks', () => {
    const haul = bag('iron_ore', 'coal', 'gold_nugget');
    const before = structuredClone(haul);
    expect(orePair(haul)).toEqual(['iron_ore', 'coal']);
    expect(prospectNote(haul)).toContain('Ore pair complete!');
    expect(haul).toEqual(before);
  });

  it('offers the pair at starter and lift depths without relying on hard veins', () => {
    for (const depth of [1, 4, 7]) {
      const run = newCaveRun({ seed: 7, depth, xp: 0, gear: [], potions: 0 });
      expect(canProspect(run)).toBe(true);
      run.dig!.kinds = ['coal', 'coal', 'mithril', 'stone', 'bedrock', ''];
      expect(canProspect(run)).toBe(false);
      run.bag = bag('coal');
      expect(canProspect(run)).toBe(false);
      run.bag = bag('copper_ore');
      expect(canProspect(run)).toBe(true);
      run.bag = bag('copper_ore', 'diamond');
      run.dig!.kinds = [];
      expect(canProspect(run)).toBe(true);
    }
  });
});
