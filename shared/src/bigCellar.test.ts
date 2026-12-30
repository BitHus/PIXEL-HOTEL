// THE BIG CELLAR (SAVE 77): nothing is lost when an old cellar becomes 12 x 8, whatever its level and however full it is.
import { describe, expect, it } from 'vitest';
import {
  canHangOnSide, sidePoint,
  applyChange, canPlace, CELLAR_LEVEL_TILES, cellarLoamCells, createNewPlayer, createRoom, doorZoneRect, fillCask, footprintRect, floorRects, floorCellList,
  getFurnitureType, growCellar92, innDoorSpots, planDoorX, readSave, rectInsideFloor, rectsOverlap, rehangWalls, runOf, toSaveText, upgradeRoom, validPlan, wallRuns, wallSpanOf,
  type FurnitureItem, type GameState, type Room, type RoomPlan,
} from './index.ts';
import { boughtCellar } from './testBoughtCellar.ts';

const OLD = [[8, 5], [10, 5], [10, 7]] as const;
const OLD_LOAM = [['0,2', '0,3', '0,4', '1,4'], ['0,2', '0,3', '0,4', '1,4', '2,4', '3,4'], ['0,2', '0,3', '0,4', '1,4', '2,4', '3,4', '0,5', '0,6']] as const;
type Level = 1 | 2 | 3;

/** A SAVE 76 cellar of this level, full: a piece on every free floor cell, wall pieces on all four old walls, a bed full of mushrooms, two casks. */
function oldSave(level: Level): GameState {
  const base = createNewPlayer(undefined, 0);
  const rich = applyChange({ ...base, player: { ...base.player, level: 9 } }, { reason: 'debug', gems: 5000, materials: { root_ale: 9 } }, 1)!;
  let s = boughtCellar(rich, 2);
  const id = s.player.cellarRoomId!;
  // Back then a new cellar came with one keg rack (two loose casks since SAVE 78).
  const free = s.items.filter((i) => i.roomId === id);
  s = { ...s, items: s.items.filter((i) => i !== free[1]).map((i) => (i === free[0] ? { ...i, typeId: 'keg_rack', x: 128 } : i)) };
  const rack = s.items.find((i) => i.roomId === id)!;
  s = fillCask(fillCask(s, rack.uid, 0, 'root_ale', 3, 3)!, rack.uid, 1, 'root_ale', 2, 4)!;
  const [w, h] = OLD[level - 1]!;
  const bed: readonly string[] = OLD_LOAM[level - 1]!;
  const items: FurnitureItem[] = [...s.items];
  let uid = s.nextUid;
  const add = (typeId: string, x: number, y: number, more: Partial<FurnitureItem> = {}) => items.push({ uid: uid++, typeId, ownerId: s.player.id, roomId: id, x, y, facing: 'down', onItemUid: null, ...more } as FurnitureItem);
  const taken = footprintRect(rack, getFurnitureType('keg_rack'));
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const cell = { x: c * 32, y: r * 32, w: 32, h: 32 };
    if (bed.includes(`${c},${r}`) || (r === 0 && (c === 1 || c === 2)) || rectsOverlap(cell, taken)) continue;
    add('crate', c * 32 + 16, r * 32 + 32);
  }
  const W = w * 32;
  const H = h * 32;
  add('wall_torch', 200, -8);
  for (const y of [48, 112]) {
    add('wall_torch', 0, y, { wallSide: 'left', z: 8 });
    add('wall_torch', W, y, { wallSide: 'right', z: 8 });
  }
  for (const x of [32, 96, 176, 208]) add('wall_torch', x, H, { wallSide: 'front', z: 8 });
  const plants: Room['plants'] = {};
  bed.forEach((k, i) => (plants[k] = { seed: 'glowcap_spore', plantedAt: i, readyAt: 1000 + i }));
  const rooms = s.rooms.map((r) => (r.id === id ? { ...r, level, w: W, h: H, plants, floorCells: { '3,2': 'stone' }, drops: [{ id: 1, item: 'root_ale', n: 2, x: 100, y: 100 }] as never } : r));
  return { ...s, items, rooms, nextUid: uid };
}

function load76(s: GameState): GameState {
  const file = JSON.parse(toSaveText(s, 5)) as { version: number };
  file.version = 76;
  const r = readSave(JSON.stringify(file), 92); // these steps only; the big stair (92 -> 93) has its own tests (vaultCellar.test.ts)
  if (!r.ok) throw new Error(r.problem);
  expect(r.migrated).toBe(true);
  expect(r.dropped).toBe(0);
  return r.state;
}

describe('SAVE 76 -> 77: the cellar becomes as big as it is now (16 x 12 since SAVE 92) and nothing is lost', () => {
  it.each([1, 2, 3] as const)('a full level %i cellar', (level) => {
    const old = oldSave(level);
    const next = load76(old);
    const id = old.player.cellarRoomId!;
    const room = next.rooms.find((r) => r.id === id)!;
    const was = old.rooms.find((r) => r.id === id)!;
    expect([room.w, room.h, room.level]).toEqual([512, 384, level]);
    // The same things: every piece, every one still in the cellar, gems, bag, casks, drops, paint.
    expect(next.items.map((i) => [i.uid, i.typeId])).toEqual(old.items.map((i) => [i.uid, i.typeId]));
    expect(next.items.filter((i) => i.roomId === id).length).toBe(old.items.filter((i) => i.roomId === id).length);
    expect(next.player.wallet).toEqual({ ...old.player.wallet, gems: old.player.wallet.gems + 300 }); // it was bought: SAVE 92 gives that back
    expect(next.player.materials).toEqual(old.player.materials);
    expect(next.tavern.casks).toEqual(old.tavern.casks);
    expect(next.tavern.casks).toHaveLength(2);
    expect(room.drops).toEqual(was.drops);
    expect(room.floorCells).toEqual(was.floorCells);
    // Everything but what stood in the new door zone or hung on a moved wall is exactly where it was.
    const zone = doorZoneRect(room);
    const runs = wallRuns(room);
    for (const i of next.items.filter((x) => x.roomId === id)) {
      const t = getFurnitureType(i.typeId);
      const o = old.items.find((x) => x.uid === i.uid)!;
      if (t.wall) {
        expect(runOf(runs, wallSpanOf(room, i, t, runs)!), `${i.wallSide ?? 'back'} ${i.x},${i.y}`).not.toBeNull();
        if (i.wallSide !== 'right' && i.wallSide !== 'front') expect(i).toEqual(o);
        if (i.wallSide === 'right') expect([i.x, i.y, i.z]).toEqual([512, o.y, o.z]);
      } else {
        expect(rectInsideFloor(room, footprintRect(i, t))).toBe(true);
        expect(rectsOverlap(footprintRect(i, t), zone)).toBe(false);
        if (!rectsOverlap(footprintRect(o, t), zone)) expect(i).toEqual(o);
      }
    }
    // Nothing overlaps on the walls; the new mushrooms' cells are bare.
    const walls = next.items.filter((x) => x.roomId === id && x.wallSide);
    expect(new Set(walls.map((x) => `${x.wallSide}:${x.x},${x.y}`)).size).toBe(walls.length);
    // The bed: as many mushrooms, the same ones, all on loam.
    const loam = cellarLoamCells(room).map(({ c, r }) => `${c},${r}`);
    expect(Object.keys(room.plants).sort()).toEqual([...loam].sort());
    expect(Object.values(room.plants).map((p) => p.plantedAt).sort()).toEqual(Object.values(was.plants).map((p) => p.plantedAt).sort());
    const crates = next.items.filter((x) => x.roomId === id && x.typeId === 'crate').map((x) => `${(x.x - 16) / 32},${x.y / 32 - 1}`);
    for (const k of loam) expect(crates).not.toContain(k);
    // Bought floor is credit; a level 1 cellar has no plan.
    expect(room.plan?.spare).toBe(level === 1 ? undefined : CELLAR_LEVEL_TILES[level - 1]);
    // Loading it again changes nothing.
    const again = readSave(toSaveText(next, 6));
    expect(again.ok && again.state.items).toEqual(next.items);
    expect(again.ok && again.state.rooms).toEqual(next.rooms);
  });

  it('a save without a cellar stays as it is', () => {
    const s = createNewPlayer(undefined, 0);
    expect(load76(s).rooms).toEqual(JSON.parse(JSON.stringify(s.rooms)));
  });
});

describe('SAVE 91 -> 92: the 12 x 8 cellar becomes 16 x 12 and nothing is lost', () => {
  it.each([1, 2, 3] as const)('a full level %i cellar', (level) => {
    // The 12 x 8 cellar as SAVE 91 kept it: every cell full but the bed and the door zone, pieces on all four walls.
    const s = load76(oldSave(level));
    const id = s.player.cellarRoomId!;
    const { worn: _w, planV: _p, ...now } = s.rooms.find((r) => r.id === id)!; // an old cellar is whole
    const small: Room = { ...now, w: 384, h: 256 };
    const items = s.items.filter((i) => i.roomId !== id || (i.typeId !== 'wall_torch' && i.x < 384 && i.y <= 256));
    let uid = s.nextUid;
    const add = (typeId: string, x: number, y: number, more: Partial<FurnitureItem> = {}) => items.push({ uid: uid++, typeId, ownerId: s.player.id, roomId: id, x, y, facing: 'down', onItemUid: null, ...more } as FurnitureItem);
    const bed = new Set(cellarLoamCells(now).map(({ c, r }) => `${c},${r}`));
    for (let r = 0; r < 8; r++) for (let c = 0; c < 12; c++) {
      const cell = { x: c * 32, y: r * 32, w: 32, h: 32 };
      if (bed.has(`${c},${r}`) || (r === 0 && (c === 1 || c === 2)) || (r === 7 && c >= 5 && c <= 6) || items.some((i) => i.roomId === id && rectsOverlap(cell, footprintRect(i, getFurnitureType(i.typeId))))) continue;
      add('crate', c * 32 + 16, r * 32 + 32);
    }
    add('wall_torch', 200, -8);
    add('wall_torch', 0, 48, { wallSide: 'left', z: 8 });
    add('wall_torch', 384, 112, { wallSide: 'right', z: 8 });
    for (const x of [32, 96, 280]) add('wall_torch', x, 256, { wallSide: 'front', z: 8 });
    const old: GameState = { ...s, items, nextUid: uid, rooms: s.rooms.map((r) => (r.id === id ? small : r)) };
    const next = growCellar92(old);
    const room = next.rooms.find((r) => r.id === id)!;
    expect([room.w, room.h, room.level]).toEqual([512, 384, level]);
    expect({ ...room, w: 0, h: 0 }).toEqual({ ...small, w: 0, h: 0 }); // plants, drops, painted floor, floor credit: as they were
    expect(room.worn).toBeUndefined();
    expect(next.tavern.casks).toEqual(old.tavern.casks);
    expect(next.player).toEqual(old.player);
    const zone = doorZoneRect(room);
    const runs = wallRuns(room);
    for (const o of old.items) {
      const i = next.items.find((x) => x.uid === o.uid)!;
      expect(i.roomId).toBe(o.roomId);
      if (o.roomId !== id) continue;
      const t = getFurnitureType(i.typeId);
      if (t.wall) expect(runOf(runs, wallSpanOf(room, i, t, runs)!), `${i.wallSide ?? 'back'} ${i.x},${i.y}`).not.toBeNull();
      else {
        expect(rectsOverlap(footprintRect(i, t), zone)).toBe(false);
        expect(i).toEqual(o);
      }
    }
    // Once is enough, and a cellar with its own drawn plan is left alone.
    expect(growCellar92(next)).toBe(next);
  });
});

describe('a wall that moves takes its pieces along (upgradeRoom left them in the middle of the room)', () => {
  it('the hotel room: a piece on the old right and front wall hangs on the new ones after an upgrade', () => {
    const base = createNewPlayer(undefined, 0);
    const s0 = applyChange({ ...base, player: { ...base.player, level: 9 } }, { reason: 'debug', gems: 50000 }, 1)!;
    const id = s0.player.hotelRoomId;
    const room = s0.rooms.find((r) => r.id === id)!;
    const run = (side: 'right' | 'front') => wallRuns(room).find((r) => r.side === side)!;
    const lamp = (uid: number, more: Partial<FurnitureItem>) => ({ uid, typeId: 'wall_torch', ownerId: s0.player.id, roomId: id, x: 0, y: 0, facing: 'down', onItemUid: null, z: 0, ...more }) as FurnitureItem;
    const items = [...s0.items, lamp(9001, { wallSide: 'right', x: run('right').line, y: run('right').from + 48 }), lamp(9002, { wallSide: 'front', x: run('front').from + 48, y: run('front').line })];
    const next = upgradeRoom({ ...s0, items, nextUid: 9003 }, id, 5)!;
    const grown = next.rooms.find((r) => r.id === id)!;
    expect(grown.w > room.w || grown.h > room.h).toBe(true);
    const runs = wallRuns(grown);
    for (const uid of [9001, 9002]) {
      const i = next.items.find((x) => x.uid === uid)!;
      expect(i.roomId).toBe(id);
      expect(runOf(runs, wallSpanOf(grown, i, getFurnitureType(i.typeId), runs)!)).not.toBeNull();
    }
    expect(rehangWalls(next.items, grown)).toEqual(next.items);
  });

  it('the hotel room, side walls full at every place: nothing hangs before a window the bigger room got (review 1146), what hung right stays, nothing is lost', () => {
    let moved = 0;
    for (const level of [1, 2] as const) for (const z of [0, 16, 32]) for (let shift = 0; shift < 48; shift += 4) {
      const base = createNewPlayer(undefined, 0);
      let s = applyChange({ ...base, player: { ...base.player, level: 30 } }, { reason: 'debug', gems: 90000 }, 1)!;
      const id = s.player.hotelRoomId;
      if (level === 2) s = upgradeRoom(s, id, 2)!;
      const room = s.rooms.find((r) => r.id === id)!;
      const t = getFurnitureType('wall_torch');
      for (const run of wallRuns(room)) {
        const side = run.side;
        if (side === 'back') continue;
        for (let at = run.from + shift; at < run.to; at += 4) {
          if (!canHangOnSide(room, s.items, t, side, run.line, at, z)) continue;
          s = { ...s, nextUid: s.nextUid + 1, items: [...s.items, { uid: s.nextUid, typeId: t.id, ownerId: s.player.id, roomId: id, facing: 'down', onItemUid: null, wallSide: side, z, ...sidePoint(side, run.line, at) } as FurnitureItem] };
        }
      }
      const next = upgradeRoom(s, id, 5)!;
      const grown = next.rooms.find((r) => r.id === id)!;
      expect(next.items.map((i) => i.uid)).toEqual(s.items.map((i) => i.uid));
      const legal = (i: FurnitureItem, others: readonly FurnitureItem[]): boolean => canHangOnSide(grown, others, t, i.wallSide!, i.wallSide === 'front' ? i.y : i.x, i.wallSide === 'front' ? i.x : i.y, i.z ?? 0);
      for (const o of s.items.filter((i) => i.roomId === id && i.wallSide)) {
        const i = next.items.find((x) => x.uid === o.uid)!;
        if (i.roomId === id) expect(legal(i, next.items.filter((x) => x.uid !== i.uid)), `level ${level}: ${i.wallSide} ${i.x},${i.y} z ${i.z}`).toBe(true);
        if (legal(o, [])) expect(i).toEqual(o);
        else moved++;
      }
    }
    expect(moved).toBeGreaterThan(0);
  });
});

describe('Room.plan is read in full (the later steps need no new save shape)', () => {
  const plan = (more: Partial<RoomPlan>): RoomPlan => ({ v: 1, ox: 0, built: 0, spare: 0, kitchenCols: 0, ...more });
  const room = (p: RoomPlan): Room => ({ ...createRoom(5, 'cellar', 1, 1), plan: p });

  it('an L of rows is the floor; its own door; walls follow', () => {
    const l = room(plan({ rows: [[[0, 6]], [[0, 6]], [[0, 3]], [[0, 3], [4, 6]]], door: 2 }));
    expect(floorCellList(l)).toHaveLength(6 + 6 + 3 + 5);
    expect(floorRects(l)).toHaveLength(3);
    expect(planDoorX(l.plan)).toBe(64);
    expect(wallRuns(l).filter((r) => r.side === 'front').length).toBeGreaterThan(1);
  });

  it('ox 8: the doors stand 8 cells further right with the core', () => {
    const [door] = innDoorSpots(room(plan({ ox: 8, rows: Array.from({ length: 8 }, () => [[0, 20]] as [number, number][]) })));
    expect(door).toMatchObject({ col: 9, spot: { x: 288, y: 0, w: 64, h: 32 } });
  });

  it('a damaged plan counts as none', () => {
    const bad = [{ v: 2 }, { ox: -1 }, { rows: [] }, { rows: [[]] }, { rows: [[[3, 3]]] }, { rows: [[[0, 4], [2, 6]]] }, { rows: [[[0, 1e9]]] }, { spare: Number.NaN }] as Partial<RoomPlan>[];
    for (const b of bad) {
      expect(validPlan(plan(b)), JSON.stringify(b)).toBeNull();
      expect(floorRects(room(plan(b)))).toEqual(floorRects(createRoom(5, 'cellar', 1, 1)));
    }
    expect(canPlace(room(plan({ spare: 9 })), [], getFurnitureType('crate'), 368, 256, 'down')).toBe(true);
  });
});
