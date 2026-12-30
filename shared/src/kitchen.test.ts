import { save41Start } from './tavernTest.ts';
import { nearestValidPlacement } from './furniture.ts';
import { describe, expect, it } from 'vitest';
import { PREP_BONUS, BUILD_CELL } from './config.ts';
import { collectCook, cookYield, startCook } from './cooking.ts';
import { canPlace, footprintRect, getFurnitureType, planPlacement } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { guestZones } from './npcNav.ts';
import { doorPoint } from './furniture.ts';
import { applyChange } from './ledger.ts';
import { edgeAdjacent, kitchenZone, prepBonus, prepTablesFor, rectInZone } from './kitchen.ts';
import { buildNavGrid } from './nav.ts';
import { DEFAULT_NEW_PLAYER, createNewPlayer } from './newPlayer.ts';
import { npcGrid, npcPath } from './npcNav.ts';
import { ROOM_SHAPES, roomAtLevel, shapesFor, floorRects, rectInsideFloor } from './room.ts';
import { tavernSeats } from './tavern.ts';
import { tavernAppeal } from './appeal.ts';
import { withItem, withTavernMachines } from './tavernTest.ts';
import { itemBlockers } from './furniture.ts';

const fresh = (shape = 'square_shop'): GameState => save41Start(shape, 0);
const roomOf = (s: GameState) => s.rooms.find((r) => r.id === s.tavern.roomId)!;
const stoveOf = (s: GameState) => s.items.find((i) => i.typeId === 'stove')!;
const crops = (s: GameState): GameState => applyChange(s, { reason: 'debug', materials: { turnip: 20 } }, 0)!;

describe('the kitchen zone (step T1, data)', () => {
  it('every tavern shape has a kitchen annex for each of its 3 levels; it never shrinks (it moves down with the main floor)', () => {
    for (const shape of shapesFor('shop')) {
      expect(shape.kitchen, shape.id).toHaveLength(3);
      for (let l = 1; l < 3; l++) {
        const a = shape.kitchen![l - 1]!;
        const b = shape.kitchen![l]!;
        expect(b.w >= a.w && b.h >= a.h && b.y >= a.y, `${shape.id} level ${l + 1}`).toBe(true);
      }
    }
  });

  it('the zone is a corner next to the bar: it holds the start stove and no other start item; it lies on the floor', () => {
    for (const shape of shapesFor('shop').filter((q) => q.id !== 'tavern_hall')) { // SAVE 92's shape never had the old annex below the hall
      const s = fresh(shape.id);
      for (const level of [1, 2, 3] as const) {
        const room = roomAtLevel(roomOf(s), level);
        const zone = kitchenZone(room)!;
        expect(zone, `${shape.id} ${level}`).not.toBeNull();
        expect(rectInsideFloor(room, zone), `${shape.id} ${level} on the floor`).toBe(true);
        // The zone grows by whole cells.
        expect(zone.x % BUILD_CELL === 0 && zone.w % BUILD_CELL === 0).toBe(true);
      }
      const zone = kitchenZone(roomOf(s))!;
      const inside = s.items.filter((i) => i.roomId === s.tavern.roomId && i.onItemUid === null && rectInZone(zone, footprintRect(i, getFurnitureType(i.typeId)))).map((i) => i.typeId);
      expect([...inside].sort(), shape.id).toEqual(['brewing_barrel', 'stove']);
    }
  });

  it('only a tavern has one: no zone for a hotel, a farm or a missing room', () => {
    const s = fresh();
    expect(kitchenZone(undefined)).toBeNull();
    expect(kitchenZone(s.rooms.find((r) => r.kind === 'hotel'))).toBeNull();
    expect(kitchenZone(s.rooms.find((r) => r.kind === 'farm'))).toBeNull();
    expect(ROOM_SHAPES.filter((x) => x.kind === 'hotel').every((x) => x.kitchen === undefined)).toBe(true);
  });
});

describe('guests never enter the kitchen (nav)', () => {
  it('the nav grid for guests blocks every cell of the zone, the player\'s grid does not', () => {
    const s = fresh();
    const room = roomOf(s);
    const zone = kitchenZone(room)!;
    const grid = buildNavGrid(room, itemBlockers(s.items, room.id));
    const g = npcGrid(grid, guestZones(s.items, room));
    for (let r = zone.y / BUILD_CELL; r < (zone.y + zone.h) / BUILD_CELL; r++) {
      for (let c = zone.x / BUILD_CELL; c < (zone.x + zone.w) / BUILD_CELL; c++) {
        expect(g.blocked[r * g.cols + c], `${c},${r} guests`).toBe(true);
      }
    }
    // The owner's own avatar may walk in (only the stove's cell is blocked by the stove itself).
    const free = (zone.y / BUILD_CELL) * grid.cols + zone.x / BUILD_CELL + 1;
    expect(grid.blocked[free]).toBeFalsy();
  });

  it('a guest path to a point in the kitchen ends outside it', () => {
    const s = fresh();
    const room = roomOf(s);
    const zone = kitchenZone(room)!;
    const grid = npcGrid(buildNavGrid(room, itemBlockers(s.items, room.id)), guestZones(s.items, room));
    const door = doorPoint(room);
    const path = npcPath(grid, door, { x: zone.x + 48, y: zone.y + 48 });
    for (const p of path) expect(p.x >= zone.x && p.x <= zone.x + zone.w && p.y >= zone.y && p.y <= zone.y + zone.h, `${p.x},${p.y}`).toBe(false);
  });

  it('a stool in the kitchen is no tavern seat; the same stool outside is', () => {
    let s = fresh();
    const zone = kitchenZone(roomOf(s))!;
    // A prep table (a surface, so a table) with a stool north of it, both inside the zone.
    s = withItem(s, 69, 'prep_table', 96, 384);
    s = withItem(s, 70, 'bar_stool', 80, 416, 'up');
    const stool = s.items.find((i) => i.uid === 70)!;
    expect(rectInZone(zone, footprintRect(stool, getFurnitureType('bar_stool')))).toBe(true);
    expect(tavernSeats(s.items, s.tavern.roomId, null).filter((k) => k.uid === 70)).toHaveLength(1); // a seat without the zone rule
    expect(tavernSeats(s.items, s.tavern.roomId, zone).filter((k) => k.uid === 70)).toEqual([]);
    // The same stool outside the zone (next to a table there) is a seat.
    const out = withItem(withItem(s, 71, 'long_table', 480, 320), 72, 'bar_stool', 448, 288);
    expect(tavernSeats(out.items, out.tavern.roomId, zone).some((k) => k.uid === 72)).toBe(true);
  });

  it('the seat cache follows the zone when the room levels up (same items, a bigger zone)', () => {
    const s = fresh();
    const room1 = roomOf(s);
    const a = tavernSeats(s.items, s.tavern.roomId, kitchenZone(room1));
    const b = tavernSeats(s.items, s.tavern.roomId, kitchenZone(roomAtLevel(room1, 3)));
    expect(a.length).toBe(b.length); // the start seats are all outside the biggest zone too
    expect(a).not.toBe(b);
  });

  it('the owner may build in the kitchen: furniture and the prep table can be placed in it', () => {
    const s = fresh();
    const room = roomOf(s);
    const zone = kitchenZone(room)!;
    // The nearest free spot to the middle of the zone is inside the walls, for the prep table and the pantry.
    for (const id of ['prep_table', 'pantry']) {
      const type = getFurnitureType(id);
      const pose = nearestValidPlacement(room, s.items, type, 'down', { x: zone.x + zone.w / 2, y: zone.y + zone.h / 2 })!;
      expect(pose, id).not.toBeNull();
      expect(rectInZone(zone, footprintRect(pose, type)), id).toBe(true);
    }
  });
});

describe('prep tables add dishes to a batch (step T1)', () => {
  const addTable = (s: GameState, uid: number, x: number, y: number, facing: 'down' | 'right' = 'down'): GameState => withItem(s, uid, 'prep_table', x, y, facing);

  it('the stove stands in the zone and starts without a bonus', () => {
    const s = crops(fresh());
    const room = roomOf(s);
    expect(prepBonus(s.items, room, stoveOf(s).uid)).toBe(0);
    const c = startCook(s, stoveOf(s).uid, 'roasted_turnip', 2, 0)!;
    expect(c.tavern.cooks[0]).toMatchObject({ qty: 2 });
    expect(c.tavern.cooks[0]!.bonus).toBeUndefined();
    expect(collectCook(c, stoveOf(s).uid, 1e9)!.qty).toBe(2);
  });

  it('a prep table next to the stove inside the zone: +1 dish; the inputs stay those of the batch you chose', () => {
    let s = crops(fresh());
    s = addTable(s, 80, 96, 384); // left of the stove (cells 2-3, row 11; the stove stands at cell 4)
    const room = roomOf(s);
    expect(prepTablesFor(s.items, room, stoveOf(s).uid).map((i) => i.uid)).toEqual([80]);
    expect(prepBonus(s.items, room, stoveOf(s).uid)).toBe(PREP_BONUS.perTable);
    const started = startCook(s, stoveOf(s).uid, 'roasted_turnip', 2, 0)!;
    expect(started.player.materials.turnip).toBe(20 - 2); // 1 turnip per dish: only the 2 you chose are used
    expect(cookYield(started.tavern.cooks[0]!)).toBe(3);
    const got = collectCook(started, stoveOf(s).uid, 1e9)!;
    expect(got.qty).toBe(3);
    expect(got.state.player.materials.roasted_turnip).toBe(3);
    expect(got.state.ledger.at(-1)).toMatchObject({ reason: 'cook', materials: { roasted_turnip: 3 } });
  });

  it('not next to the stove: no bonus (a gap, or only a corner touching)', () => {
    let s = crops(fresh());
    s = addTable(s, 80, 96, 448); // x 64..128, y 416..448: a one-cell gap (row 12) below the stove
    s = addTable(s, 81, 96, 416); // x 64..128, y 384..416: touches the stove (x 128..160, y 352..384) at a corner only
    expect(prepBonus(s.items, roomOf(s), stoveOf(s).uid)).toBe(0);
    expect(edgeAdjacent({ x: 224, y: 64, w: 32, h: 32 }, { x: 256, y: 32, w: 64, h: 32 })).toBe(false);
    expect(edgeAdjacent({ x: 224, y: 64, w: 32, h: 32 }, { x: 256, y: 64, w: 64, h: 32 })).toBe(true);
  });

  it('a stove outside the kitchen works without a bonus, also with a table touching it', () => {
    let s = crops(fresh());
    // A second stove in the middle of the room, with a table touching it: it still cooks, with no bonus.
    s = withItem(s, 90, 'stove', 400, 224);
    s = addTable(s, 91, 464, 224);
    expect(prepBonus(s.items, roomOf(s), 90)).toBe(0);
    const c = startCook(s, 90, 'roasted_turnip', 2, 0)!;
    expect(collectCook(c, 90, 1e9)!.qty).toBe(2);
  });

  it('at most PREP_BONUS.max extra dishes however many tables stand there', () => {
    let s = crops(fresh());
    // A second stove deep in the level 3 annex (inside rows 15..18, x 0..224) with tables on all four sides.
    s = withItem(s, 90, 'stove', 128, 544);
    s = addTable(s, 80, 64, 544); // west
    s = addTable(s, 81, 192, 544); // east
    s = addTable(s, 82, 128, 512); // north
    s = addTable(s, 83, 128, 576); // south
    const room3 = roomAtLevel(roomOf(s), 3);
    expect(prepTablesFor(s.items, room3, 90)).toHaveLength(4);
    expect(prepBonus(s.items, room3, 90)).toBe(PREP_BONUS.max);
    expect(PREP_BONUS.max).toBe(2);
  });

  it('the bonus is fixed when the batch starts: moving the table afterwards does not change it', () => {
    let s = crops(fresh());
    s = addTable(s, 80, 96, 384);
    const started = startCook(s, stoveOf(s).uid, 'roasted_turnip', 1, 0)!;
    const moved: GameState = { ...started, items: started.items.filter((i) => i.uid !== 80) };
    expect(collectCook(moved, stoveOf(s).uid, 1e9)!.qty).toBe(2);
  });

  it('a prep table in a hotel room or the bag counts for nothing', () => {
    let s = crops(fresh());
    s = addTable(s, 80, 96, 384);
    const bag: GameState = { ...s, items: s.items.map((i) => (i.uid === 80 ? { ...i, roomId: null } : i)) };
    expect(prepBonus(bag.items, roomOf(bag), stoveOf(bag).uid)).toBe(0);
    expect(floorRects(roomOf(s)).length).toBeGreaterThan(0);
  });

  it('kitchen pieces are catalog items for the tavern only, and count for appeal (copies count half, K1)', () => {
    for (const id of ['prep_table', 'pantry', 'sink', 'serving_hatch', 'register', 'tap_stand']) {
      const t = getFurnitureType(id);
      expect(t.placeIn, id).toBe('shop');
      expect(t.inCatalog, id).toBe(true);
      expect(t.appeal, id).toBeGreaterThan(0);
    }
    expect(['prep_table', 'pantry', 'sink', 'serving_hatch'].every((id) => getFurnitureType(id).kitchen === true)).toBe(true);
    expect(planPlacement(roomOf(fresh()), [], getFurnitureType('prep_table'), 0, 0, 'down').ok).toBe(false); // off the floor
    // Appeal: each kitchen type counts; K1 slice 2: every further copy counts half of the one before (5 sinks of 2 = 2 + 1 + 0.5 + 0.25 + 0.125).
    const s = fresh();
    const room = roomOf(s);
    const base = tavernAppeal(room, s.items);
    let more = s;
    for (let k = 0; k < 5; k++) more = withItem(more, 100 + k, 'sink', 160 + 32 * k, 320);
    const gain = tavernAppeal(room, more.items) - base;
    expect(gain).toBeGreaterThanOrEqual(3);
    expect(gain).toBeLessThanOrEqual(4); // 3.875 plus the start's own fraction, rounded down
    expect(tavernAppeal(room, withItem(s, 99, 'pantry', 480, 160).items) - base).toBeGreaterThanOrEqual(getFurnitureType('pantry').appeal);
  });
});
