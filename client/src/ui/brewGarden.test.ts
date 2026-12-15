import { describe, expect, it } from 'vitest';
import { brewCards, pairKey, spliceLineage, type BrewCard, type MaterialId } from '@pixel-hotel/shared';
import { brewGarden, gardenInputs } from './brewGarden.ts';

function guide(id: BrewCard['id'], bag: Partial<Record<MaterialId, number>> = {}, found: string[] = []) {
  return brewGarden(brewCards(bag, true).find((card) => card.id === id)!, bag, found);
}

describe('From the garden', () => {
  it('only offers the fold on drinks with splice-grown crops', () => {
    const ids = brewCards({}, true).filter((card) => gardenInputs(card).length).map((card) => card.id);
    expect(ids).toContain('moonmilk_porter');
    expect(ids).not.toContain('root_ale');
    expect(ids).not.toContain('glowcap_tonic');
    expect(ids).not.toContain('pinewarm_cider');
  });

  it('keeps undiscovered parents hidden even with both seeds in the bag', () => {
    const bag = { pumpkin_seed: 3, cabbage_seed: 1, butter_squash_seed: 2 };
    const hidden = guide('harvest_porter', bag, [pairKey('berry_seed', 'barley_seed')]);
    expect(hidden.crops[0]).toMatchObject({ parents: [], seeds: 2, have: 0, need: 1 });
    const known = guide('harvest_porter', bag, [pairKey('pumpkin_seed', 'cabbage_seed')]);
    expect(known.crops[0]?.parents).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'cabbage_seed', count: 1 }),
      expect.objectContaining({ id: 'pumpkin_seed', count: 3 }),
    ]));
  });

  it('shows only the discovered ingredient of a two-crop mix and prefers a stocked pair', () => {
    const lines = spliceLineage('leek_seed', [], {})!.lines;
    const [first, second] = lines;
    const bag = { [second!.a]: 1, [second!.b]: 1 };
    const found = [pairKey(first!.a, first!.b), pairKey(second!.a, second!.b)];
    const { crops } = guide('briar_beer', bag, found);
    expect(crops).toHaveLength(2);
    expect(crops[0]?.parents?.map((p) => p.id)).toEqual([second!.a, second!.b]);
    expect(crops[1]?.parents).toEqual([]);
  });

  it('checks all ingredients before Brew and points collected mugs to the taps', () => {
    expect(guide('sweetmead', { beet: 2 }).next).toContain('carrot');
    expect(guide('sweetmead', { beet: 2, carrot: 1 }).next).toContain('Brew');
    expect(guide('sweetmead', { sweetmead: 1 }).next).toContain('tap');
  });
});
