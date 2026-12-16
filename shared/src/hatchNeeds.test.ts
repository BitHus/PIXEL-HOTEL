import { describe, expect, it } from 'vitest';
import { hatchFill, hatchNeeds } from './hatchNeeds.ts';
import type { StashCard } from './stash.ts';
import type { Guest } from './tavern.ts';
import type { MaterialId } from './types.ts';

function guest(item: MaterialId, patienceMs = 5000): Guest {
  return { phase: 'order', patienceMs, order: { item, price: 4, coins: 4 } } as Guest;
}

describe('serving hatch load', () => {
  const dish = 'roasted_turnip';
  const empty: StashCard = { pieceUid: 2, slot: 0, dish: null, plates: 0, cap: 8 };
  const full: StashCard = { ...empty, dish, plates: 8, slot: 1 };
  const partial: StashCard = { ...empty, dish, plates: 6, pieceUid: 3 };
  const other: StashCard = { ...empty, dish: 'potato_stew', plates: 2 };

  it('tops up the first matching slot with space before using an empty one', () => {
    expect(hatchFill([empty, full, partial, { ...partial, slot: 1 }], dish, 5, 6)).toEqual({ pieceUid: 3, slot: 0, qty: 2 });
  });

  it('limits the first empty slot to the smaller of the shortage and the bag', () => {
    const slots = [full, empty, { ...empty, pieceUid: 4 }];
    expect(hatchFill(slots, dish, 2, 7)).toEqual({ pieceUid: 2, slot: 0, qty: 2 });
    expect(hatchFill(slots, dish, 7, 1)).toEqual({ pieceUid: 2, slot: 0, qty: 1 });
  });

  it('skips drinks, other dishes, full slots and zero quantities', () => {
    expect(hatchFill([empty], 'root_ale', 1, 1)).toBeNull();
    expect(hatchFill([full, other], dish, 1, 1)).toBeNull();
    expect(hatchFill([empty], dish, 0, 1)).toBeNull();
    expect(hatchFill([empty], dish, 1, 0)).toBeNull();
  });
});

describe('serving hatch shortages', () => {
  it('counts each plate once across slots and the tray, without changing the view', () => {
    const dish = 'roasted_turnip' as const;
    const view = {
      guests: Array.from({ length: 6 }, () => guest(dish)),
      stash: [{ pieceUid: 2, slot: 0, dish, plates: 2 }, { pieceUid: 3, slot: 0, dish, plates: 1 }],
      tray: [{ item: dish }],
    };
    const before = JSON.stringify(view);
    expect(hatchNeeds(view)).toEqual([{ dish, missing: 2 }]);
    expect(JSON.stringify(view)).toBe(before);
    view.stash[0]!.plates = 5;
    expect(hatchNeeds(view)).toEqual([]);
  });

  it('orders shortages by the first guest still waiting after ready plates are allocated', () => {
    const guests = [guest('potato_stew', 9000), guest('carrot_soup', 2000), guest('potato_stew', 500)];
    expect(hatchNeeds({ guests, stash: [], tray: [{ item: 'potato_stew' }] })).toEqual([
      { dish: 'carrot_soup', missing: 1 }, { dish: 'potato_stew', missing: 1 },
    ]);
    expect(guests.map(g => g.patienceMs)).toEqual([9000, 2000, 500]);
  });

  it('never reveals an unresolved riddle or the hidden answer after a wrong guess', () => {
    const g = guest('carrot_soup');
    const view = { guests: [g], tray: [], stash: [] };
    g.order!.riddle = { answer: 'carrot_soup', text: 'The usual', clues: [], seat: 0, usual: 'regular' };
    expect(hatchNeeds(view)).toEqual([]);
    g.order!.item = 'potato_stew';
    g.order!.riddle.guess = 'potato_stew';
    g.order!.riddle.hit = false;
    expect(hatchNeeds(view)).toEqual([{ dish: 'potato_stew', missing: 1 }]);
  });

  it('ignores drinks, unknown dishes, empty orders and guests no longer waiting', () => {
    const guests: Guest[] = [guest('root_ale'), guest('unknown' as MaterialId),
      { ...guest('potato_stew'), phase: 'eat' }, { ...guest('potato_stew'), order: null }];
    expect(hatchNeeds({ guests, tray: [], stash: [] })).toEqual([]);
  });
});
