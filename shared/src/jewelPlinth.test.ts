// RB4 JEWEL PLINTH (docs/ROADMAP.md RB4, docs/RESEARCH-RARE-BLOCKS-19DEC.md item 14): a showcase of kind 'jewel' (showcase.ts). ONE jewel block
// moves bag -> plinth -> bag through the ledger ('display'); nothing else stands on it; it is never made, lost or doubled; no gems or gold.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { getRecipe } from './crafting.ts';
import { getFurnitureType, pickUpItem } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { JEWEL_IDS } from './jewels.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { viewShown } from './net/visitRoom.ts';
import { clearShown, isShowableId, returnOrphanShown, setShown, showcaseView, showChoices, showKindOf, showSlotsOf, shownIds, visitShowcaseView } from './showcase.ts';

/** A new game with a plinth in the tavern and one plinth in the hotel room; two sunvaults, one stillfrost and some crystal in the bag. */
function setup(): { s: GameState; plinth: number; hotelPlinth: number } {
  let s = createNewPlayer();
  s = applyChange(s, { reason: 'debug', addFurniture: ['jewel_plinth', 'jewel_plinth'], materials: { sunvault: 2, stillfrost: 1, crystal: 3 } }, 1)!;
  const [a, b] = s.items.filter((i) => i.typeId === 'jewel_plinth').map((i) => i.uid);
  s = { ...s, items: s.items.map((i) => (i.uid === a ? { ...i, roomId: s.tavern.roomId, x: 96, y: 160 } : i.uid === b ? { ...i, roomId: s.player.hotelRoomId, x: 96, y: 160 } : i)) };
  return { s, plinth: a!, hotelPlinth: b! };
}

const item = (s: GameState, uid: number) => s.items.find((i) => i.uid === uid)!;
/** Every jewel `id` the player owns: in the bag plus on show. */
const owned = (s: GameState, id: string) => ((s.player.materials as Record<string, number>)[id] ?? 0) + s.items.flatMap((i) => i.shown?.ids ?? []).filter((x) => x === id).length;

describe('RB4 jewel plinth data', () => {
  it('is a one-slot jewel showcase, crafted at the carpentry bench, never in the catalog', () => {
    expect(showKindOf('jewel_plinth')).toBe('jewel');
    expect(showSlotsOf('jewel_plinth')).toBe(1);
    const t = getFurnitureType('jewel_plinth');
    expect(t.inCatalog).toBe(false);
    expect(t.wall).toBe(false);
    expect(t.placeIn).toBe('both');
    const r = getRecipe('jewel_plinth')!;
    expect(r.station).toBe('carpentry');
    expect(r.inputs).toEqual({ marble: 4, gold_nugget: 2, crystal: 1 });
  });

  it('only the six jewel blocks and (RB11) the Sevenfold are showable on it', () => {
    for (const id of [...JEWEL_IDS, 'sevenfold']) expect(isShowableId('jewel', id)).toBe(true);
    for (const id of ['crystal', 'pearl', 'hearthstar', 'moonwell', 'sunward_setting', 'stone', 'mudfin', 'nope']) expect(isShowableId('jewel', id)).toBe(false);
  });
});

describe('RB11 the Sevenfold on the plinth', () => {
  it('moves out of the bag onto the plinth and back, and a visitor sees it', () => {
    const start = setup();
    const uid = start.plinth;
    const s = applyChange(start.s, { reason: 'debug', materials: { sevenfold: 1 } }, 1)!;
    expect(showChoices(s, 'jewel_plinth')[0]!.id).toBe('sevenfold'); // legendary first
    const on = setShown(s, uid, 0, 'sevenfold', 2)!;
    expect(on).not.toBeNull();
    expect(on.player.materials.sevenfold ?? 0).toBe(0);
    expect(shownIds(item(on, uid))).toEqual(['sevenfold']);
    expect(viewShown({ typeId: 'jewel_plinth', shown: ['sevenfold'] })).toEqual({ ids: ['sevenfold'] });
    const back = setShown(on, uid, 0, null, 3)!;
    expect(back.player.materials.sevenfold).toBe(1);
  });
});

describe('RB4 jewel plinth (put on, take back)', () => {
  it('a jewel moves out of the bag onto the plinth and back, one ledger entry each, no gems or gold', () => {
    const { s, plinth } = setup();
    const on = setShown(s, plinth, 0, 'sunvault', 2)!;
    expect(on.player.materials.sunvault).toBe(1);
    expect(shownIds(item(on, plinth))).toEqual(['sunvault']);
    expect(on.ledger.at(-1)).toMatchObject({ reason: 'display', materials: { sunvault: -1 } });
    expect(on.player.wallet).toEqual(s.player.wallet);
    const off = setShown(on, plinth, 0, null, 3)!;
    expect(off.player.materials.sunvault).toBe(2);
    expect(item(off, plinth).shown).toBeUndefined();
    expect(off.player.wallet).toEqual(s.player.wallet);
  });

  it('a swap puts the old jewel back in the same entry', () => {
    const { s, plinth } = setup();
    const t = setShown(setShown(s, plinth, 0, 'sunvault', 2)!, plinth, 0, 'stillfrost', 3)!;
    expect(t.player.materials.sunvault).toBe(2);
    expect(t.player.materials.stillfrost ?? 0).toBe(0);
    expect(shownIds(item(t, plinth))).toEqual(['stillfrost']);
    expect(t.ledger.at(-1)).toMatchObject({ reason: 'display', materials: { sunvault: 1, stillfrost: -1 } });
  });

  it('refuses a non-jewel, a jewel not in the bag, a bad slot, a plinth in the bag', () => {
    const { s, plinth } = setup();
    expect(setShown(s, plinth, 0, 'crystal', 2)).toBeNull();
    expect(setShown(s, plinth, 0, 'tarnwater', 2)).toBeNull();
    expect(setShown(s, plinth, 1, 'sunvault', 2)).toBeNull();
    expect(setShown({ ...s, items: pickUpItem(s.items, plinth) }, plinth, 0, 'sunvault', 2)).toBeNull();
    expect(setShown(s, plinth, 0, null, 2)).toBeNull();
  });

  it('works in the hotel room too', () => {
    const { s, hotelPlinth } = setup();
    expect(shownIds(item(setShown(s, hotelPlinth, 0, 'stillfrost', 2)!, hotelPlinth))).toEqual(['stillfrost']);
  });

  it('picking the plinth up gives the jewel back (returnOrphanShown); clearShown empties it', () => {
    const { s, plinth } = setup();
    const on = setShown(s, plinth, 0, 'sunvault', 2)!;
    const back = returnOrphanShown({ ...on, items: pickUpItem(on.items, plinth) }, 3);
    expect(back.player.materials.sunvault).toBe(2);
    expect(item(back, plinth).shown).toBeUndefined();
    const cleared = clearShown(on, plinth, 4)!;
    expect(cleared.player.materials.sunvault).toBe(2);
  });

  it('the panel offers only the jewels in the bag', () => {
    const { s, plinth } = setup();
    expect(showChoices(s, 'jewel_plinth').map((c) => c.id).sort()).toEqual(['stillfrost', 'sunvault']);
    const v = showcaseView(setShown(s, plinth, 0, 'sunvault', 2)!, plinth)!;
    expect(v.kind).toBe('jewel');
    expect(v.slots[0]).toMatchObject({ id: 'sunvault', name: 'Sunvault' });
  });

  it('property: no sequence of moves (and a pick-up) makes or loses a jewel', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ uid: fc.boolean(), slot: fc.integer({ min: -1, max: 1 }), id: fc.constantFrom('sunvault', 'stillfrost', 'crystal', 'tarnwater', null) }), { maxLength: 20 }), fc.boolean(), (moves, pick) => {
        const { s, plinth, hotelPlinth } = setup();
        let t = s;
        for (const [n, m] of moves.entries()) t = setShown(t, m.uid ? plinth : hotelPlinth, m.slot, m.id, 10 + n) ?? t;
        if (pick) t = returnOrphanShown({ ...t, items: pickUpItem(pickUpItem(t.items, plinth), hotelPlinth) }, 99);
        expect(owned(t, 'sunvault')).toBe(2);
        expect(owned(t, 'stillfrost')).toBe(1);
        expect(owned(t, 'crystal')).toBe(3);
        expect(t.player.wallet).toEqual(s.player.wallet);
        for (const i of t.items) for (const id of i.shown?.ids ?? []) if (id !== null) expect(JEWEL_IDS as readonly string[]).toContain(id);
      }),
    );
  });
});

describe('RB4 jewel plinth for visitors', () => {
  it('a visitor sees the jewel read only; a non-jewel id in a room view is dropped', () => {
    expect(viewShown({ typeId: 'jewel_plinth', shown: ['sunvault'] })).toEqual({ ids: ['sunvault'] });
    expect(viewShown({ typeId: 'jewel_plinth', shown: ['crystal'] })).toBeUndefined();
    const v = visitShowcaseView({ uid: 5, typeId: 'jewel_plinth', shown: { ids: ['sunvault'] } })!;
    expect(v).toMatchObject({ kind: 'jewel', visit: true, choices: [] });
    expect(v.slots[0]).toMatchObject({ id: 'sunvault', rank: 'ultra_rare' });
  });
});
