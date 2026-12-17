// KITCHEN APART LAYOUT CHECK (owner 15 Dec: "the kitchen stands randomly in front, things must all face the right way"): the start tavern and
// every 'Rearrange for me' of an old tavern (start pieces, a save 41 tavern, busy taverns with extra stations and seats; levels 1 to 3) pass
// apartLayoutProblems: stations in their own back room against a wall, facings allowed and pointing at a free reachable cell, the gates, the
// pass, the door spots and the staff cells free, every hall seat facing a table or the bar front.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { againstWall, apartLayoutProblems, backToWall, facedTable } from './apartLayoutCheck.ts';
import { BUILD_CELL, type RoomLevel } from './config.ts';
import { footprintRect, getFurnitureType, nearestValidPlacement } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import { roomApart, roomAtLevel, type Room } from './room.ts';
import { readSave } from './save.ts';
import { chooseTavernLayout } from './tavernLayout.ts';
import { openAnnexStart, save41Start } from './tavernTest.ts';
import type { FurnitureItem } from './types.ts';

const tavernOf = (s: GameState): Room => s.rooms.find((r) => r.id === s.tavern.roomId)!;
const at55 = (s: GameState): GameState => {
  const r = readSave(JSON.stringify({ version: 55, savedAt: 1, state: s }));
  if (!r.ok) throw new Error('load');
  return r.state;
};
const save41 = (): GameState => {
  const r = readSave(JSON.stringify({ version: 41, savedAt: 1, state: save41Start('square_shop', 0) }), 55);
  if (!r.ok) throw new Error('fixture');
  return r.state;
};
const atLevel = (s: GameState, level: RoomLevel): GameState => ({ ...s, rooms: s.rooms.map((r) => (r.id === s.tavern.roomId ? roomAtLevel(r, level) : r)) });

/** Extra pieces an older player may own, placed in the OLD (open annex) tavern near `want` points, before the choice. */
function withExtras(s: GameState, extras: readonly { typeId: string; want: { x: number; y: number } }[]): GameState {
  const room = tavernOf(s);
  let items = s.items.slice();
  let uid = s.nextUid;
  for (const e of extras) {
    const t = getFurnitureType(e.typeId);
    const pose = nearestValidPlacement(room, items, t, 'down', e.want);
    if (!pose) continue;
    items = [...items, { uid: uid++, typeId: e.typeId, ownerId: s.player.id, roomId: room.id, x: pose.x, y: pose.y, facing: pose.facing, onItemUid: null }];
  }
  return { ...s, items, nextUid: uid };
}

describe('the start tavern (new game)', () => {
  const s = createNewPlayer(undefined, 0);
  const room = tavernOf(s);
  const back = roomApart(room)!;
  const one = (id: string): FurnitureItem => s.items.find((i) => i.typeId === id && i.roomId === room.id)!;

  it('passes the whole layout check, seats included', () => {
    expect(apartLayoutProblems(s, { seats: true })).toEqual([]);
  });

  it('the stove and the brewing barrel stand with their backs to their room\'s back wall, fronts to the room', () => {
    const stove = one('stove');
    const barrel = one('brewing_barrel');
    expect(stove.facing).toBe('down');
    expect(barrel.facing).toBe('down');
    expect(backToWall(footprintRect(stove, getFurnitureType('stove')), 'down', back.kitchen)).toBe(true);
    expect(backToWall(footprintRect(barrel, getFurnitureType('brewing_barrel')), 'down', back.brewhouse)).toBe(true);
    expect(footprintRect(one('serving_hatch'), getFurnitureType('serving_hatch'))).toEqual(back.pass);
  });

  it('every chair and bar stool faces its table or the bar front; the taps and the register ride on the bar', () => {
    for (const i of s.items.filter((x) => x.roomId === room.id && (x.typeId === 'chair' || x.typeId === 'bar_stool'))) {
      const faced = facedTable(room, s.items, i, getFurnitureType(i.typeId));
      expect(faced?.typeId, `${i.typeId}#${i.uid}`).toBe(i.typeId === 'chair' ? 'table' : 'bar');
    }
    for (const id of ['tap_stand', 'register']) expect(s.items.find((x) => x.uid === one(id).onItemUid)?.typeId).toBe('bar');
  });

  it('the check catches a station floating in the middle, a wrong facing, a chair turned away and a blocked gate', () => {
    const stove = one('stove');
    const mid = { ...s, items: s.items.map((i) => (i.uid === stove.uid ? { ...i, y: stove.y + 2 * BUILD_CELL } : i)) };
    expect(apartLayoutProblems(mid).some((p) => p.includes('not against a wall'))).toBe(true);
    const turned = { ...s, items: s.items.map((i) => (i.uid === stove.uid ? { ...i, facing: 'up' as const } : i)) };
    expect(apartLayoutProblems(turned).some((p) => p.includes('facing up'))).toBe(true);
    const chair = s.items.find((i) => i.typeId === 'chair')!;
    const away = { ...s, items: s.items.map((i) => (i.uid === chair.uid ? { ...i, facing: chair.facing === 'up' ? ('down' as const) : ('up' as const) } : i)) };
    expect(apartLayoutProblems(away, { seats: true }).some((p) => p.includes('faces no table'))).toBe(true);
    const gate = back.gates[0]!;
    const barrel = one('brewing_barrel');
    const block = { ...s, items: s.items.map((i) => (i.uid === barrel.uid ? { ...i, x: gate.x + BUILD_CELL / 2, y: gate.y } : i)) };
    expect(apartLayoutProblems(block).length).toBeGreaterThan(0);
    expect(againstWall({ x: back.kitchen.x + 2 * BUILD_CELL, y: back.kitchen.y + BUILD_CELL, w: 64, h: 32 }, 'down', back.kitchen)).toBe(false);
  });
});

describe('Rearrange for me', () => {
  const fixtures = [['the open-annex start', openAnnexStart], ['a save 41 tavern', save41]] as const;
  for (const [name, make] of fixtures)
    for (const level of [1, 2, 3] as const) {
      it(`${name}, level ${level}: passes the whole layout check, seats included`, () => {
        const s = chooseTavernLayout(at55(atLevel(make(), level)), 'rearrange', 5)!;
        expect(s).not.toBeNull();
        expect(apartLayoutProblems(s, { seats: true })).toEqual([]);
        // the start stations went to their walls, nothing went to the bag
        for (const id of ['stove', 'brewing_barrel', 'serving_hatch']) expect(s.items.find((i) => i.typeId === id)?.roomId, id).toBe(s.tavern.roomId);
      });
    }

  it('a busy tavern (extra stoves, prep tables, keg racks, barrels, tables, chairs, stools anywhere): every placed piece passes', () => {
    const extra = fc.record({
      typeId: fc.constantFrom('stove', 'prep_table', 'prep_table', 'keg_rack', 'keg_rack', 'brewing_barrel', 'table', 'chair', 'chair', 'bar_stool'),
      want: fc.record({ x: fc.integer({ min: 0, max: 18 * BUILD_CELL }), y: fc.integer({ min: 0, max: 16 * BUILD_CELL }) }),
    });
    fc.assert(
      fc.property(fc.constantFrom<RoomLevel>(1, 2, 3), fc.boolean(), fc.array(extra, { maxLength: 9 }), (level, s41, extras) => {
        const before = at55(withExtras(atLevel(s41 ? save41() : openAnnexStart(), level), extras));
        const s = chooseTavernLayout(before, 'rearrange', 5)!;
        expect(apartLayoutProblems(s, { seats: true })).toEqual([]);
        // nothing is lost, and the stove that cooks stays out of the bag
        expect(s.items.map((i) => i.uid).sort()).toEqual(before.items.map((i) => i.uid).sort());
        expect(s.items.some((i) => i.roomId === s.tavern.roomId && getFurnitureType(i.typeId).cooks === true)).toBe(true);
      }),
      { numRuns: 40, seed: 1512 },
    );
  });
});
