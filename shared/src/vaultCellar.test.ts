// THE BIG STAIR FOR EVERY CELLAR (SAVE 92 -> 93): nothing is lost, nothing is stuck, whatever stood in the old cellar.
import { describe, expect, it } from 'vitest';
import {
  applyChange, buildNavGrid, buildWalkGrid, canPlace, CELLAR_LOAM_CELLS, cellarLoamCells, canStandFree, createNewPlayer, doorReachesMiddle, fillCask, footprintRect, footprintSize, freeCentre, FURNITURE_TYPES, getFurnitureType,
  innDoorSpotRects, innTravel, plantProblem, reachableCells, readSave, rectInsideFloor, rectsOverlap, rehangWalls, roomBlockers, runOf, SAVE_VERSION, softFoot, stairHides, toSaveText, upgradeRoom, vaultBlockers, walkBlockers, wallRuns, wallSpanOf,
  type FurnitureItem, type GameState, type Room,
} from './index.ts';
import { boughtCellar } from './testBoughtCellar.ts';

type Level = 1 | 2 | 3;
const U = 32;
const FLOOR = FURNITURE_TYPES.filter((t) => !t.wall && (t.placeIn === 'both' || t.casks));
const WALL = FURNITURE_TYPES.filter((t) => t.wall && (t.placeIn === 'both'));

/** A bought cellar of this level as SAVE 92 kept it (16 x 12, the red arch door), with two filled casks and a full mushroom bed. */
function bought(level: Level): GameState {
  const base = createNewPlayer(undefined, 0);
  const rich = applyChange({ ...base, player: { ...base.player, level: 9 } }, { reason: 'debug', gems: 5000, materials: { root_ale: 9 } }, 1)!;
  let s = boughtCellar(rich, 2);
  const id = s.player.cellarRoomId!;
  for (const c of s.items.filter((i) => i.roomId === id)) s = fillCask(s, c.uid, 0, 'root_ale', 3, 3)!;
  const plants: Room['plants'] = {};
  CELLAR_LOAM_CELLS[level - 1]!.forEach(([c, r], i) => (plants[`${c},${r}`] = { seed: 'glowcap_spore', plantedAt: i, readyAt: 1000 + i }));
  return { ...s, rooms: s.rooms.map((r) => (r.id === id ? { ...r, level, plants, floorCells: { '3,2': 'stone' } } : r)) };
}
const cellar = (s: GameState): Room => s.rooms.find((r) => r.id === s.player.cellarRoomId)!;
function add(s: GameState, typeId: string, x: number, y: number, more: Partial<FurnitureItem> = {}): GameState {
  const item = { uid: s.nextUid, typeId, ownerId: s.player.id, roomId: cellar(s).id, x, y, facing: 'down', onItemUid: null, ...more } as FurnitureItem;
  return { ...s, items: [...s.items, item], nextUid: s.nextUid + 1 };
}
function load(s: GameState, version = 92): GameState {
  const r = readSave(JSON.stringify({ ...JSON.parse(toSaveText(s, 5)), version }));
  if (!r.ok) throw new Error(r.problem);
  expect([r.migrated, r.dropped]).toEqual([true, 0]);
  expect(r.stair).not.toBeNull();
  return r.state;
}
/** The cells the player can walk to from the way out. */
function reach(room: Room, items: readonly FurnitureItem[]): boolean[] {
  const grid = buildWalkGrid(room, items);
  const out = grid.blocked.map(() => false);
  for (const d of innDoorSpotRects(room)) for (let x = d.x; x < d.x + d.w; x += U) {
    const at = (d.y / U) * grid.cols + x / U;
    expect(grid.blocked[at]).toBe(false);
    reachableCells(grid, at).forEach((v, i) => { if (v) out[i] = true; });
  }
  return out;
}
const touches = (r: boolean[], i: FurnitureItem): boolean => {
  const f = footprintRect(i);
  const out: boolean[] = [];
  for (let x = f.x / U; x < (f.x + f.w) / U; x++) out.push(f.y >= U && r[(f.y / U - 1) * 16 + x]!, r[((f.y + f.h) / U) * 16 + x]!);
  for (let y = f.y / U; y < (f.y + f.h) / U; y++) out.push(f.x >= U && r[y * 16 + f.x / U - 1]!, f.x + f.w < 512 && r[y * 16 + (f.x + f.w) / U]!);
  return out.some((v) => v === true);
};

/** Everything that must hold after the load, for any old cellar. Returns how many pieces went to the bag. */
function check(old: GameState, next: GameState): number {
  const was = cellar(old);
  const room = cellar(next);
  expect(room).toMatchObject({ planV: 4, level: was.level, w: 512, h: 384, id: was.id, floorCells: was.floorCells, floorStyle: was.floorStyle, wallStyle: was.wallStyle });
  expect(room.worn).toBeUndefined(); // whole, not run down
  // The same things, the same worth, the casks as full as they were.
  expect(next.items.map((i) => [i.uid, i.typeId])).toEqual(old.items.map((i) => [i.uid, i.typeId]));
  expect(next.player.wallet).toEqual(old.player.wallet);
  expect(next.player.materials).toEqual(old.player.materials);
  expect(next.tavern.casks).toEqual(old.tavern.casks);
  expect(next.items.filter((i) => i.roomId !== was.id && i.roomId !== null)).toEqual(old.items.filter((i) => i.roomId !== was.id && i.roomId !== null));
  // Every mushroom, on the new bed.
  expect(Object.values(room.plants).map((p) => p.plantedAt).sort()).toEqual(Object.values(was.plants).map((p) => p.plantedAt).sort());
  const loam = cellarLoamCells(room).map(({ c, r }) => `${c},${r}`);
  for (const k of Object.keys(room.plants)) expect(loam).toContain(k);

  const shut = [...vaultBlockers(room), ...innDoorSpotRects(room)];
  const runs = wallRuns(room);
  const solids: FurnitureItem[] = [];
  let bag = 0;
  const before = reach(was, old.items);
  const after = reach(room, next.items);
  for (const o of old.items.filter((i) => i.roomId === was.id)) {
    const i = next.items.find((x) => x.uid === o.uid)!;
    const t = getFurnitureType(i.typeId);
    if (i.roomId === null) { bag++; expect(i.onItemUid).toBeNull(); continue; }
    expect(i.roomId).toBe(was.id);
    expect(i.onItemUid).toBe(o.onItemUid);
    if (i.onItemUid !== null) { // it rides along on its table
      const [h0, h1] = [old, next].map((s) => s.items.find((x) => x.uid === o.onItemUid)!);
      expect([i.x - h1!.x, i.y - h1!.y]).toEqual([o.x - h0!.x, o.y - h0!.y]);
      continue;
    }
    const name = `${i.typeId} ${o.x},${o.y} -> ${i.x},${i.y}`;
    if (t.wall) {
      const span = wallSpanOf(room, i, t, runs)!;
      expect(runOf(runs, span), name).not.toBeNull();
      expect(stairHides(room, i.wallSide ?? 'back', span.from, i.z ?? 0), name).toBe(false);
    } else if (t.placeFree) {
      const c = freeCentre(i, t);
      expect(canStandFree(room, next.items.filter((x) => x.uid !== i.uid), t, c) && !shut.some((r) => rectsOverlap(softFoot(c), r)), name).toBe(true);
    } else {
      const f = footprintRect(i, t);
      expect(rectInsideFloor(room, f) && !shut.some((r) => rectsOverlap(f, r)), name).toBe(true);
      if (!t.blocks) continue;
      solids.push(i);
      if (touches(before, o)) expect(touches(after, i), `${name} can be walked to`).toBe(true);
    }
  }
  const cells = solids.map((i) => footprintRect(i));
  const plants = Object.keys(room.plants).map((k) => { const [c, r] = k.split(',').map(Number) as [number, number]; return { x: c * U, y: r * U, w: U, h: U }; });
  cells.forEach((a, k) => { for (const b of [...cells.slice(k + 1), ...plants]) expect(rectsOverlap(a, b)).toBe(false); });
  // What was open is open, and the room still takes new pieces.
  const grid = buildNavGrid(room, walkBlockers(room, next.items));
  before.forEach((v, i) => { if (v && !grid.blocked[i]) expect(after[i], `cell ${i % 16},${Math.floor(i / 16)}`).toBe(true); });
  if (doorReachesMiddle(was, roomBlockers(was, old.items))) expect(doorReachesMiddle(room, roomBlockers(room, next.items))).toBe(true);
  // Both ways through the door; loading again changes nothing.
  expect(innTravel(next, room.id, 'cellar_to_tavern')?.roomId).toBe(next.tavern.roomId);
  expect(innTravel(next, next.tavern.roomId, 'tavern_to_cellar')?.roomId).toBe(room.id);
  const again = readSave(toSaveText(next, 6));
  expect(again.ok && [again.migrated, again.stair, again.state]).toEqual([false, null, next]);
  return bag;
}

describe('SAVE 92 -> 93: an old cellar gets the big stair', () => {
  it.each([1, 2, 3] as const)('level %i, as it was bought: only the look and the mushroom bed change', (level) => {
    const old = bought(level);
    const next = load(old);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(93);
    expect(check(old, next)).toBe(0);
    for (const i of next.items) expect(i).toEqual(old.items.find((o) => o.uid === i.uid));
  });

  it('from SAVE 90 in one load: the bigger tavern, the 300 gems, the stair', () => {
    const old = bought(1);
    const next = load(old, 90);
    expect(cellar(next)).toMatchObject({ planV: 4, w: 512, h: 384 });
    expect(cellar(next).worn).toBeUndefined();
    expect(next.player.wallet.gems).toBe(old.player.wallet.gems + 300);
    expect(next.tavern.casks).toEqual(old.tavern.casks);
    expect(next.items.filter((i) => i.roomId === null)).toEqual(old.items.filter((i) => i.roomId === null));
  });

  it('a piece where the stair, a pillar, the way out or the bed comes goes to a free spot close by, what stands on it too', () => {
    let s = bought(1);
    s = add(s, 'crate', 16, 9 * U); // the landing
    const table = FLOOR.find((t) => t.blocks && !t.placeFree && t.surface && t.w === 2 * U && t.d === U)!;
    s = add(s, table.id, 5 * U, 4 * U); // on the left pillar
    const vase = FURNITURE_TYPES.find((t) => t.placeFree && t.freeOnSurface && !t.wall)!;
    s = add(s, vase.id, 5 * U - 4, 4 * U - 10, { onItemUid: s.nextUid - 1 });
    s = add(s, 'keg_rack', 2 * U, 6 * U); // under the stair
    s = add(s, 'crate', 5 * U + 16, 12 * U); // on the bed
    s = add(s, vase.id, 40, 100); // small, on the floor under the stair
    const next = load(s);
    expect(check(s, next)).toBe(0);
    for (const i of next.items) {
      const o = s.items.find((x) => x.uid === i.uid)!;
      expect(Math.hypot(i.x - o.x, i.y - o.y)).toBeLessThan(4 * U);
    }
  });

  it('things that hang where the stair stands hang beside it now, on the same wall', () => {
    let s = bought(1);
    s = add(s, 'wall_torch', 24, -8);
    s = add(s, 'wall_torch', 0, 48, { wallSide: 'left', z: 8 });
    s = add(s, 'wall_torch', 0, 300, { wallSide: 'left', z: 8 });
    const next = load(s);
    expect(check(s, next)).toBe(0);
    const [back, left, stays] = next.items.slice(-3);
    expect(back!.x).toBeGreaterThan(80);
    expect(left).toMatchObject({ wallSide: 'left', x: 0, z: 8 });
    expect(left!.y).toBeGreaterThan(150);
    expect(stays).toEqual(s.items[s.items.length - 1]);
    const torch = getFurnitureType('wall_torch');
    expect(canPlace(cellar(next), [], torch, 24, -8, 'down')).toBe(false);
    expect(rehangWalls(next.items, cellar(next))).toEqual(next.items);
    // An upgrade leaves the torch beside the foot of the stair on its wall (it went to the bag: the foot counted as a hole in the left wall).
    const up = upgradeRoom({ ...next, player: { ...next.player, level: 30 } }, cellar(next).id, 7)!;
    expect(up.items.find((i) => i.uid === left!.uid)).toEqual(left);
  });

  it('a small thing on every pixel of the floor (64 full floors, 8 px apart): its whole foot is clear after the load, and only what must move moves', () => {
    const lamp = FURNITURE_TYPES.find((t) => t.placeFree && !t.wall)!;
    const base = bought(1);
    const was = cellar(base);
    const h = footprintSize(lamp, 'down').d / 2;
    let tried = 0;
    let codex = false;
    for (let oy = 0; oy < 8; oy++) for (let ox = 0; ox < 8; ox++) {
      let s = base;
      const fresh: FurnitureItem[] = [];
      for (let y = oy; y < was.h; y += 8) for (let x = ox; x < was.w; x += 8) {
        if (canStandFree(was, base.items, lamp, { x, y })) fresh.push({ uid: s.nextUid + fresh.length, typeId: lamp.id, ownerId: 1, roomId: was.id, x, y: y + h, facing: 'down', onItemUid: null } as FurnitureItem);
      }
      s = { ...s, items: [...s.items, ...fresh], nextUid: s.nextUid + fresh.length };
      const next = load(s);
      const room = cellar(next);
      const rest = next.items.filter((i) => i.typeId !== lamp.id);
      const shut = [...vaultBlockers(room), ...innDoorSpotRects(room)];
      const good = (c: { x: number; y: number }): boolean => canStandFree(room, rest, lamp, c) && !shut.some((r) => rectsOverlap(softFoot(c), r));
      const bed = new Set(Object.keys(room.plants));
      const after = new Map(next.items.map((i) => [i.uid, i]));
      const cells = new Map<string, { x: number; y: number }[]>();
      for (const o of fresh) {
        const i = after.get(o.uid)!;
        const from = { x: o.x, y: o.y - h };
        tried++;
        if (from.x === 100 && from.y === 240) codex = true;
        // (With its middle exactly on the edge of a cask it may move off it; the floor right before the stair is cleared too.)
        if (good(from) && from.x % U && from.y % U && !innDoorSpotRects(room).some((d) => rectsOverlap({ ...d, y: d.y + d.h, h: U }, { ...from, w: 1, h: 1 })) && !bed.has(`${Math.floor(from.x / U)},${Math.floor(from.y / U)}`)) { if (i.x !== o.x || i.y !== o.y || i.roomId !== o.roomId) throw new Error(`moved for nothing: ${from.x},${from.y}`); }
        if (i.roomId === null) continue;
        const c = { x: i.x, y: i.y - h };
        if (!good(c)) throw new Error(`${from.x},${from.y} -> ${c.x},${c.y} may not stand there`);
        const [cx, cy] = [Math.floor(c.x / 8), Math.floor(c.y / 8)];
        for (let v = cy - 1; v <= cy + 1; v++) for (let u = cx - 1; u <= cx + 1; u++) for (const p of cells.get(`${u},${v}`) ?? []) if (Math.hypot(p.x - c.x, p.y - c.y) < 8) throw new Error(`too close: ${c.x},${c.y}`);
        cells.set(`${cx},${cy}`, [...(cells.get(`${cx},${cy}`) ?? []), c]);
      }
    }
    expect(codex).toBe(true); // the lamp of review 1146
    expect(tried).toBeGreaterThan(150_000);
  }, 120_000);

  it('every size of furniture and rug, on every cell the rules allow: the whole piece is clear after the load', () => {
    const base = bought(1);
    const was = cellar(base);
    const sizes = new Map<string, [typeof FLOOR[number], FurnitureItem['facing']]>();
    for (const t of FLOOR) if (!t.placeFree) for (const f of t.facings) { const z = footprintSize(t, f); sizes.set(`${t.blocks} ${z.w}x${z.d}`, [t, f]); }
    expect(sizes.size).toBeGreaterThan(5);
    let tried = 0;
    for (const [t, facing] of sizes.values()) {
      const z = footprintSize(t, facing);
      for (let y = z.d; y <= was.h; y += U) for (let x = z.w / 2; x <= was.w; x += U) {
        if (!canPlace(was, base.items, t, x, y, facing)) continue;
        const s = add(base, t.id, x, y, { facing });
        const next = load(s);
        const i = next.items.at(-1)!;
        const f = footprintRect(i);
        tried++;
        const room = cellar(next);
        const others = next.items.filter((o) => o.uid !== i.uid && o.roomId === room.id).map((o) => footprintRect(o));
        const wrong = i.roomId !== was.id || !rectInsideFloor(room, f) || [...vaultBlockers(room), ...innDoorSpotRects(room), ...(t.blocks ? others : [])].some((r) => rectsOverlap(f, r));
        if (wrong) throw new Error(`${t.id} ${facing} ${x},${y} -> ${i.roomId} ${i.x},${i.y}`);
      }
    }
    expect(tried).toBeGreaterThan(500);
  }, 120_000);

  it('a drop under the stair lies before it', () => {
    const s = bought(1);
    const drops = [{ id: 1, item: 'root_ale', qty: 2, x: 40, y: 40 }, { id: 2, item: 'root_ale', qty: 1, x: 300, y: 200 }] as never;
    const next = load({ ...s, rooms: s.rooms.map((r) => (r.id === s.player.cellarRoomId ? { ...r, drops } : r)) });
    const [a, b] = cellar(next).drops!;
    expect(b).toMatchObject({ x: 300, y: 200, qty: 1 });
    expect(a).toMatchObject({ qty: 2 });
    expect(vaultBlockers(cellar(next)).some((v) => rectsOverlap(v, { x: a!.x, y: a!.y, w: 1, h: 1 }))).toBe(false);
  });

  it.each([1, 2, 3] as const)('level %i crammed full: a crate on every free cell', (level) => {
    let s = bought(level);
    const room = cellar(s);
    for (let r = 0; r < 12; r++) for (let c = 0; c < 16; c++) {
      const cell = { x: c * U, y: r * U, w: U, h: U };
      if (room.plants[`${c},${r}`] || innDoorSpotRects(room).some((d) => rectsOverlap(cell, d)) || (r > 9 && c > 6 && c < 9) || s.items.some((i) => i.roomId === room.id && rectsOverlap(cell, footprintRect(i)))) continue;
      s = add(s, 'crate', cell.x + 16, cell.y + U);
    }
    const next = load(s);
    const bag = check(s, next);
    expect(bag).toBeGreaterThan(0);
    expect(bag).toBeLessThan(45); // the stair, the pillars, the way out and what stands before the casks
    const casks = next.items.filter((i) => i.typeId === 'cellar_cask');
    expect(casks.every((i) => i.roomId === room.id)).toBe(true);
  });

  it('200 cellars furnished at random by the real placing rules, corridors and all', () => {
    let seed = 5;
    const rnd = (n: number): number => { // mulberry32
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
    };
    let bagged = 0;
    let placed = 0;
    let roomy = 0;
    for (let k = 0; k < 200; k++) {
      let s = bought((1 + rnd(3)) as Level);
      const tries = 10 + rnd(k % 4 === 0 ? 400 : 80);
      for (let n = 0; n < tries; n++) {
        const room = cellar(s);
        if (rnd(6) === 0) {
          const t = WALL[rnd(WALL.length)]!;
          const [x, y] = [rnd(64) * 8, -rnd(5) * 8];
          if (canPlace(room, s.items, t, x, y, 'down')) s = add(s, t.id, x, y);
          continue;
        }
        const t = n % 3 ? getFurnitureType('crate') : FLOOR[rnd(FLOOR.length)]!;
        const facing = t.facings[rnd(t.facings.length)]!;
        const [w, d] = facing === 'left' || facing === 'right' ? [t.d, t.w] : [t.w, t.d];
        const [x, y] = [rnd(16) * U + w / 2, rnd(12) * U + d];
        if (canPlace(room, s.items, t, x, y, facing)) s = add(s, t.id, x, y, { facing });
      }
      placed += s.items.filter((i) => i.roomId === s.player.cellarRoomId).length;
      const n = s.items.filter((i) => i.roomId === s.player.cellarRoomId).length;
      const bag = check(s, load(s));
      bagged += bag;
      if (n < 80) roomy += bag;
    }
    // Only cellars crammed with a hundred pieces and more send some to the bag (measured: 2 in 100 pieces).
    expect(bagged).toBeLessThan(placed * 0.04);
    expect(roomy).toBe(0);
  }, 120_000);

  it('a cellar with its own drawn floor keeps its look; a new cellar stays as it is; an unknown piece does not stop the load', () => {
    const s = bought(1);
    const own = { ...s, rooms: s.rooms.map((r) => (r.id === s.player.cellarRoomId ? { ...r, plan: { v: 1, ox: 0, built: 0, spare: 0, kitchenCols: 0, rows: Array.from({ length: 12 }, () => [[0, 16]] as [number, number][]) } } : r)) } as GameState;
    const r = readSave(JSON.stringify({ ...JSON.parse(toSaveText(own, 5)), version: 92 }));
    expect(r.ok && [cellar(r.state).planV, r.stair]).toEqual([undefined, null]);
    const fresh = createNewPlayer(undefined, 0);
    const f = readSave(JSON.stringify({ ...JSON.parse(toSaveText(fresh, 5)), version: 92 }));
    expect(f.ok && [f.state.items, f.state.rooms, f.stair]).toEqual([JSON.parse(JSON.stringify(fresh.items)), JSON.parse(JSON.stringify(fresh.rooms)), null]);
    const odd = add(s, 'no_such_piece', 40, 40);
    const o = readSave(JSON.stringify({ ...JSON.parse(toSaveText(odd, 5)), version: 92 }));
    expect(o.ok && cellar(o.state).planV).toBe(4);
  });

  it('every cell of the new bed takes a spore (none lies in the door zone)', () => {
    for (const level of [1, 2, 3] as const) {
      const s = load(bought(level));
      const room = { ...cellar(s), plants: {} };
      const bed = cellarLoamCells(room);
      expect(bed).toHaveLength([4, 6, 8][level - 1]!);
      for (const { c, r } of bed) expect(plantProblem(room, s.items, c, r, { standing: [], from: null }, undefined, 'glowcap_spore'), `${c},${r}`).toBeNull();
    }
  });

  it('a silly save is still quick: 3,000 pieces under the stair', () => {
    let s = bought(1);
    const id = cellar(s).id;
    const pile = ['crate', 'keg_rack'].flatMap((typeId, k) => Array.from({ length: 1500 }, (_, i) => ({ uid: 20_000 + k * 1500 + i, typeId, ownerId: 1, roomId: id, x: 48, y: 96, facing: 'down', onItemUid: null }) as FurnitureItem));
    s = { ...s, items: [...s.items, ...pile], nextUid: 30_000 };
    const t = Date.now();
    const next = load(s);
    expect(Date.now() - t).toBeLessThan(5000);
    expect(next.items).toHaveLength(s.items.length);
  });
});
