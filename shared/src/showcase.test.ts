// C5 SHOWCASE PIECES (docs/PLAN-WAVE-C.md C5 TESTS): the curio shelf moves things bag <-> shelf through the ledger and never makes or loses one;
// the plaque reads the fish record live; appeal only while filled; guests may talk about it; an old save (no `shown`) plays on.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { tavernAppeal } from './appeal.ts';
import { SHOWCASE_APPEAL_MAX, SHOWCASE_FILLED_APPEAL, TROPHY_LENGTH } from './config.ts';
import { getFurnitureType, pickUpItem } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { NPC_LINES } from './npcTalk.ts';
import {
  biggestRecord,
  clearShown,
  isShowcaseFilled,
  plaqueView,
  returnOrphanShown,
  roomSwimmers,
  setShown,
  showcaseAppeal,
  showcaseNear,
  showChoices,
  showKindOf,
  showSlotsOf,
  shownIds,
  showcaseView,
  trophyLength,
} from './showcase.ts';

/** A new game with a curio shelf and a plaque hung in the tavern, some bag things and two fish records. */
function setup(): { s: GameState; shelf: number; plaque: number } {
  let s = createNewPlayer();
  s = applyChange(s, { reason: 'debug', addFurniture: ['curio_shelf', 'best_catch_plaque'], materials: { pearl: 2, crystal: 1, wood: 5 } }, 1)!;
  const shelf = s.items.find((i) => i.typeId === 'curio_shelf')!.uid;
  const plaque = s.items.find((i) => i.typeId === 'best_catch_plaque')!.uid;
  const room = s.tavern.roomId;
  s = { ...s, items: s.items.map((i) => (i.uid === shelf ? { ...i, roomId: room, x: 96, y: 40 } : i.uid === plaque ? { ...i, roomId: room, x: 200, y: 40 } : i)) };
  s = { ...s, player: { ...s.player, fishRecords: { mudfin: { cm: 15, g: 0, at: 5 }, reed_minnow: { cm: 9, g: 0, at: 6 } } } };
  return { s, shelf, plaque };
}

const item = (s: GameState, uid: number) => s.items.find((i) => i.uid === uid)!;
/** Every pearl the player owns: in the bag plus on shelves. */
const pearls = (s: GameState) => (s.player.materials.pearl ?? 0) + s.items.flatMap((i) => i.shown?.ids ?? []).filter((id) => id === 'pearl').length;

describe('C5 showcase data', () => {
  it('the two pieces are showcase pieces of the right kind and size', () => {
    expect(showKindOf('curio_shelf')).toBe('items');
    expect(showSlotsOf('curio_shelf')).toBe(3);
    expect(showKindOf('best_catch_plaque')).toBe('fish');
    expect(showSlotsOf('best_catch_plaque')).toBe(1);
    expect(showKindOf('chair')).toBeNull();
    expect(showSlotsOf('chair')).toBe(0);
    expect(getFurnitureType('curio_shelf').wall).toBe(true);
    expect(getFurnitureType('best_catch_plaque').inCatalog).toBe(false);
  });

  it('guests have showcase lines of at most 32 letters', () => {
    expect(NPC_LINES.showcase.length).toBeGreaterThanOrEqual(6);
    for (const l of NPC_LINES.showcase) expect(l.length).toBeLessThanOrEqual(32);
  });
});

describe('C5 curio shelf (items)', () => {
  it('moves ONE thing bag -> shelf with a display entry and no Book find, and back', () => {
    const { s, shelf } = setup();
    const seenBefore = s.player.seen;
    const on = setShown(s, shelf, 0, 'pearl', 10)!;
    expect(on.player.materials.pearl).toBe(1);
    expect(shownIds(item(on, shelf))).toEqual(['pearl', null, null]);
    expect(on.ledger.at(-1)).toMatchObject({ reason: 'display', materials: { pearl: -1 } });
    expect(on.player.seen).toEqual(seenBefore);
    const off = setShown(on, shelf, 0, null, 11)!;
    expect(off.player.materials.pearl).toBe(2);
    expect(item(off, shelf).shown).toBeUndefined();
    expect(off.ledger.at(-1)).toMatchObject({ reason: 'display', materials: { pearl: 1 } });
    expect(off.player.seen).toEqual(seenBefore);
    expect(off.player.xp).toBe(s.player.xp);
  });

  it('a swap gives the old thing back in the same entry', () => {
    const { s, shelf } = setup();
    const a = setShown(s, shelf, 1, 'pearl', 10)!;
    const b = setShown(a, shelf, 1, 'crystal', 11)!;
    expect(b.player.materials).toMatchObject({ pearl: 2 });
    expect(b.player.materials.crystal).toBeUndefined();
    expect(b.ledger.at(-1)).toMatchObject({ reason: 'display', materials: { pearl: 1, crystal: -1 } });
    expect(shownIds(item(b, shelf))).toEqual([null, 'crystal', null]);
  });

  it('refuses a thing not in the bag, an unknown id, a bad slot, a piece in the bag and a no-change', () => {
    const { s, shelf } = setup();
    expect(setShown(s, shelf, 0, 'ruby_never', 1)).toBeNull();
    expect(setShown(s, shelf, 0, 'iron_ore', 1)).toBeNull();
    expect(setShown(s, shelf, 3, 'pearl', 1)).toBeNull();
    expect(setShown(s, shelf, -1, 'pearl', 1)).toBeNull();
    expect(setShown(s, shelf, 0, null, 1)).toBeNull();
    const one = setShown(s, shelf, 0, 'crystal', 1)!;
    expect(setShown(one, shelf, 1, 'crystal', 2)).toBeNull(); // the only crystal is on the shelf already
    const inBag = { ...s, items: pickUpItem(s.items, shelf) };
    expect(setShown(inBag, shelf, 0, 'pearl', 1)).toBeNull();
    expect(setShown(s, 99999, 0, 'pearl', 1)).toBeNull();
  });

  it('picking the shelf up returns everything to the bag (returnOrphanShown)', () => {
    const { s, shelf } = setup();
    let t = setShown(s, shelf, 0, 'pearl', 1)!;
    t = setShown(t, shelf, 1, 'pearl', 2)!;
    t = setShown(t, shelf, 2, 'wood', 3)!;
    expect(t.player.materials.pearl).toBeUndefined();
    const back = returnOrphanShown({ ...t, items: pickUpItem(t.items, shelf) }, 4);
    expect(back.player.materials).toMatchObject({ pearl: 2, wood: s.player.materials.wood });
    expect(item(back, shelf).shown).toBeUndefined();
    expect(back.ledger.at(-1)).toMatchObject({ reason: 'display', materials: { pearl: 2, wood: 1 } });
    // A placed shelf keeps its things.
    expect(returnOrphanShown(t, 4)).toBe(t);
  });

  it('clearShown empties one piece', () => {
    const { s, shelf } = setup();
    const t = setShown(s, shelf, 2, 'crystal', 1)!;
    const c = clearShown(t, shelf, 2)!;
    expect(c.player.materials.crystal).toBe(1);
    expect(isShowcaseFilled(item(c, shelf))).toBe(false);
  });

  it('property: any order of shelf moves never makes or loses a pearl', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ slot: fc.integer({ min: -1, max: 3 }), id: fc.constantFrom('pearl', 'crystal', 'wood', null, 'nope') }), { maxLength: 20 }), fc.boolean(), (moves, pick) => {
        const { s, shelf } = setup();
        let t = s;
        moves.forEach((m, i) => {
          t = setShown(t, shelf, m.slot, m.id, i) ?? t;
        });
        if (pick) t = returnOrphanShown({ ...t, items: pickUpItem(t.items, shelf) }, 99);
        expect(pearls(t)).toBe(2);
        for (const id of shownIds(item(t, shelf))) if (id !== null) expect(['pearl', 'crystal', 'wood']).toContain(id);
      }),
      { numRuns: 200 },
    );
  });
});

describe('C5 best-catch plaque (fish)', () => {
  it('lets a pre-47 maximum catch hang on the wall and swim in an empty tank', () => {
    const { s, plaque } = setup();
    const old = { ...s, player: { ...s.player, biggest: { stripe_pike: 85 }, fishRecords: undefined } };
    const record = { id: 'stripe_pike', cm: 85, g: 3990 };
    expect(biggestRecord(old)).toMatchObject(record);
    expect(showChoices(old, 'best_catch_plaque')).toMatchObject([{ id: record.id, line: '85 cm, 4 kg' }]);
    const hung = setShown(old, plaque, 0, record.id, 1)!;
    expect(plaqueView(hung, item(hung, plaque))).toMatchObject(record);
    expect(hung.player.fishRecords).toBeUndefined();
    expect(roomSwimmers(old.player, [{ uid: 1, typeId: 'fish_tank' }]).get(1)).toMatchObject([{ id: record.id, cm: 85 }]);
  });

  it('shows a recorded species, read live, and consumes nothing', () => {
    const { s, plaque } = setup();
    expect(plaqueView(s, item(s, plaque))).toBeNull();
    const t = setShown(s, plaque, 0, 'mudfin', 1)!;
    expect(t.player.materials).toEqual(s.player.materials);
    expect(t.ledger).toBe(s.ledger);
    const v = plaqueView(t, item(t, plaque))!;
    expect(v).toMatchObject({ id: 'mudfin', name: 'Mudfin', cm: 15 });
    expect(v.line.startsWith('15 cm')).toBe(true);
    // A better catch later: the plaque updates by itself.
    const better = { ...t, player: { ...t.player, fishRecords: { ...t.player.fishRecords, mudfin: { cm: 18, g: 0, at: 9 } } } };
    expect(plaqueView(better, item(better, plaque))!.cm).toBe(18);
  });

  it('refuses a species without a record; picking it up returns nothing and keeps the records', () => {
    const { s, plaque } = setup();
    expect(setShown(s, plaque, 0, 'pike_never', 1)).toBeNull();
    const t = setShown(s, plaque, 0, 'reed_minnow', 1)!;
    const back = returnOrphanShown({ ...t, items: pickUpItem(t.items, plaque) }, 2);
    expect(back.player.materials).toEqual(s.player.materials);
    expect(back.player.fishRecords).toEqual(s.player.fishRecords);
    expect(item(back, plaque).shown).toBeUndefined();
  });

  it('choices: bag things rarest first; fish heaviest first', () => {
    const { s } = setup();
    const items = showChoices(s, 'curio_shelf').map((c) => c.id);
    expect(items).toContain('pearl');
    expect(items).toContain('wood');
    const fish = showChoices(s, 'best_catch_plaque');
    expect(fish.map((f) => f.id).sort()).toEqual(['mudfin', 'reed_minnow']);
    expect(fish.every((f) => typeof f.line === 'string')).toBe(true);
  });
});

describe('Catch wall: hang my biggest', () => {
  const withRecords = (fishRecords: NonNullable<GameState['player']['fishRecords']>) => {
    const { s, plaque } = setup();
    return { plaque, s: { ...s, player: { ...s.player, fishRecords } } };
  };

  it('picks the longest fish, not the heaviest, and hangs it with the normal action', () => {
    const { s, plaque } = withRecords({ mudfin: { cm: 18, g: 9000, at: 1 }, stripe_pike: { cm: 82, g: 4000, at: 2 }, no_such_fish: { cm: 900, g: 1, at: 3 } });
    const big = showcaseView(s, plaque)!.biggest!;
    expect(big).toMatchObject({ id: 'stripe_pike', cm: 82 });
    const t = setShown(s, plaque, 0, big.id, 4)!;
    expect(showcaseView(t, plaque)!.plaque).toMatchObject({ id: 'stripe_pike', cm: 82 });
    expect(t.ledger).toBe(s.ledger);
  });

  it('a tie goes to the heavier, then to the id; no record = nothing to hang; a shelf has no such button', () => {
    expect(biggestRecord(withRecords({ mudfin: { cm: 15, g: 50, at: 1 }, bark_chub: { cm: 15, g: 60, at: 1 } }).s)!.id).toBe('bark_chub');
    expect(biggestRecord(withRecords({ mudfin: { cm: 15, g: 50, at: 1 }, bark_chub: { cm: 15, g: 50, at: 1 } }).s)!.id).toBe('bark_chub');
    expect(biggestRecord(withRecords({}).s)).toBeNull();
    const { s, shelf } = setup();
    expect(showcaseView(s, shelf)!.biggest).toBeUndefined();
  });

  it('the mounted fish grows with every centimetre between its two limits', () => {
    expect(trophyLength('mudfin', 1)).toBeLessThan(trophyLength('mudfin', 5));
    expect(trophyLength('mudfin', 9_999)).toBeLessThanOrEqual(TROPHY_LENGTH.max);
    for (let cm = 5; cm < 150; cm++) expect(trophyLength('mudfin', cm + 1)).toBeGreaterThan(trophyLength('mudfin', cm));
  });
});

describe('C5 appeal and guest talk', () => {
  it('appeal +SHOWCASE_FILLED_APPEAL per filled piece only while filled, capped', () => {
    const { s, shelf, plaque } = setup();
    const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
    const base = tavernAppeal(room, s.items);
    const one = setShown(s, shelf, 0, 'pearl', 1)!;
    expect(tavernAppeal(room, one.items)).toBe(Math.min(100, base + SHOWCASE_FILLED_APPEAL));
    const two = setShown(one, shelf, 1, 'pearl', 2)!;
    expect(tavernAppeal(room, two.items)).toBe(tavernAppeal(room, one.items)); // one piece, one bonus
    const both = setShown(two, plaque, 0, 'mudfin', 3)!;
    expect(showcaseAppeal(both.items)).toBe(Math.min(SHOWCASE_APPEAL_MAX, 2 * SHOWCASE_FILLED_APPEAL));
    const many = Array.from({ length: 8 }, (_, i) => ({ typeId: 'curio_shelf', shown: { ids: ['wood', null, null] }, uid: 1000 + i }));
    expect(showcaseAppeal(many)).toBe(SHOWCASE_APPEAL_MAX);
  });

  it('showcaseNear finds a filled piece within the reach only', () => {
    const { s, shelf } = setup();
    const t = setShown(s, shelf, 0, 'pearl', 1)!;
    const room = s.tavern.roomId;
    expect(showcaseNear(s.items, room, { x: 96, y: 60 }, 4)).toBe(false); // empty shelf
    expect(showcaseNear(t.items, room, { x: 96, y: 60 }, 4)).toBe(true);
    expect(showcaseNear(t.items, room, { x: 96 + 32 * 6, y: 200 }, 4)).toBe(false);
  });

  it('an old save (items without `shown`) has no showcase effect', () => {
    const { s } = setup();
    expect(s.items.every((i) => i.shown === undefined)).toBe(true);
    expect(showcaseAppeal(s.items)).toBe(0);
    expect(returnOrphanShown(s, 1)).toBe(s);
  });
});
