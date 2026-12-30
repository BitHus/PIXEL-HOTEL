// THE BIG TAVERN (SAVE 92): nothing is lost, moved into something or re-seated when an older tavern becomes a big one, whatever its level and
// plan and however full it is.
import { describe, expect, it } from 'vitest';
import {
  canPlace, hearthBreast, roomBlockers, createNewPlayer, createRoom, doorX, doorZoneRect, floorCellList, footprintRect, getFurnitureType, growTavern, hallHearthSpot, innDoorSpotRects, OPENING_BEFORE_22DEC, readSave,
  rectInsideFloor, rectsOverlap, roomApart, roomAtLevel, runOf, SAVE_VERSION, spansOverlap, toSaveText, wallPieces, wallRuns, wallSpanOf,
  type FurnitureItem, type GameState, type Room, type RoomLevel,
} from './index.ts';
import { apartLayoutProblems } from './apartLayoutCheck.ts';

type Plan = 'open' | 'none' | 1 | 2 | 3;
const PLANS: readonly Plan[] = ['open', 'none', 1, 2, 3];

function oldRoom(id: number, level: RoomLevel, plan: Plan): Room {
  const { backRooms: _b, planV: _p, ...flat } = createRoom(id, 'shop', level, 1, 'square_shop');
  const room = plan === 'open' ? { ...flat, apartOffer: true as const } : { ...flat, backRooms: 'apart' as const, ...(plan === 'none' ? {} : { planV: plan }) };
  return roomAtLevel(room, level);
}

/** A SAVE 91 tavern, full: a crate on every free cell (one block, one plant, one painted cell), wall pieces on every wall, a drop, a rider. */
function full(level: RoomLevel, plan: Plan): GameState {
  const base = createNewPlayer(OPENING_BEFORE_22DEC, 0);
  const id = base.tavern.roomId;
  const room = oldRoom(id, level, plan);
  const free = floorCellList(room).filter(({ c, r }) => {
    const cell = { x: c * 32, y: r * 32, w: 32, h: 32 };
    return !rectsOverlap(cell, doorZoneRect(room)) && !innDoorSpotRects(room).some((d) => rectsOverlap(d, cell));
  });
  const items: FurnitureItem[] = base.items.filter((i) => i.roomId !== id);
  let uid = 1000;
  const add = (typeId: string, x: number, y: number, more: Partial<FurnitureItem> = {}): number => {
    items.push({ uid, typeId, ownerId: base.player.id, roomId: id, x, y, facing: 'down', onItemUid: null, ...more });
    return uid++;
  };
  const [block, plant, ...cells] = free;
  for (const { c, r } of cells) add('crate', c * 32 + 16, r * 32 + 32);
  const under = items.find((i) => i.uid === 1000)!;
  add('lamp', under.x, under.y, { onItemUid: under.uid });
  for (const run of wallRuns(room)) {
    const at = (run.from + run.to) / 2;
    if (run.side === 'back') add('wall_torch', at, run.line - 20);
    else if (run.side === 'front') add('wall_torch', at, run.line, { wallSide: 'front', z: 8 });
    else add('wall_torch', run.line, at, { wallSide: run.side, z: 8 });
  }
  const filled: Room = {
    ...room,
    blocks: { [`${block!.c},${block!.r}`]: [{ id: 'dirt', hits: 0, hitAt: 0 }] },
    plants: { [`${plant!.c},${plant!.r}`]: { seed: 'dirt_seed', plantedAt: 1, readyAt: 2 } as never },
    floorCells: { '3,9': 'stone' },
    drops: [{ id: 1, item: 'wood', qty: 2, rank: 'common', x: 100, y: 300, vx: 0, vy: 0, ageMs: 0, by: 'break', from: 'block_break', at: 1 }] as never,
  };
  return { ...base, items, nextUid: uid, rooms: base.rooms.map((r) => (r.id === id ? filled : r)) };
}

const tavernOf = (s: GameState): Room => s.rooms.find((r) => r.id === s.tavern.roomId)!;

describe('SAVE 91 -> 92: an older tavern grows and nothing is lost', () => {
  for (const plan of PLANS) it.each([1, 2, 3] as const)(`plan ${plan}, level %i, every cell and wall full`, (level) => {
    const before = full(level, plan);
    const from = tavernOf(before);
    const after = growTavern(before);
    const to = tavernOf(after);
    expect(to.shape).toBe('tavern_hall');
    expect(to.level).toBe(level);
    expect(to.w).toBeGreaterThanOrEqual(from.w);
    expect(to.h).toBeGreaterThanOrEqual(from.h);
    expect(floorCellList(to).length).toBeGreaterThan(floorCellList(from).length);
    expect(to.planV).toBe(from.planV);
    expect(to.apartOffer).toBe(from.apartOffer);
    // Every piece is still there, in the tavern, on what it stood on.
    expect(after.items.map((i) => [i.uid, i.typeId, i.roomId, i.onItemUid, i.facing])).toEqual(before.items.map((i) => [i.uid, i.typeId, i.roomId, i.onItemUid, i.facing]));
    expect(after.player.wallet).toEqual(before.player.wallet);
    expect(after.ledger).toEqual(before.ledger);
    const here = after.items.filter((i) => i.roomId === to.id && i.onItemUid === null);
    const floor = here.filter((i) => !getFurnitureType(i.typeId).wall).map((i) => footprintRect(i, getFurnitureType(i.typeId)));
    const taken = new Set(floor.map((f) => `${f.x},${f.y}`));
    expect(taken.size).toBe(floor.length);
    const keep = [doorZoneRect(to), ...innDoorSpotRects(to)];
    for (const f of floor) {
      expect(rectInsideFloor(to, f)).toBe(true);
      expect(keep.some((k) => rectsOverlap(k, f))).toBe(false);
    }
    // Floor pieces only ever move down, by nothing or by the two new kitchen rows.
    for (const i of here) {
      const was = before.items.find((o) => o.uid === i.uid)!;
      if (getFurnitureType(i.typeId).wall) continue;
      expect(i.x).toBe(was.x);
      expect([0, 64]).toContain(i.y - was.y);
    }
    const runs = wallRuns(to);
    const spans = here.filter((i) => getFurnitureType(i.typeId).wall).map((i) => wallSpanOf(to, i, getFurnitureType(i.typeId), runs)!);
    for (const s of spans) expect(runOf(runs, s)).not.toBeNull();
    spans.forEach((a, k) => spans.slice(k + 1).forEach((b) => expect(spansOverlap(a, b)).toBe(false)));
    // Blocks, plants, paint and drops.
    const counts = (r: Room) => [r.blocks, r.plants, r.floorCells ?? {}].map((l) => Object.keys(l).length);
    expect(counts(to)).toEqual(counts(from));
    for (const k of [...Object.keys(to.blocks), ...Object.keys(to.plants), ...Object.keys(to.floorCells!)]) {
      const [c, r] = k.split(',').map(Number) as [number, number];
      expect(taken.has(`${c * 32},${r * 32}`)).toBe(k === Object.keys(to.floorCells!)[0]);
    }
    expect(to.drops).toHaveLength(1);
    // Twice is the same as once, and the whole save file goes the same way.
    expect(growTavern(after)).toBe(after);
    const file = JSON.parse(toSaveText(before, 5)) as { version: number };
    file.version = 91;
    const read = readSave(JSON.stringify(file));
    if (!read.ok) throw new Error(read.problem);
    expect(read.dropped).toBe(0);
    expect(tavernOf(read.state)).toEqual(to);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(92);
  });

  it('a real old tavern stays a good tavern: guests at the bar and at the tables move along', () => {
    const s = createNewPlayer(OPENING_BEFORE_22DEC, 0);
    const chair = s.items.find((i) => i.typeId === 'chair')!;
    const guest = { id: 5, x: chair.x, y: chair.y, path: [{ x: 288, y: 500 }] } as never;
    const after = growTavern({ ...s, tavern: { ...s.tavern, guests: [guest] } });
    const g = after.tavern.guests[0]!;
    expect([g.x, g.y, g.path[0]]).toEqual([chair.x, chair.y + 64, { x: 288, y: 564 }]);
    expect(apartLayoutProblems(after, { seats: true })).toEqual([]);
  });

  it('a window never jumps under a saved decoration: the old walls keep their windows', () => {
    for (const plan of PLANS) for (const level of [1, 2, 3] as const) {
      const from = oldRoom(2, level, plan);
      const to = roomAtLevel({ ...from, shape: 'tavern_hall' }, level);
      const by = roomApart(from) ? 2 : 0;
      const windows = new Map(wallPieces(to).map((p) => [`${p.side}:${p.c},${p.r}`, p.window]));
      for (const p of wallPieces(from)) if (p.side === 'back' || p.side === 'left') expect(windows.get(`${p.side}:${p.c},${p.r + (by && p.r >= 5 ? by : 0)}`), `${plan} ${level} ${p.side}:${p.c},${p.r}`).toBe(p.window);
    }
  });

  it('other old shapes and a tavern with its own floor plan stay as they are', () => {
    const s = createNewPlayer({ ...OPENING_BEFORE_22DEC, shopShape: 'long' }, 0);
    expect(growTavern(s)).toBe(s);
    const own = createNewPlayer(OPENING_BEFORE_22DEC, 0);
    const planned = { ...own, rooms: own.rooms.map((r) => (r.kind === 'shop' ? { ...r, plan: { v: 1 as const, ox: 0, built: 0, spare: 0, kitchenCols: 0, rows: [[[0, 9]]] as [number, number][][] } } : r)) };
    expect(growTavern(planned)).toBe(planned);
  });

  it('91 -> 92: an old tavern with an empty drop still loads, and the message names only a room that grew', () => {
    const at91 = (s: GameState) => readSave(JSON.stringify({ ...JSON.parse(toSaveText(s, 5)), version: 91 }));
    const old = full(1, 3);
    const holed = { ...old, rooms: old.rooms.map((r) => (r.kind === 'shop' ? { ...r, drops: [null, ...(r.drops ?? [])] as never } : r)) };
    const read = at91(holed);
    if (!read.ok) throw new Error(read.problem);
    expect(read.dropped).toBe(1);
    expect(tavernOf(read.state).shape).toBe('tavern_hall');
    expect(tavernOf(read.state).drops).toHaveLength(1);
    expect(read.grew.tavern).toBe(true);
    const long = at91(createNewPlayer({ ...OPENING_BEFORE_22DEC, shopShape: 'long' }, 0));
    expect(long.ok && long.grew.tavern).toBe(false);
  });
});

describe('a new tavern (planV 4)', () => {
  const s = createNewPlayer(undefined, 0);
  const room = tavernOf(s);
  it('is 25 x 14 with a 12 x 8 kitchen in the same room', () => {
    const back = roomApart(room)!;
    expect([room.shape, room.planV, room.w / 32, (room.h - back.shift) / 32]).toEqual(['tavern_hall', 4, 25, 14]);
    expect([back.floor[0]!.w / 32, back.floor[0]!.h / 32]).toEqual([12, 8]);
    expect(doorX(room) / 32).toBe(13);
  });
  it('starts with one table, one chair, one cask and one stove, all in a good place', () => {
    const n = (id: string) => s.items.filter((i) => i.roomId === room.id && i.typeId === id).length;
    expect([n('table'), n('chair'), n('brewing_barrel'), n('stove')]).toEqual([1, 1, 1, 1]);
    expect(apartLayoutProblems(s, { seats: true })).toEqual([]);
  });
  it('has its hearth on the back wall, clear of the cask', () => {
    const h = hallHearthSpot(room);
    const cask = s.items.find((i) => i.typeId === 'brewing_barrel')!;
    expect(h.side).toBe('back');
    expect(cask.x - 16 - (h.x + 1.08 * 32)).toBeGreaterThanOrEqual(0);
    // OWNER 30 DEC: a real chimney breast. Its floor is taken, the fireplace fits on it, nothing hangs on it, and an older hearth stays flush.
    const b = hearthBreast(room)!;
    expect(b.x <= h.x - 1.08 * 32 + 8 && b.x + b.w >= h.x + 1.08 * 32 && b.y === h.y).toBe(true);
    expect(roomBlockers(room, [])).toContainEqual(b);
    expect(canPlace(room, [], getFurnitureType('crate'), b.x + 16, b.y + 32, 'down')).toBe(false);
    expect(canPlace(room, [], getFurnitureType('wall_torch'), h.x, h.y - 20, 'down')).toBe(false);
    expect(hearthBreast(createRoom(9, 'shop', 1, 1, 'square_shop'))).toBeNull();
  });
  it('keeps every start piece on its spot at the bigger levels', () => {
    for (const level of [2, 3] as const) {
      const big = roomAtLevel(room, level);
      expect(apartLayoutProblems({ ...s, rooms: s.rooms.map((r) => (r.id === big.id ? big : r)) })).toEqual([]);
    }
  });
});
