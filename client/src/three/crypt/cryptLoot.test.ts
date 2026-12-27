import type { RunBag } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { tripCard } from '../core/tripCard3d.ts';
import { cryptLootLines, cryptTripBag, stairHint } from './cryptLoot.ts';

const empty: RunBag = { slots: [], gold: 0, gems: 0 };
const loot: RunBag = { slots: [{ kind: 'material', id: 'crystal', qty: 1 }], gold: 2, gems: 7 };

describe('crypt loot after the king', () => {
  it('never reveals an unseen exit or counts secured loot as carried', () => {
    const last = { bag: empty, banked: loot, floor: 3, maxFloors: 3 };
    expect(stairHint(last, false)).toBe('');
    expect(stairHint(last, true)).toBe('Exit');
    expect(stairHint({ ...last, bag: { ...empty, gold: 1 } }, true)).toBe('Exit · keep bag');
    expect(stairHint({ ...last, floor: 2 }, true)).toBe('');
    expect(stairHint({ ...last, floor: 2, bag: loot }, true)).toBe('Leave or go deeper');
  });

  it('uses the ordinary bag before banking and shows secured coins even without items', () => {
    const run = { bag: loot, banked: empty };
    expect(cryptLootLines(run)).toBeUndefined();
    expect(cryptTripBag(run)).toBe(loot);
    expect(cryptLootLines({ bag: empty, banked: { ...empty, gems: 1 } })).toEqual(['Secured · 0 slots · 1 gem', 'At risk · 0 slots · 0 gems']);
  });

  it('retains the goal after banking and counts later finds once without changing either bag', () => {
    const card = tripCard({ materials: { wood: 2 }, gear: [], unlockedStyles: [] }, 'crypt');
    const before = card.hudLine(loot);
    expect(card.hudLine(cryptTripBag({ bag: empty, banked: loot }))).toBe(before);
    const bag: RunBag = { slots: [{ kind: 'material', id: 'sticky_core', qty: 1 }], gold: 1, gems: 0 }; // the lantern part still missing
    const run = { bag, banked: loot };
    const combined = cryptTripBag(run);
    expect(card.hudLine(combined)).toContain('all 4 parts');
    expect(card.exitNotes(combined, true).join(' ')).toContain('Total haul is worth');
    expect(cryptLootLines(run)).toEqual(['Secured · 1 slot · 9 gems', 'At risk · 1 slot · 1 gem']);
    expect(combined).toEqual({ slots: [...loot.slots, ...bag.slots], gold: 3, gems: 7 });
  });
});
