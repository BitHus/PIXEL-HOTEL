import { bookFinds, createNewPlayer, getMaterialType, getFurnitureType, isMaterialId } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { findsInside, findsTitle } from './bookFindsView.ts';

const nameOf = (id: string): string => (isMaterialId(id) ? getMaterialType(id).name : getFurnitureType(id).name);

describe('Book Finds sheet text', () => {
  const p = createNewPlayer(undefined, 0).player;
  it('names a container by tier and hides a set piece until it was found', () => {
    const grey = bookFinds(p)[0]!;
    const s = grey.sources[0]!;
    const gold = s.tiers[2]!;
    expect(findsTitle(s, gold)).toBe('Gold fishing chest');
    const inside = findsInside(s, gold, grey.pieces, nameOf);
    expect(inside[0]).toEqual({ name: '???', chance: '35%' });
    expect(inside.map((r) => r.name)).not.toContain('Lanternfish hood');
    const known = bookFinds({ ...p, seen: { ...p.seen, lanternfish_hood: { count: 1, firstSeenAt: 1 } } })[0]!;
    expect(findsInside(s, gold, known.pieces, nameOf)[0]!.name).toBe('Lanternfish hood');
  });
});
