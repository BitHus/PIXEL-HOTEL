// KITCHEN APART (SAVE 56, docs/PLAN-KITCHEN-15DEC.md step 1): the tavern with an open brewhouse and kitchen, the migration offer and the
// 'Rearrange for me / Keep mine' choice.
import { describe, expect, it } from 'vitest';
import { BUILD_CELL, SAVE_VERSION } from './config.ts';
import { canPlace, doorPoint, footprintRect, getFurnitureType, itemBlockers, poseAtCell, standPointFor } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { doorAt, doorTapAt, innDoorSpots, innTravel } from './innDoors.ts';
import { doorArrivalPoint } from './doorArrive.ts';
import { kitchenZone } from './kitchen.ts';
import { buildNavGrid, cellAt, isCellFree, reachableCells, type NavGrid } from './nav.ts';
import { createNewPlayer, DEFAULT_NEW_PLAYER, OPENING_BEFORE_22DEC } from './newPlayer.ts';
import { furnishInn } from './innFurnishing.ts';
import { growTavern } from './bigTavern.ts';
import { guestZones, npcGrid } from './npcNav.ts';
import { cellOnFloor, floorStyleAt, roomApart, roomAtLevel, wallBands, type Room } from './room.ts';
import { readSave } from './save.ts';
import { tavernSeats } from './tavern.ts';
import { chooseTavernLayout, cellarOfferRoom, layoutOfferRoom, tavernOfferKind } from './tavernLayout.ts';
import { openAnnexStart, save41Start } from './tavernTest.ts';
import { wallPieces } from './wallFaces.ts';
import { canHangOnSide } from './freePlace.ts';
import type { Point } from './types.ts';

const tavernOf = (s: GameState): Room => s.rooms.find((r) => r.id === s.tavern.roomId)!;
const gridOf = (s: GameState, room = tavernOf(s)): NavGrid => buildNavGrid(room, itemBlockers(s.items, room.id));
const reachFrom = (grid: NavGrid, p: Point): boolean[] => {
  const c = cellAt(grid, p);
  return reachableCells(grid, c.r * grid.cols + c.c);
};
const reached = (grid: NavGrid, reach: boolean[], p: Point): boolean => {
  const h = BUILD_CELL / 2;
  return [p, { x: p.x - h, y: p.y }, { x: p.x + h, y: p.y }, { x: p.x, y: p.y - h }, { x: p.x, y: p.y + h }].some((q) => {
    const c = cellAt(grid, q);
    return isCellFree(grid, c.c, c.r) && reach[c.r * grid.cols + c.c] === true;
  });
};
const doorIn = (room: Room): Point => ({ x: doorPoint(room).x, y: doorPoint(room).y - BUILD_CELL / 2 });

/** A tavern as an old save at version 55 has it (the open annex), made the way old players got it: a save 41 start migrated up to 55. */
function save55(): GameState {
  const r = readSave(JSON.stringify({ version: 41, savedAt: 1, state: save41Start('square_shop', 0) }), 55);
  if (!r.ok) throw new Error('fixture');
  return r.state;
}

// SAVE 92: a new game has the big hall (bigTavern.test.ts); this is the 18 x 10 one from before it.
describe('the apart tavern (22 Dec to SAVE 91)', () => {
  const s = createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape: 'square_shop' }, 0);
  const room = tavernOf(s);
  const back = roomApart(room)!;

  it('has the brewhouse and the kitchen as floor, both open to the hall, the hall where it always was', () => {
    expect(room.backRooms).toBe('apart');
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(56); // 56 = KITCHEN APART (57 = the old-client guard, no shape change)
    expect(back.shift).toBe(6 * BUILD_CELL);
    expect([room.w, room.h]).toEqual([18 * BUILD_CELL, 16 * BUILD_CELL]);
    // TAVERN 22 DEC (planV 3): no brewhouse wing; the barrel has a corner of the hall left of the bar.
    expect(cellOnFloor(room, 2, 2)).toBe(false);
    expect(back.brewhouse).toEqual({ x: 0, y: 6 * BUILD_CELL, w: 2 * BUILD_CELL, h: 2 * BUILD_CELL });
    expect(cellOnFloor(room, 2, 6) && cellOnFloor(room, 14, 3) && cellOnFloor(room, 9, 10)).toBe(true);
    const row5 = Array.from({ length: 18 }, (_, c) => cellOnFloor(room, c, 5) ? 'f' : ' ').join('');
    expect(row5).toBe('          ffffffff');
    // between the rooms there is no floor at all
    expect(cellOnFloor(room, 7, 2)).toBe(false);
    expect(floorStyleAt(room, 12, 2)).toBe('kitchen_tiles');
    expect(floorStyleAt(room, 7, 6)).toBe(room.floorStyle); // the staff strip (row 6) is hall floor
  });

  for (const level of [1, 2, 3] as const) {
    it('opens the kitchen across its full width and keeps guests out at level ' + level, () => {
      const upgraded = roomAtLevel(room, level);
      const areas = roomApart(upgraded)!;
      const row = areas.shift / BUILD_CELL - 1;
      const grid = gridOf(s, upgraded);
      const reach = reachFrom(grid, doorIn(upgraded));
      const guests = npcGrid(grid, guestZones(s.items, upgraded));
      for (const area of [areas.kitchen]) {
        for (let x = area.x; x < area.x + area.w; x += BUILD_CELL) {
          const c = x / BUILD_CELL;
          expect(floorStyleAt(upgraded, c, row)).toBe('kitchen_tiles');
          expect(isCellFree(guests, c, row)).toBe(false);
          const hatch = x >= areas.pass.x && x < areas.pass.x + areas.pass.w;
          expect(isCellFree(grid, c, row)).toBe(!hatch);
          if (!hatch) expect(reach[row * grid.cols + c]).toBe(true);
        }
      }
    });
  }

  it('every start piece stands well; the stations stand in their own rooms', () => {
    for (const i of s.items.filter((x) => x.roomId === room.id && x.onItemUid === null)) {
      const rest = s.items.filter((o) => o.uid !== i.uid && o.onItemUid !== i.uid);
      expect(canPlace(room, rest, getFurnitureType(i.typeId), i.x, i.y, i.facing), i.typeId).toBe(true);
    }
    const fp = (id: string) => footprintRect(s.items.find((i) => i.typeId === id)!, getFurnitureType(id));
    const inRect = (a: ReturnType<typeof fp>, b: ReturnType<typeof fp>) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
    expect(inRect(fp('brewing_barrel'), back.brewhouse)).toBe(true);
    expect(inRect(fp('stove'), back.kitchen)).toBe(true);
    expect(fp('serving_hatch')).toEqual(back.pass);
    expect(fp('bar').y).toBe(7 * BUILD_CELL); // the bar stands free in the hall, the staff strip behind it
  });

  it('the player reaches the taps, the barrel, the stove, both sides of the pass and every door from the front door', () => {
    const grid = gridOf(s);
    const reach = reachFrom(grid, doorIn(room));
    for (const id of ['brewing_barrel', 'stove', 'serving_hatch']) {
      const it2 = s.items.find((i) => i.typeId === id)!;
      expect(reached(grid, reach, standPointFor(it2, getFurnitureType(id))), id).toBe(true);
    }
    const tap = s.items.find((i) => i.typeId === 'tap_stand')!;
    expect(reached(grid, reach, { x: tap.x, y: tap.y - BUILD_CELL - BUILD_CELL / 2 }), 'behind the taps').toBe(true);
    // the kitchen side of the pass
    expect(reached(grid, reach, { x: back.pass.x + BUILD_CELL / 2, y: back.pass.y - BUILD_CELL / 2 }), 'kitchen side of the pass').toBe(true);
    for (const d of innDoorSpots(room)) expect(reached(grid, reach, { x: d.spot.x + BUILD_CELL / 2, y: d.spot.y + BUILD_CELL / 2 }), d.id).toBe(true);
  });

  it('guests never reach the brewhouse, the kitchen, the open row or the staff strip, and no seat lies there', () => {
    const zone = kitchenZone(room)!;
    expect(zone).toEqual({ x: 0, y: 0, w: 18 * BUILD_CELL, h: 7 * BUILD_CELL });
    const g = npcGrid(gridOf(s), guestZones(s.items, room));
    const reach = reachFrom(g, doorIn(room));
    for (let r = 0; r < 7; r++) for (let c = 0; c < 18; c++) expect(reach[r * g.cols + c] === true, `${c},${r}`).toBe(false);
    expect(reach.some((x) => x)).toBe(true);
    const seats = tavernSeats(s.items, room.id, zone);
    expect(seats).toHaveLength(1); // OWNER 22 DEC: one table with one chair
    for (const seat of seats) expect(seat.y > zone.y + zone.h).toBe(true);
  });

  it('doors: the suite door in the hall west wall, the cellar door in the back wall left of the bar (planV 3), the garden door in the kitchen back wall', () => {
    const by = Object.fromEntries(innDoorSpots(room).map((d) => [d.id, d]));
    expect(room.planV).toBe(3);
    expect(by.tavern_to_suite).toMatchObject({ side: 'west', col: 0, row: 8 });
    expect(by.tavern_to_cellar).toMatchObject({ col: 2, row: 6, tight: true });
    expect(by.tavern_to_cellar!.side).toBeUndefined();
    // the old side door is still the plan of a tavern that kept it (planV 1)
    expect(innDoorSpots({ ...room, planV: 1 }).find((d) => d.id === 'tavern_to_cellar')).toMatchObject({ side: 'west', col: 0, row: 2 });
    expect(by.tavern_to_garden).toMatchObject({ col: 15, row: 0 });
    expect(by.tavern_to_suite!.spot).toEqual({ x: 0, y: 8 * BUILD_CELL, w: BUILD_CELL, h: 2 * BUILD_CELL });
    expect(doorAt(room, { c: 0, r: 9 })?.id).toBe('tavern_to_suite');
    expect(doorAt(room, { c: 1, r: 8 })).toBeNull();
    // a tap on the west door's frame (left of the floor) means that door
    expect(doorTapAt(room, { x: -4, y: 9 * BUILD_CELL })?.id).toBe('tavern_to_suite');
    // through a west door you arrive facing right and step into the room
    const hotel = s.rooms.find((r) => r.kind === 'hotel')!;
    const trip = innTravel(s, hotel.id, 'suite_to_tavern')!;
    expect(trip).toMatchObject({ roomId: room.id, facing: 'right', cell: { c: 0, r: 8 } });
    expect(trip.stepTo.x).toBeGreaterThan(trip.point.x);
    const stand = doorArrivalPoint(gridOf(s), room, trip.point);
    expect(stand.x).toBeGreaterThan(trip.point.x);
    expect(doorAt(room, cellAt(gridOf(s), stand))).toBeNull();
  });

  it('walls: no wall piece and no back band on the open row; no decor over a west door', () => {
    const walls = wallPieces(room);
    expect(walls.filter(p => p.side === 'front' && p.r === 4)).toEqual([]);
    expect(walls.filter(p => p.side === 'back' && p.r === 6).map(p => p.c)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // the hall's back wall only over the cells with nothing behind them (cols 0 to 9)
    const hallBands = wallBands(room).filter((b) => b.y + b.h === 6 * BUILD_CELL);
    expect(hallBands).toEqual([{ x: 0, y: 4 * BUILD_CELL, w: 10 * BUILD_CELL, h: 2 * BUILD_CELL }]);
    const banner = getFurnitureType('banner');
    expect(canHangOnSide(room, s.items, banner, 'left', 0, 9 * BUILD_CELL, 0)).toBe(false);
    expect(canHangOnSide(room, s.items, banner, 'left', 0, 336, 0)).toBe(true);
  });

  it('a room upgrade only grows the floor: nothing moves', () => {
    const up = roomAtLevel(room, 2);
    expect(roomApart(up)!.shift).toBe(back.shift);
    for (const i of s.items.filter((x) => x.roomId === room.id && x.onItemUid === null)) {
      const rest = s.items.filter((o) => o.uid !== i.uid && o.onItemUid !== i.uid);
      expect(canPlace(up, rest, getFurnitureType(i.typeId), i.x, i.y, i.facing), i.typeId).toBe(true);
    }
  });
});

describe('migration 55 -> 56 and the choice', () => {
  it('an old tavern only gets the offer: the floor and every piece stay exactly as they were', () => {
    const old = save55();
    const r = readSave(JSON.stringify({ version: 55, savedAt: 1, state: old }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const room = tavernOf(r.state);
    expect(room.apartOffer).toBe(true);
    expect(room.backRooms).toBeUndefined();
    expect(roomApart(room)).toBeNull();
    // SAVE 92 also gives the cellar with one cask; what the player had is the same list.
    expect(r.state.items.filter((i) => i.roomId !== r.state.player.cellarRoomId)).toEqual(old.items);
    expect(layoutOfferRoom(r.state)?.id).toBe(room.id);
    // a new game never waits for the choice
    expect(layoutOfferRoom(createNewPlayer(undefined, 0))).toBeNull();
  });

  for (const [fixture, make] of [['today start', openAnnexStart], ['save 41 grown up', save55]] as const) for (const mode of ['keep', 'rearrange'] as const) {
    it(`${fixture}, ${mode}: the tavern is apart, the bar stands in the hall with its register and taps, every piece stands well, nothing is lost`, () => {
      const r = readSave(JSON.stringify({ version: 55, savedAt: 1, state: make() }));
      if (!r.ok) throw new Error('load');
      const before = r.state;
      const s = chooseTavernLayout(before, mode, 5)!;
      expect(s).not.toBeNull();
      const room = tavernOf(s);
      expect(room.backRooms).toBe('apart');
      expect(room.apartOffer).toBeUndefined();
      expect(layoutOfferRoom(s)).toBeNull();
      expect(chooseTavernLayout(s, mode, 6)).toBeNull(); // once only
      // nothing is lost: the same items, each in the room or the bag
      expect(s.items.map((i) => i.uid).sort()).toEqual(before.items.map((i) => i.uid).sort());
      expect(s.tavern.taps.reduce((n, t) => n + t.mugs, 0) + (s.player.materials.root_ale ?? 0)).toBe(before.tavern.taps.reduce((n, t) => n + t.mugs, 0) + (before.player.materials.root_ale ?? 0));
      // the bar is in the hall, and the register and the tap stand still ride on it
      const bars = s.items.filter((i) => i.typeId === 'bar' && i.roomId === room.id);
      expect(bars.length).toBe(before.items.filter((i) => i.typeId === 'bar' && i.roomId === room.id).length);
      const back0 = roomApart(room)!;
      for (const b of bars) expect(b.y, 'the bar stands in the hall, behind it the staff strip').toBeGreaterThanOrEqual(back0.shift + 2 * BUILD_CELL);
      if (fixture === 'today start') for (const b of bars) expect(b.y).toBe(10 * BUILD_CELL); // SAVE 92: the hall starts two rows lower
      for (const id of ['register', 'tap_stand']) {
        const rider = s.items.find((i) => i.typeId === id)!;
        const on = s.items.find((i) => i.uid === rider.onItemUid)!;
        expect([on.typeId, rider.x, rider.y]).toEqual(['bar', on.x, on.y]);
      }
      // every placed piece stands well in the new floor
      for (const i of s.items.filter((x) => x.roomId === room.id && x.onItemUid === null && !getFurnitureType(x.typeId).wall)) {
        const rest = s.items.filter((o) => o.uid !== i.uid && o.onItemUid !== i.uid);
        expect(canPlace(room, rest, getFurnitureType(i.typeId), i.x, i.y, i.facing), `${mode} ${i.typeId}`).toBe(true);
      }
      const back = roomApart(room)!;
      const inRect = (id: string, area: { x: number; y: number; w: number; h: number }): boolean => {
        const i = s.items.find((x) => x.typeId === id)!;
        if (i.roomId === null) return false;
        const f = footprintRect(i, getFurnitureType(id));
        return f.x >= area.x && f.y >= area.y && f.x + f.w <= area.x + area.w && f.y + f.h <= area.y + area.h;
      };
      if (mode === 'rearrange') {
        expect(inRect('brewing_barrel', back.brewhouse)).toBe(true);
        expect(inRect('stove', back.kitchen)).toBe(true);
        expect(inRect('serving_hatch', back.pass)).toBe(true);
      } else {
        // keep: what still stood on floor stayed exactly where it was; a station that did not fit is in its own back room (T15B-2), the
        // rest is in the bag, never moved elsewhere
        for (const id of ['brewing_barrel', 'stove', 'serving_hatch']) expect(s.items.find((x) => x.typeId === id)!.roomId, `keep: ${id} stays in the room`).toBe(room.id);
        expect(inRect('stove', back.kitchen)).toBe(true);
        expect(inRect('brewing_barrel', back.brewhouse)).toBe(true);
        expect(inRect('serving_hatch', { x: Math.min(back.kitchen.x, back.pass.x), y: back.kitchen.y, w: back.kitchen.w + back.kitchen.x - Math.min(back.kitchen.x, back.pass.x), h: back.pass.y + back.pass.h - back.kitchen.y })).toBe(true);
        for (const i of s.items.filter((x) => x.roomId === room.id && x.onItemUid === null && x.typeId !== 'bar' && !['brewing_barrel', 'stove', 'serving_hatch'].includes(x.typeId))) {
          const was = before.items.find((o) => o.uid === i.uid)!;
          expect([i.x, i.y], i.typeId).toEqual([was.x, was.y + 2 * BUILD_CELL]); // SAVE 92: with the hall, two rows down
        }
      }
      const table = s.items.find((i) => i.typeId === 'table')!;
      const was = before.items.find((i) => i.uid === table.uid)!;
      if (mode === 'keep') expect([table.x, table.y, table.roomId], 'keep: the table never moved').toEqual([was.x, was.y + 2 * BUILD_CELL, was.roomId]);
      else if (fixture === 'today start') {
        // rearrange: every piece of the new start tavern (but the hearth's bench and rug) stands on the same spot; the old chairs and stools stay too
        const fresh = growTavern(createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape: 'square_shop' }, 0)); // the plan with the cellar door left of the bar, grown
        const pose = (x: GameState) => x.items.filter((i) => i.onItemUid === null).map((i) => `${i.typeId}@${i.x},${i.y},${i.facing}`).sort();
        const got = pose(s);
        for (const x of pose(fresh)) if (!/^(rug|bench)@/.test(x)) expect(got).toContain(x);
        expect(s.items.filter((i) => ['chair', 'bar_stool'].includes(i.typeId) && i.roomId === room.id)).toHaveLength(6);
      }
    });
  }

  it('T15B-2: Keep mine on the real SAVE 55 start layout keeps the stove, the barrel and the hatch usable (reachable), never in the bag', () => {
    for (const make of [openAnnexStart, save55]) {
      const r = readSave(JSON.stringify({ version: 55, savedAt: 1, state: make() }));
      if (!r.ok) throw new Error('load');
      const s = chooseTavernLayout(r.state, 'keep', 5)!;
      const room = tavernOf(s);
      const grid = gridOf(s);
      const reach = reachFrom(grid, doorIn(room));
      for (const id of ['brewing_barrel', 'stove', 'serving_hatch']) {
        const it = s.items.find((i) => i.typeId === id)!;
        expect(it.roomId, `${make.name} ${id}`).toBe(room.id);
        expect(reached(grid, reach, standPointFor(it, getFurnitureType(id))), `${make.name} ${id} reachable`).toBe(true);
      }
      // the toast names what DID go to the bag: on the open-annex start only the two bar stools (they stood on the new staff strip)
      if (make === openAnnexStart) expect(s.items.filter((i) => i.roomId === null).map((i) => i.typeId).sort()).toEqual(['bar_stool', 'bar_stool']);
    }
  });

  it('blocks on cells that are no floor any more come back to the bag through the ledger', () => {
    const r = readSave(JSON.stringify({ version: 55, savedAt: 1, state: save55() }));
    if (!r.ok) throw new Error('load');
    const room = tavernOf(r.state);
    // the old annex cell (6, 1) is no floor in the apart tavern
    const withBlock: GameState = { ...r.state, rooms: r.state.rooms.map((x) => (x.id === room.id ? { ...x, blocks: { '6,1': [{ id: 'stone' as never, hits: 0, hitAt: 0 }] } } : x)) };
    const s = chooseTavernLayout(withBlock, 'keep', 9)!;
    expect(tavernOf(s).blocks['6,1']).toBeUndefined();
    expect(s.player.materials.stone ?? 0).toBe((withBlock.player.materials.stone ?? 0) + 1);
    expect(s.ledger[s.ledger.length - 1]?.reason).toBe('block_return');
  });
});

describe('TAVERN 22 DEC: the cellar door beside the bar (planV 3)', () => {
  const old = createNewPlayer(OPENING_BEFORE_22DEC, 0);
  const withPlan = (s: GameState, planV?: 1 | 2): GameState => ({ ...s, rooms: s.rooms.map((r) => (r.id === s.tavern.roomId ? (({ planV: _p, ...rest }) => ({ ...rest, ...(planV ? { planV } : {}) }))(r) : r)) });
  const put = (s: GameState, uid: number, typeId: string, c: number, r: number): GameState => {
    const pose = poseAtCell(getFurnitureType(typeId), 'down', c, r);
    return { ...s, items: [...s.items, { uid, typeId, ownerId: s.player.id, roomId: s.tavern.roomId, ...pose, facing: 'down', onItemUid: null }] };
  };
  const everythingStands = (s: GameState): void => {
    const room = tavernOf(s);
    for (const i of s.items.filter((x) => x.roomId === room.id && x.onItemUid === null && !getFurnitureType(x.typeId).wall)) {
      const rest = s.items.filter((o) => o.uid !== i.uid && o.onItemUid !== i.uid);
      expect(canPlace(room, rest, getFurnitureType(i.typeId), i.x, i.y, i.facing), `${i.typeId}#${i.uid}`).toBe(true);
    }
    const grid = gridOf(s, room);
    const reach = reachFrom(grid, doorIn(room));
    for (const d of innDoorSpots(room)) expect(reached(grid, reach, { x: d.spot.x + BUILD_CELL / 2, y: d.spot.y + BUILD_CELL / 2 }), d.id).toBe(true);
  };

  it('a new tavern has it and gets no card; a tavern from before gets the card once and changes nothing by itself', () => {
    expect(tavernOfferKind(createNewPlayer(undefined, 0))).toBeNull();
    for (const s of [old, withPlan(old, 2)]) {
      expect(tavernOfferKind(s)).toBe('cellar');
      expect(cellarOfferRoom(s)?.id).toBe(s.tavern.roomId);
    }
    expect(tavernOfferKind(withPlan(old, 1))).toBeNull();
    expect(innDoorSpots(tavernOf(old)).find((d) => d.id === 'tavern_to_cellar')?.side).toBe('west');
  });

  it("'Keep my brewhouse' = planV 1: nothing moves, never asked again", () => {
    for (const s of [old, withPlan(old, 2)]) {
      const next = chooseTavernLayout(s, 'sidedoor', 5)!;
      expect(tavernOf(next).planV).toBe(1);
      expect(next.items).toEqual(s.items);
      expect(tavernOfferKind(next)).toBeNull();
      expect(chooseTavernLayout(next, 'cellar', 6)).toBeNull();
    }
  });

  for (const planV of [undefined, 2] as const) for (const level of [1, 2, 3] as const) {
    it(`'Move the door' from plan ${planV ?? 'none'} at level ${level}: the full wing empties, every item is still there, what stood in the hall stays`, () => {
      let s = furnishInn(old, 1);
      expect(s).not.toBe(old);
      s = put(put(put(s, 9001, 'brewing_barrel', 2, 0), 9002, 'crate', 1, 2), 9003, 'barrel', 2, 7);
      s = withPlan({ ...s, rooms: s.rooms.map((r) => (r.id === s.tavern.roomId ? roomAtLevel(r, level) : r)) }, planV);
      s = { ...s, tavern: { ...s.tavern, brews: [{ barrelUid: 9001, drink: 'root_ale', readyAt: 99 } as never] } };
      const next = chooseTavernLayout(s, 'cellar', 7)!;
      expect(next).not.toBeNull();
      expect(tavernOf(next).planV).toBe(3);
      expect(next.items.map((i) => [i.uid, i.typeId]).sort()).toEqual(s.items.map((i) => [i.uid, i.typeId]).sort());
      expect(next.tavern.brews).toEqual(s.tavern.brews);
      expect(next.tavern.taps).toEqual(s.tavern.taps);
      everythingStands(next);
      const door = innDoorSpots(tavernOf(next)).find((d) => d.id === 'tavern_to_cellar')!.spot;
      for (const was of s.items.filter((i) => i.roomId === s.tavern.roomId && i.onItemUid === null)) {
        const fp = footprintRect(was, getFurnitureType(was.typeId));
        if (fp.y + fp.h <= 6 * BUILD_CELL && fp.x < 5 * BUILD_CELL) continue; // the wing itself
        if (rectsOverlapFp(fp, door)) continue;
        expect(next.items.find((i) => i.uid === was.uid), `${was.typeId}#${was.uid}`).toEqual(was);
      }
      // both brewing barrels stay in the room: neither brew is lost
      expect(next.items.filter((i) => i.typeId === 'brewing_barrel').every((i) => i.roomId === next.tavern.roomId)).toBe(true);
      expect(chooseTavernLayout(next, 'cellar', 8)).toBeNull();
    });
  }

  it('blocks in the wing come back to the bag through the ledger', () => {
    const s: GameState = { ...old, rooms: old.rooms.map((r) => (r.id === old.tavern.roomId ? { ...r, blocks: { '1,2': [{ id: 'stone' as never, hits: 0, hitAt: 0 }] } } : r)) };
    const next = chooseTavernLayout(s, 'cellar', 9)!;
    expect(tavernOf(next).blocks['1,2']).toBeUndefined();
    expect(next.player.materials.stone ?? 0).toBe((s.player.materials.stone ?? 0) + 1);
  });

  it('an old open-kitchen tavern that answers the apart card gets the new plan at once, or keeps its wing (no second card)', () => {
    const r = readSave(JSON.stringify({ version: 55, savedAt: 1, state: save55() }));
    if (!r.ok) throw new Error('fixture');
    expect(tavernOfferKind(r.state)).toBe('apart');
    for (const [mode, planV] of [['rearrange', 3], ['keep', 1]] as const) {
      const next = chooseTavernLayout(r.state, mode, 3)!;
      expect(tavernOf(next).planV).toBe(planV);
      expect(tavernOfferKind(next)).toBeNull();
    }
  });
});

const rectsOverlapFp = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
