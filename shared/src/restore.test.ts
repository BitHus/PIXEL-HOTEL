import { describe, expect, it } from 'vitest';
import {
  applyChange, giveCellar, canPlace, createNewPlayer, getFurnitureType, growTavern, OPENING_BEFORE_22DEC, readSave, restoreJobs, restoreMissing, restoreSpot, roomAtLevel,
  roomBlockers, SAVE_VERSION, toSaveText, wornBlockers, wornJobs, wornSpot, type GameState, type Room, type RoomLevel,
} from './index.ts';
import { withoutCellar } from './testBoughtCellar.ts';
import { apartLayoutProblems } from './apartLayoutCheck.ts';

const tavern = (s: GameState): Room => s.rooms.find((r) => r.id === s.tavern.roomId)!;
const fresh = (): GameState => { const s = createNewPlayer(undefined, 0); return { ...s, currentRoomId: s.tavern.roomId }; };
const rich = (s: GameState): GameState => applyChange(s, { reason: 'debug' as never, materials: { planks: 20, stone: 20 } }, 1)!;

describe('the run-down tavern (SAVE 92)', () => {
  it('a new tavern starts with every job, an older one is whole and stays whole', () => {
    expect(wornJobs(tavern(fresh())).map((j) => j.id)).toEqual(restoreJobs('shop').map((j) => j.id));
    const old = createNewPlayer(OPENING_BEFORE_22DEC, 0);
    expect(tavern(old).worn).toBeUndefined();
    expect(tavern(growTavern(old)).worn).toBeUndefined();
    expect(wornJobs(tavern(growTavern(old)))).toEqual([]);
  });

  it('mending takes the materials, once, and only that spot', () => {
    const s = rich(fresh());
    const r = restoreSpot(s, 'window', 5)!;
    expect(r.state.player.materials.planks).toBe(17);
    expect(tavern(r.state).worn).not.toContain('window');
    expect(tavern(r.state).worn).toHaveLength(restoreJobs('shop').length - 1);
    expect(r.state.ledger.at(-1)).toMatchObject({ reason: 'restore', note: 'window' });
    expect(restoreSpot(r.state, 'window', 6)).toBeNull();
    expect(restoreSpot(r.state, 'cellar_floor', 6)).toBeNull();
    expect(restoreSpot(r.state, 'nonsense', 6)).toBeNull();
  });

  it('refuses without the materials, and somewhere else', () => {
    const s = fresh();
    expect(restoreSpot(s, 'wall', 5)).toBeNull();
    expect(restoreMissing(s, restoreJobs('shop').find((j) => j.id === 'wall')!)).toEqual({ stone: 4 });
    expect(restoreSpot({ ...rich(s), currentRoomId: s.player.hotelRoomId }, 'window', 5)).toBeNull();
  });

  it('the free jobs cost nothing, and the last job of the tavern gives a second chair in the bag', () => {
    let s = rich(fresh());
    const chairs = (x: GameState) => x.items.filter((i) => i.typeId === 'chair').length;
    const before = chairs(s);
    for (const [k, j] of restoreJobs('shop').entries()) {
      const r = restoreSpot(s, j.id, 10 + k)!;
      expect(r.last).toBe(k === restoreJobs('shop').length - 1);
      s = r.state;
    }
    expect(chairs(s)).toBe(before + 1);
    expect(s.items.at(-1)).toMatchObject({ typeId: 'chair', roomId: null });
    expect('worn' in tavern(s)).toBe(false);
    expect(s.player.materials).toMatchObject({ planks: 15, stone: 12 });
  });

  it('the covered pile stands in the way until it is cleared, at every level, and never shuts a door or a station', () => {
    const s = fresh();
    for (const level of [1, 2, 3] as const) {
      const room = roomAtLevel(tavern(s), level as RoomLevel);
      const [pile] = wornBlockers(room);
      expect(roomBlockers(room, [])).toContainEqual(pile);
      const at = { x: pile!.x + 16, y: pile!.y + 32 };
      expect(canPlace(room, [], getFurnitureType('crate'), at.x, at.y, 'down')).toBe(false);
      const { worn: _w, ...whole } = room;
      expect(canPlace(whole, [], getFurnitureType('crate'), at.x, at.y, 'down')).toBe(true);
      expect(apartLayoutProblems({ ...s, rooms: s.rooms.map((r) => (r.id === room.id ? room : r)) })).toEqual([]);
      for (const j of restoreJobs('shop')) {
        const spot = wornSpot(room, j.id)!;
        expect(spot.x >= 0 && spot.x <= room.w && spot.y >= 0 && spot.y <= room.h, j.id).toBe(true);
      }
    }
  });

  it('every cellar starts with a broken floor, also the one an older tavern is given', () => {
    const cellar = (s: GameState) => s.rooms.find((r) => r.kind === 'cellar')!;
    expect(cellar(fresh()).worn).toEqual(['cellar_floor']);
    expect(cellar(giveCellar(withoutCellar(createNewPlayer(OPENING_BEFORE_22DEC, 0)), 1)).worn).toEqual(['cellar_floor']);
  });

  it('survives saving and loading, half done', () => {
    const s = restoreSpot(fresh(), 'cobweb', 3)!.state;
    const back = readSave(toSaveText(s, 9));
    expect(back.ok && back.version).toBe(SAVE_VERSION);
    expect(back.ok && tavern(back.state).worn).toEqual(tavern(s).worn);
  });
});
