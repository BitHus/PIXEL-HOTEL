import { describe, expect, it } from 'vitest';
import { fillCask } from './casks.ts';
import { furnishCellar } from './cellarFurnishing.ts';
import { buildCellar } from './cellarRooms.ts';
import { CELLAR_BUILD_COST, CELLAR_UNLOCK_LEVEL } from './config.ts';
import { canPlace, getFurnitureType, pickUpItem, roomBlockers, standPointFor } from './furniture.ts';
import { innTravel } from './innDoors.ts';
import { applyChange } from './ledger.ts';
import { buildNavGrid, lineOfSight } from './nav.ts';
import { arrangeState, createNewPlayer } from './newPlayer.ts';
import { readSave, toSaveText } from './save.ts';

function starter() {
  const s = createNewPlayer(undefined, 0);
  const rich = applyChange(s, { reason: 'debug', gems: CELLAR_BUILD_COST, materials: { root_ale: 1 } }, 1)!;
  const built = buildCellar({ ...rich, player: { ...rich.player, level: CELLAR_UNLOCK_LEVEL } }, 2)!;
  const room = built.rooms.find(r => r.id === built.player.cellarRoomId)!;
  const rack = built.items.find(i => i.roomId === room.id)!;
  return { built, room, rack };
}

describe('cellar stores', () => {
  it('gives real furniture in one ledger entry without disturbing a working rack or paying currency', () => {
    const { built, room, rack } = starter();
    const active = fillCask(built, rack.uid, 0, 'root_ale', 1, 3)!;
    const next = furnishCellar(active, 4);
    expect(next.items.find(i => i.uid === rack.uid)).toBe(rack);
    expect(next.tavern.casks).toEqual([{ rackUid: rack.uid, slot: 0, drink: 'root_ale', mugs: 1, startedAt: 3 }]);
    expect(next.player.wallet).toEqual(active.player.wallet);
    const stores = next.items.slice(active.items.length);
    expect(stores.map(i => i.typeId).sort()).toEqual(['barrel', 'barrel', 'barrel', 'crate', 'crate']);
    expect(next.player.xp).toBe(active.player.xp);
    expect(next.ledger.slice(active.ledger.length)).toMatchObject([{ reason: 'start', furnitureUids: stores.map(i => i.uid) }]);
    for (const piece of stores) {
      expect(piece.roomId).toBe(room.id);
      expect(canPlace(room, next.items.filter(i => i !== piece), getFurnitureType(piece.typeId), piece.x, piece.y, piece.facing)).toBe(true);
    }
  });

  it('leaves the full middle aisle, exit and both rack approaches clear', () => {
    const { built, room, rack } = starter();
    const next = furnishCellar(built, 3);
    // The rack you buy fits beside the two loose casks.
    const second = { ...rack, uid: next.nextUid, typeId: 'keg_rack', x: 192 };
    const type = getFurnitureType(second.typeId);
    expect(canPlace(room, next.items, type, second.x, second.y, second.facing)).toBe(true);
    const grid = buildNavGrid(room, roomBlockers(room, [...next.items, second]));
    const entry = innTravel(next, next.tavern.roomId, 'tavern_to_cellar')!;
    expect(lineOfSight(grid, entry.stepTo, entry.point)).toBe(true);
    for (const piece of [rack, second]) expect(lineOfSight(grid, entry.stepTo, standPointFor(piece, getFurnitureType(piece.typeId)))).toBe(true);
    expect(lineOfSight(grid, { x: 16, y: room.h / 2 }, { x: room.w - 16, y: room.h / 2 })).toBe(true);
  });

  it('never restores cleared furniture, even after a save round trip', () => {
    const { built } = starter();
    const next = furnishCellar(built, 3);
    expect(furnishCellar(next, 4)).toBe(next);
    let items = next.items;
    for (const piece of next.items.slice(built.items.length)) items = pickUpItem(items, piece.uid);
    const save = readSave(toSaveText(arrangeState({ ...next, items }), 5));
    if (!save.ok) throw new Error(save.problem);
    expect(save.state.player.seen['cellar:furnished']).toEqual({ firstSeenAt: 3, count: 1 });
    expect(furnishCellar(save.state, 6)).toBe(save.state);
  });

  it('still furnishes a cellar built before SAVE 78, with its one keg rack', () => {
    const { built, room, rack } = starter();
    const other = built.items.find(i => i.roomId === room.id && i !== rack)!;
    const old = { ...built, items: built.items.filter(i => i !== other).map(i => i === rack ? { ...rack, typeId: 'keg_rack', x: 128 } : i) };
    const next = furnishCellar(old, 4);
    expect(next.items.length).toBe(old.items.length + 5);
    expect(next.items.filter(i => i.typeId === 'keg_rack')).toHaveLength(1);
    expect(next.items.some(i => i.typeId === 'cellar_cask')).toBe(false);
  });

  it('leaves missing, upgraded and customised rooms alone', () => {
    const { built, room, rack } = starter();
    const fresh = createNewPlayer(undefined, 0);
    expect(furnishCellar(fresh, 1)).toBe(fresh);
    const unknownRack = { ...built, ledger: built.ledger.filter(e => e.reason !== 'build') };
    expect(furnishCellar(unknownRack, 4)).toBe(unknownRack);
    for (const change of [{ level: 2 as const }, { floorCells: { '0,1': 'stone' } }, { wallStyle: 'brick' }, { private: true }]) {
      const state = { ...built, rooms: built.rooms.map(r => r === room ? { ...room, ...change } : r) };
      expect(furnishCellar(state, 4)).toBe(state);
    }
    for (const items of [
      built.items.map(i => i === rack ? { ...rack, y: 96 } : i),
      built.items.map(i => i === rack ? { ...rack, uid: built.nextUid } : i),
      [...built.items, { ...rack, typeId: 'crate', uid: built.nextUid, x: 16 }],
      pickUpItem(built.items, rack.uid),
    ]) {
      const state = { ...built, items };
      expect(furnishCellar(state, 4)).toBe(state);
    }
  });
});
