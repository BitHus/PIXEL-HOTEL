// RB11 SHOW THE TREASURE (treasure.ts): which things may be the card's treasure, and only while the save holds them.
import { describe, expect, it } from 'vitest';
import type { GameState } from './gameState.ts';
import { JEWEL_IDS } from './jewels.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { cardTreasure, chooseTreasure, isTreasureId, treasureHeld, treasureInfo } from './treasure.ts';

const withBag = (materials: Record<string, number>): GameState => applyChange(createNewPlayer(), { reason: 'debug', materials }, 1)!;

describe('RB11 treasure ids', () => {
  it('the six jewels, the Sevenfold and the legendary blocks; nothing else', () => {
    for (const id of [...JEWEL_IDS, 'sevenfold', 'hearthstar', 'moonwell']) expect(isTreasureId(id)).toBe(true);
    for (const id of ['crystal', 'wood', 'sunward_setting', 'jewel_plinth', '', 5, null, undefined]) expect(isTreasureId(id)).toBe(false);
    expect(treasureInfo('sevenfold')).toMatchObject({ id: 'sevenfold', name: 'Sevenfold', rank: 'legendary' });
    expect(treasureInfo('wood')).toBeNull();
  });
});

describe('RB11 held (bag, showcase, room block)', () => {
  it('in the bag', () => {
    expect(treasureHeld(withBag({ sunvault: 1 }), 'sunvault')).toBe(true);
    expect(treasureHeld(createNewPlayer(), 'sunvault')).toBe(false);
  });
  it('on a showcase (the plinth) or as a block in a room', () => {
    const s = createNewPlayer();
    const plinth = { ...s, items: [...s.items, { uid: 999, typeId: 'jewel_plinth', roomId: s.tavern.roomId, x: 96, y: 160, facing: 'down', shown: { ids: ['sevenfold'] } }] } as GameState;
    expect(treasureHeld(plinth, 'sevenfold')).toBe(true);
    const room = s.rooms[0]!;
    const placed = { ...s, rooms: [{ ...room, blocks: { '2,3': [{ id: 'moonwell' }] } }, ...s.rooms.slice(1)] } as GameState;
    expect(treasureHeld(placed, 'moonwell')).toBe(true);
    expect(treasureHeld(placed, 'hearthstar')).toBe(false);
  });
});

describe('RB11 choose and show', () => {
  it('a held treasure is chosen and shown; not held or no treasure = refused; null clears', () => {
    const s = withBag({ cinderheart: 1, crystal: 5 });
    const on = chooseTreasure(s, 'cinderheart')!;
    expect(on.player.treasure).toBe('cinderheart');
    expect(cardTreasure(on)).toBe('cinderheart');
    expect(chooseTreasure(s, 'sevenfold')).toBeNull();
    expect(chooseTreasure(s, 'crystal')).toBeNull();
    const off = chooseTreasure(on, null)!;
    expect(off.player).not.toHaveProperty('treasure');
    expect(cardTreasure(off)).toBeNull();
    expect(chooseTreasure(s, null)).toBe(s);
  });
  it('a treasure that left the save drops off the card (the choice stays)', () => {
    const on = chooseTreasure(withBag({ cinderheart: 1 }), 'cinderheart')!;
    const spent = applyChange(on, { reason: 'debug', materials: { cinderheart: -1 } }, 2)!;
    expect(spent.player.treasure).toBe('cinderheart');
    expect(cardTreasure(spent)).toBeNull();
  });
});
