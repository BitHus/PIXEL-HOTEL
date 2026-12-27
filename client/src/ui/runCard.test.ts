import { getFurnitureType, tripCandidates, type RunBag } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./itemIcon.ts', () => ({ furnitureIconUrl: String, gearIconUrl: String, materialIconUrl: String, gemIconUrl: () => 'gem' }));
vi.mock('./runCard.css', () => ({}));
const { bagTiles, goalMakes } = await import('./runCard.ts');

describe('the crypt cards in one layout', () => {
  it('a bag is gems first, then the rarest; the same thing over two slots is one tile', () => {
    const bag: RunBag = {
      gold: 1, gems: 4,
      slots: [{ kind: 'material', id: 'bone', qty: 20 }, { kind: 'furniture', typeId: 'skull_lamp' }, { kind: 'material', id: 'bone', qty: 3 }] as RunBag['slots'],
    };
    expect(bagTiles(bag).map((t) => [t.id, t.qty])).toEqual([['gem', 5], ['skull_lamp', 1], ['bone', 23]]);
    expect(bagTiles({ gold: 0, gems: 0, slots: [] })).toEqual([]);
  });

  it('every crypt goal has something to picture, walls and floors included', () => {
    const goals = tripCandidates({ materials: {}, gear: [], unlockedStyles: [] }, 'crypt').map(goalMakes);
    expect(goals.some((g) => g.kind === 'wall')).toBe(true);
    for (const g of goals) if (g.kind === 'furniture') expect(getFurnitureType(g.id).id).toBe(g.id);
  });
});
