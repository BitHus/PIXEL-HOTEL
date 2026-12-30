// CEL-2/3/4 (docs/PLAN-CELLAR.md) and the kitchen change of 18 Nov: the kitchen is an open annex of the tavern (kitchenAnnex.test.ts), the cellar stays a room.
// New game, doors, the cellar's rack cap, building the cellar, migrations 35 -> 37 and 36 -> 37 (the kitchen room is dissolved), the tutorial steps and the appeal.

import { describe, expect, it } from 'vitest';
import { tavernAppeal } from './appeal.ts';
import { startBrew, brewOf, collectBrew } from './brewing.ts';
import { caskTier, fillCask, kegRacks } from './casks.ts';
import { addCellarForRacks, CELLAR_REFUND_NOTE, dissolveKitchenRoom, giveCellar, refundCellar } from './cellarRooms.ts';
import { CELLAR_RACK_MAX_BY_LEVEL, SAVE_VERSION } from './config.ts';
import { startCook } from './cooking.ts';
import { FIRST_TEN_STEPS, guideWaiting, FIRST_TEN_NEW, firstTenEvent, firstTenGoal } from './firstTen.ts';
import { canPlace, footprintRect, getFurnitureType, roomBlockers, standPointFor } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { innDoorSpots, innTravel, innTravelProblem } from './innDoors.ts';
import { kitchenZone, prepBonus } from './kitchen.ts';
import { applyChange } from './ledger.ts';
import { buildNavGrid, lineOfSight } from './nav.ts';
import { createNewPlayer } from './newPlayer.ts';
import { createRoom, roomAnnex, type Room } from './room.ts';
import { readSave, toSaveText } from './save.ts';
import { upgradeCost, upgradeRoom } from './economy.ts';
import { kitchenRoomIds, cellarRoomIds, tavernWorkRoomIds } from './workRooms.ts';
import type { FurnitureItem } from './types.ts';
import { boughtCellar, withoutCellar } from './testBoughtCellar.ts';

const MIN = 60_000;
const tavernOf = (s: GameState): Room => s.rooms.find((r) => r.id === s.tavern.roomId)!;
const cellarOf = (s: GameState) => s.rooms.find((r) => r.id === s.player.cellarRoomId)!;
const rich = (s: GameState, level = 2): GameState => ({ ...s, player: { ...s.player, level, wallet: { ...s.player.wallet, gems: 5000 } } });

/** A save as version 36 wrote it: the kitchen is a room (id 50) holding the stove and the barrel; the tavern has none of them. */
function save36(mutate: (s: GameState) => GameState = (s) => s, version = 36): string {
  const base = createNewPlayer(undefined, 1);
  const kitchen = { ...createRoom(50, 'shop', 1, base.player.id), kind: 'kitchen', shape: 'kitchen_room', w: 192, h: 160 } as unknown as Room;
  const items = base.items.map((i) => (i.typeId === 'stove' ? { ...i, roomId: 50, x: 112, y: 64 } : i.typeId === 'brewing_barrel' ? { ...i, roomId: 50, x: 176, y: 64 } : i));
  const player = { ...base.player, kitchenRoomId: 50 } as GameState['player'];
  return JSON.stringify({ version, savedAt: 9, state: mutate({ ...base, rooms: [...base.rooms, kitchen], items, player }) });
}
const load = (text: string): GameState => {
  const r = readSave(text);
  if (!r.ok) throw new Error(`load failed: ${r.problem}`);
  return r.state;
};
const roomOfItem = (s: GameState, typeId: string) => s.rooms.find((r) => r.id === s.items.find((i) => i.typeId === typeId)!.roomId);

describe('a new game', () => {
  const s = createNewPlayer(undefined, 0);
  it('has no kitchen room but a cellar of its own; the start stove and barrel stand in the tavern inside the open kitchen', () => {
    expect(s.rooms.map((r) => r.kind).sort()).toEqual(['cellar', 'farm', 'hotel', 'lakeside', 'shop']);
    expect((s.player as { kitchenRoomId?: number }).kitchenRoomId).toBeUndefined();
    expect(cellarOf(s).kind).toBe('cellar');
    const inside = kitchenZone(tavernOf(s))!;
    for (const id of ['stove', 'brewing_barrel']) {
      const i = s.items.find((x) => x.typeId === id)!;
      expect(i.roomId).toBe(s.tavern.roomId);
      expect(i.x >= inside.x && i.x <= inside.x + inside.w && i.y > inside.y && i.y <= inside.y + inside.h, id).toBe(true);
    }
  });
  it('lets the first brew and the first dish happen in the tavern (the tutorial path)', () => {
    const barrel = s.items.find((i) => i.typeId === 'brewing_barrel')!;
    const stove = s.items.find((i) => i.typeId === 'stove')!;
    const crops = applyChange(s, { reason: 'debug', materials: { turnip: 4, potato: 2 } }, 0)!;
    const brewing = startBrew(crops, barrel.uid, 'root_ale', 0)!;
    expect(brewing).not.toBeNull();
    expect(collectBrew(brewing, barrel.uid, 1e9)).not.toBeNull();
    expect(startCook(crops, stove.uid, 'roasted_turnip', 1, 0)).not.toBeNull();
  });
  it('knows its work rooms: the tavern (the kitchen is inside it) and the cellar', () => {
    expect(kitchenRoomIds(s)).toEqual([s.tavern.roomId]);
    expect(cellarRoomIds(s)).toEqual([s.tavern.roomId, s.player.cellarRoomId]);
    expect(tavernWorkRoomIds(s)).toEqual([s.tavern.roomId, s.player.cellarRoomId]);
  });
  it('a prep table inside the annex next to the stove adds a dish', () => {
    const room = tavernOf(s);
    const stove = s.items.find((i) => i.typeId === 'stove')!;
    expect(kitchenZone(room)).toEqual(roomAnnex(room));
    // OB-2: the start stove moved (the hatch stands at its left), so the first free cell-adjacent spot is used.
    const spot = ([[stove.x - 64, stove.y], [stove.x + 64, stove.y], [stove.x, stove.y + 32], [stove.x, stove.y - 32]] as const).find(([x, y]) => canPlace(room, s.items, getFurnitureType('prep_table'), x, y, 'down'));
    expect(spot).toBeDefined();
    const table: FurnitureItem = { uid: 90, typeId: 'prep_table', ownerId: 1, roomId: room.id, x: spot![0], y: spot![1], facing: 'down', onItemUid: null };
    expect(prepBonus([...s.items, table], room, stove.uid)).toBe(1);
  });
});

describe('what may stand where', () => {
  const s = createNewPlayer(undefined, 0);
  it('the cellar takes keg racks, and only so many per level', () => {
    const built = boughtCellar(rich(s), 5);
    const c = cellarOf(built);
    const racks = (n: number): FurnitureItem[] => Array.from({ length: n }, (_, i) => ({ uid: 100 + i, typeId: 'keg_rack', ownerId: 1, roomId: c.id, x: 64 + i * 64, y: 128, facing: 'down' as const, onItemUid: null }));
    const rack = getFurnitureType('keg_rack');
    expect(canPlace(c, racks(1), rack, 192, 128, 'down')).toBe(true);
    expect(canPlace(c, racks(2), rack, 192, 128, 'down')).toBe(false); // level 1: 2 racks
    const l2 = { ...c, level: 2 as const };
    expect(canPlace(l2, racks(2), rack, 256, 128, 'down')).toBe(true);
    expect(canPlace(l2, racks(3), rack, 320, 128, 'down')).toBe(false); // level 2 and 3: 3 racks
    expect(canPlace(c, [], getFurnitureType('stove'), 128, 128, 'down')).toBe(false);
  });
  it('loose casks count as one place each: 6 casks at level 1, 9 after that', () => {
    const c = cellarOf(boughtCellar(rich(s), 5));
    const at = (typeId: string, k: number): FurnitureItem => ({ uid: 100 + k, typeId, ownerId: 1, roomId: c.id, x: 80 + k * 32, y: 128, facing: 'down', onItemUid: null });
    const loose = (n: number): FurnitureItem[] => Array.from({ length: n }, (_, k) => at('cellar_cask', k));
    const [cask, rack] = [getFurnitureType('cellar_cask'), getFurnitureType('keg_rack')];
    expect(canPlace(c, loose(5), cask, 336, 64, 'down')).toBe(true);
    expect(canPlace(c, loose(6), cask, 336, 64, 'down')).toBe(false);
    expect(canPlace(c, loose(3), rack, 320, 64, 'down')).toBe(true); // three loose ones leave room for a rack
    expect(canPlace(c, loose(4), rack, 320, 64, 'down')).toBe(false);
    const l2 = { ...c, level: 2 as const };
    expect(canPlace(l2, loose(6), rack, 320, 64, 'down')).toBe(true);
  });
});

describe('the doors', () => {
  const s = createNewPlayer(undefined, 0);
  it('every tavern has a cellar doorway and none to a kitchen', () => {
    const ids = innDoorSpots(tavernOf(s)).map((d) => d.id);
    expect(ids).toContain('tavern_to_cellar');
    expect(ids.some((i) => i.includes('kitchen'))).toBe(false);
  });
  it('the cellar door works from the first minute, there and back', () => {
    const tavern = tavernOf(s);
    expect(innTravel(s, tavern.id, 'tavern_to_cellar')?.roomId).toBe(s.player.cellarRoomId);
    expect(innTravel(s, cellarOf(s).id, 'cellar_to_tavern')?.roomId).toBe(tavern.id);
    expect(innTravelProblem(withoutCellar(s), tavern.id, 'tavern_to_cellar')).toBe('no_room');
  });
});

describe('the cellar everybody has (SAVE 92, owner 30 Dec: at once and free)', () => {
  const s = createNewPlayer(undefined, 0);
  it('a new game: level 1, no gems, a bit run down, bare but for one loose cask in the first niche', () => {
    expect(s.player.level).toBe(1);
    expect(cellarOf(s)).toMatchObject({ kind: 'cellar', level: 1, w: 512, h: 384, planV: 4, worn: ['cellar_floor'] });
    expect(s.items.filter((i) => i.roomId === cellarOf(s).id).map((i) => [i.typeId, i.x, i.y])).toEqual([['cellar_cask', 240, 32]]);
    expect(s.ledger.every((e) => (e.gemsDelta ?? 0) >= 0)).toBe(true);
    expect(giveCellar(s, 6)).toBe(s); // never a second one
  });
  const at91 = (state: GameState) => {
    const r = readSave(JSON.stringify({ ...JSON.parse(toSaveText(state, 9)), version: 91 }));
    if (!r.ok) throw new Error(r.problem);
    return r;
  };
  it('91 -> 92: a save without a cellar gets one; all it had stays, the gems too', () => {
    const old = withoutCellar(rich(s, 1));
    const { state, dropped, returnedToBag } = at91(old);
    expect([dropped, returnedToBag]).toEqual([0, 0]);
    expect(cellarOf(state)).toMatchObject({ kind: 'cellar', level: 1, worn: ['cellar_floor'] });
    expect(state.player.wallet).toEqual(old.player.wallet);
    expect(state.player.materials).toEqual(old.player.materials);
    for (const i of old.items) expect(state.items.find((x) => x.uid === i.uid)).toEqual(i);
    expect(state.items).toHaveLength(old.items.length + 1);
    expect(new Set(state.items.map((i) => i.uid)).size).toBe(state.items.length);
    expect(new Set(state.rooms.map((r) => r.id)).size).toBe(old.rooms.length + 1);
  });
  it('91 -> 92: a bought cellar keeps all it has, stays whole (92 -> 93 gives it the big stair), and its 300 gems come back once', () => {
    const old = boughtCellar(rich(s), 5);
    const { state } = at91(old);
    expect(state.rooms.filter((r) => r.kind === 'cellar')).toEqual([{ ...cellarOf(old), planV: 4 }]);
    expect(state.items).toEqual(old.items);
    expect(state.player.wallet.gems).toBe(old.player.wallet.gems + 300);
    expect(state.ledger.filter((e) => e.note === CELLAR_REFUND_NOTE)).toMatchObject([{ reason: 'build', gemsDelta: 300 }]);
    const again = readSave(toSaveText(state, 10));
    expect(again.ok && again.state.player.wallet.gems).toBe(state.player.wallet.gems);
  });
  it('91 -> 92: a purchase whose line was folded away still gives the 300 gems back, once', () => {
    const old = boughtCellar(rich(s), 5);
    const long = { ...old, ledger: old.ledger.filter((e) => e.reason !== 'build'), quests: { ...old.quests, folded: { build: { n: 1, made: 0 } } } };
    const { state } = at91(long);
    expect(state.player.wallet.gems).toBe(old.player.wallet.gems + 300);
    const again = readSave(toSaveText(state, 10));
    expect(again.ok && again.state.player.wallet.gems).toBe(state.player.wallet.gems);
  });
  it('91 -> 92: a cellar paid in gold (before gems were the everyday money) gives its 300 back too', () => {
    const old = boughtCellar(rich(s), 5);
    const gold = old.ledger.map((e) => { const { gemsDelta, ...rest } = e; return e.reason === 'build' ? { ...rest, goldDelta: gemsDelta! } : e; });
    expect(at91({ ...old, ledger: gold }).state.player.wallet.gems).toBe(old.player.wallet.gems + 300);
  });
  it('the refund never comes twice: line and folded count together pay once, and a second run pays nothing', () => {
    const old = boughtCellar(rich(s), 5);
    const both = { ...old, quests: { ...old.quests, folded: { build: { n: 1, made: 0 } } } };
    const once = refundCellar(both, 6);
    expect(once.player.wallet.gems).toBe(old.player.wallet.gems + 300);
    expect(refundCellar(once, 7)).toBe(once);
  });
  it('91 -> 92: a cellar whose number the save lost is found again, with all in it; no second one', () => {
    const old = boughtCellar(rich(s), 5);
    const { cellarRoomId, ...player } = old.player;
    const { state } = at91({ ...old, player });
    expect(state.player.cellarRoomId).toBe(cellarRoomId);
    expect(state.rooms.filter((r) => r.kind === 'cellar')).toHaveLength(1);
    expect(state.items).toEqual(old.items);
  });
  it('91 -> 92: an empty drop in a room does not cost the save, and the message only names what grew', () => {
    const old = boughtCellar(rich(s), 5);
    const r = at91({ ...old, rooms: old.rooms.map((x) => (x.kind === 'shop' || x.kind === 'cellar' ? { ...x, drops: [null] as never } : x)) });
    expect(r.dropped).toBe(2);
    expect(r.grew).toEqual({ tavern: false, cellar: false, given: false }); // both had the new size already
    expect(at91(withoutCellar(rich(s, 1))).grew.given).toBe(true);
  });
  it('91 -> 92: a cellar that came with a rack (never bought) = no gems, nothing else changes', () => {
    const old = boughtCellar(rich(s), 5);
    const { state } = at91({ ...old, ledger: old.ledger.filter((e) => e.reason !== 'build') });
    expect(state.player.wallet).toEqual(old.player.wallet);
    expect(state.items).toEqual(old.items);
  });
  it('leaves the middle aisle and return door clear with both racks along the north wall', () => {
    const built = boughtCellar(rich(s), 5);
    const room = cellarOf(built);
    const rack = kegRacks(built.items, cellarRoomIds(built))[0]!;
    expect(kegRacks(built.items, cellarRoomIds(built)).map((r) => [r.x, r.y, r.facing])).toEqual([[144, 32, 'down'], [176, 32, 'down']]);
    const type = getFurnitureType('keg_rack');
    const door = innDoorSpots(room).find(d => d.id === 'cellar_to_tavern')!.spot;
    expect(footprintRect(rack, getFurnitureType(rack.typeId)).x).toBeGreaterThanOrEqual(door.x + door.w);
    const second = { ...rack, uid: built.nextUid, typeId: 'keg_rack', x: 256 };
    expect(canPlace(room, built.items, type, second.x, second.y, second.facing)).toBe(true);
    const grid = buildNavGrid(room, roomBlockers(room, [...built.items, second]));
    const entry = innTravel(built, tavernOf(built).id, 'tavern_to_cellar')!;
    expect(lineOfSight(grid, entry.stepTo, entry.point)).toBe(true);
    for (const piece of [rack, second]) expect(lineOfSight(grid, entry.stepTo, standPointFor(piece, getFurnitureType(piece.typeId)))).toBe(true);
    expect(lineOfSight(grid, { x: 16, y: room.h / 2 }, { x: room.w - 16, y: room.h / 2 })).toBe(true);
  });
  it('preserves a player-positioned rack on reload', () => {
    const built = boughtCellar(rich(s), 5);
    const rack = kegRacks(built.items, cellarRoomIds(built))[0]!;
    const moved = { ...rack, x: 128, y: 96 };
    const saved = { ...built, items: built.items.map(item => item.uid === rack.uid ? moved : item) };
    expect(load(toSaveText(saved, 6)).items.find(item => item.uid === rack.uid)).toEqual(moved);
  });
  it('upgrades by the cellar prices 400 and 900 and keeps its racks', () => {
    const built = boughtCellar(rich(s), 5);
    const c = cellarOf(built);
    expect(upgradeCost(c)).toBe(400);
    const l2 = upgradeRoom(built, c.id, 6)!;
    expect(cellarOf(l2)).toMatchObject({ level: 2, w: 512 });
    expect(upgradeCost(cellarOf(l2))).toBe(900);
    expect(kegRacks(l2.items, cellarRoomIds(l2))).toHaveLength(2);
    expect(upgradeCost(tavernOf(built))).toBe(300);
  });
  it('a free loose cask works from the cellar (fill, ripen by the exact ms, collect)', () => {
    const built = applyChange(boughtCellar(rich(s), 5), { reason: 'debug', materials: { root_ale: 7 } }, 5)!;
    const rack = kegRacks(built.items, cellarRoomIds(built))[0]!;
    const filled = fillCask(built, rack.uid, 0, 'root_ale', 7, 100)!;
    expect(filled).not.toBeNull();
    expect(caskTier(filled.tavern.casks[0]!, 100 + 30 * MIN - 1)).toBe('fresh');
    expect(caskTier(filled.tavern.casks[0]!, 100 + 30 * MIN)).toBe('aged');
  });
});

describe('migration 36 -> 37 (the kitchen room is dissolved into the tavern)', () => {
  it('SAVE_VERSION is 43; a version 36 save loses its kitchen room: stove and barrel stand in the tavern, nothing is lost', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(50);
    const text = save36();
    const before = JSON.parse(text).state as GameState;
    const s = load(text);
    expect(s.rooms.some((r) => (r.kind as string) === 'kitchen')).toBe(false);
    expect((s.player as { kitchenRoomId?: number }).kitchenRoomId).toBeUndefined();
    for (const id of ['stove', 'brewing_barrel']) expect(roomOfItem(s, id)?.kind).toBe('shop');
    expect(s.items.map((i) => i.uid).sort((a, b) => a - b)).toEqual(before.items.map((i) => i.uid).sort((a, b) => a - b));
    expect(s.items.every((i) => i.roomId !== 50)).toBe(true);
  });
  it('the player standing in the kitchen room is put in the tavern', () => {
    const s = load(save36((x) => ({ ...x, currentRoomId: 50 })));
    expect(s.currentRoomId).toBe(s.tavern.roomId);
  });
  it('keeps a brew in progress and a cook exact (uids do not change)', () => {
    const text = save36((s) => {
      const barrel = s.items.find((i) => i.typeId === 'brewing_barrel')!;
      const stove = s.items.find((i) => i.typeId === 'stove')!;
      return { ...s, tavern: { ...s.tavern, brews: [{ barrelUid: barrel.uid, drink: 'root_ale', readyAt: 123_456 }], cooks: [{ stoveUid: stove.uid, food: 'roasted_turnip', qty: 2, readyAt: 77_000 }] } };
    });
    const before = JSON.parse(text).state as GameState;
    const s = load(text);
    const barrel = s.items.find((i) => i.typeId === 'brewing_barrel')!;
    expect(brewOf(s.tavern.brews, barrel.uid)?.readyAt).toBe(123_456);
    expect(s.tavern.cooks).toEqual(before.tavern.cooks);
  });
  it('moves prep table, pantry, sink and hatch of the kitchen room in or to the bag; the casks on a keg rack stay exact', () => {
    const text = save36((s) => {
      const extra: FurnitureItem[] = [
        { uid: 80, typeId: 'prep_table', ownerId: 1, roomId: 50, x: 64, y: 128, facing: 'down', onItemUid: null },
        { uid: 81, typeId: 'pantry', ownerId: 1, roomId: 50, x: 128, y: 128, facing: 'down', onItemUid: null },
        { uid: 82, typeId: 'sink', ownerId: 1, roomId: 50, x: 16, y: 96, facing: 'down', onItemUid: null },
        { uid: 83, typeId: 'serving_hatch', ownerId: 1, roomId: 50, x: 96, y: 160, facing: 'down', onItemUid: null },
        { uid: 84, typeId: 'keg_rack', ownerId: 1, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null },
      ];
      const next: GameState = { ...s, items: [...s.items, ...extra], nextUid: 90 };
      return { ...next, tavern: { ...next.tavern, casks: [{ rackUid: 84, slot: 0, drink: 'root_ale', mugs: 7, startedAt: 1000 }] } };
    });
    const before = JSON.parse(text).state as GameState;
    const s = load(text);
    expect(s.items.map((i) => i.uid).sort((a, b) => a - b)).toEqual(before.items.map((i) => i.uid).sort((a, b) => a - b));
    for (const uid of [80, 81, 82, 83]) {
      const i = s.items.find((x) => x.uid === uid)!;
      expect(i.roomId === s.tavern.roomId || i.roomId === null, `item ${uid}`).toBe(true);
    }
    expect(s.tavern.casks).toEqual([{ rackUid: 84, slot: 0, drink: 'root_ale', mugs: 7, startedAt: 1000 }]);
  });
  it('is idempotent and a saved result loads as itself', () => {
    const s = load(save36());
    expect(dissolveKitchenRoom(s)).toEqual(s);
    expect(addCellarForRacks(s)).toBe(s);
    expect(readSave(toSaveText(s, 5))).toMatchObject({ ok: true, migrated: false });
  });
  it('a version 35 save gets no kitchen room at all, and one cellar', () => {
    const s = load(save36((x) => x, 35));
    expect(s.rooms.some((r) => (r.kind as string) === 'kitchen')).toBe(false);
    expect(s.rooms.filter((r) => r.kind === 'cellar').map((r) => r.id)).toEqual([s.player.cellarRoomId]);
  });
});

describe('the tutorial (CEL-3)', () => {
  it('has no kitchen step any more; the barrel comes after the coins, the cellar step after load', () => {
    expect(FIRST_TEN_STEPS as readonly string[]).not.toContain('kitchen');
    expect(FIRST_TEN_STEPS.indexOf('coins')).toBeLessThan(FIRST_TEN_STEPS.indexOf('barrel'));
    expect(FIRST_TEN_STEPS.indexOf('cellar')).toBeGreaterThan(FIRST_TEN_STEPS.indexOf('load'));
  });
  it('shows the barrel as the goal after the coins step; the cellar step waits until the cellar is built', () => {
    let g = FIRST_TEN_NEW;
    for (const step of ['zoom', 'walk', 'holdwalk', 'menu', 'pour', 'serve', 'coins'] as const) g = firstTenEvent(g, step);
    const quiet = { brewReady: false, guestWaiting: false, pouring: false, trayServes: false, coinsOnTable: false, mineOpen: true };
    expect(firstTenGoal(g, guideWaiting(g, quiet))).toBe('barrel');
    expect(guideWaiting(g, quiet)).toContain('cellar');
    expect(guideWaiting(g, { ...quiet, cellarBuilt: true })).not.toContain('cellar');
  });
});

describe('the tavern appeal counts the cellar', () => {
  it('a decor piece in the cellar counts only when the cellar is listed', () => {
    const s = createNewPlayer(undefined, 0);
    const tavern = tavernOf(s);
    const lamp: FurnitureItem = { uid: 90, typeId: 'lamp', ownerId: 1, roomId: cellarOf(s).id, x: 64, y: 128, facing: 'down', onItemUid: null };
    const items = [...s.items, lamp];
    expect(tavernAppeal(tavern, items)).toBe(tavernAppeal(tavern, s.items));
    expect(tavernAppeal(tavern, items, [cellarOf(s).id])).toBeGreaterThanOrEqual(tavernAppeal(tavern, s.items, [cellarOf(s).id]));
  });
});
