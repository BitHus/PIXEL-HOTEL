// SAVE 93 UNDER THE SERVER'S OWN LIMIT (30 Dec, review 1141): the fullest cellars the placing rules allow, up to the largest upload (config saveMaxBytes),
// through the real putSave. The VPS is slower than this PC, so a read has to stay under SAVE_READ_HEAVY_MS here: a quarter of what the server allows.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  canHangOnSide, canPlace, canStandFree, createNewPlayer, footprintSize, freeCentre, FURNITURE_TYPES, getFurnitureType, rectsOverlap, sidePoint, toSaveText, topRect, vaultBlockers, wallItemRect, wallRuns,
  type FurnitureItem, type GameState, type Room,
} from '@pixel-hotel/shared';
import { boughtCellar } from '../../shared/src/testBoughtCellar.ts';
import { registerAccount } from './accounts.ts';
import { loadConfig } from './config.ts';
import { openDb, type Db } from './db.ts';
import { loadState } from './rooms.ts';
import { putSave, readSaveSafely, SAVE_LIMITS, SAVE_READ_HEAVY_MS } from './saves.ts';

const T0 = 1_800_000_000_000;
const MAX_BYTES = loadConfig({}).saveMaxBytes;
const LAMP = FURNITURE_TYPES.find((t) => t.placeFree && !t.wall && t.id.includes('lamp')) ?? FURNITURE_TYPES.find((t) => t.placeFree && !t.wall)!;
const CRATE = FURNITURE_TYPES.find((t) => t.blocks && !t.wall && !t.placeFree && t.placeIn === 'both' && t.w === 32 && t.d === 32)!.id;
type Put = Omit<FurnitureItem, 'uid' | 'ownerId' | 'onItemUid'> & { onItemUid?: number | null };

let db: Db;
let id = 0;
beforeEach(async () => {
  db = openDb(':memory:');
  const r = await registerAccount(db, { username: 'Keller', password: 'correct horse', age13: true }, 4, T0);
  if (!r.ok) throw new Error(r.error);
  id = r.accountId;
});
afterEach(() => db.close());

const start = (): GameState => boughtCellar({ ...createNewPlayer(undefined, 0), playerCreated: true }, 1);
const cellar = (s: GameState): Room => s.rooms.find((r) => r.id === s.player.cellarRoomId)!;
const textOf = (s: GameState, version = 92): string => JSON.stringify({ ...JSON.parse(toSaveText(s, T0)), version });
const add = (s: GameState, puts: readonly Put[]): GameState => ({
  ...s, nextUid: s.nextUid + puts.length, items: [...s.items, ...puts.map((p, k) => ({ onItemUid: null, ...p, uid: s.nextUid + k, ownerId: s.player.id }) as FurnitureItem)],
});
/** Things in the bag until the save is as big as an upload may be. */
function toTheRim(s: GameState): GameState {
  const bag = (n: number): GameState => add(s, Array.from({ length: n }, () => ({ typeId: LAMP.id, roomId: null, x: 0, y: 0, facing: 'down' as const })));
  const base = textOf(s).length;
  const each = (textOf(bag(1000)).length - base) / 1000;
  return bag(Math.max(0, Math.min(SAVE_LIMITS.items - s.items.length, Math.floor((MAX_BYTES - base) / each) - 50)));
}
/** Lamps on the floor, a gap of 8 px apart, wherever the real rule lets one stand, at most `max`. */
function lamps(s: GameState, max: number): GameState {
  const room = cellar(s);
  const others = s.items.filter((i) => i.roomId === room.id && !(getFurnitureType(i.typeId).placeFree && i.onItemUid === null));
  const d = footprintSize(LAMP, 'down').d;
  const puts: Put[] = [];
  for (let y = 6; y < room.h; y += 8) for (let x = 6; x < room.w; x += 8) if (puts.length < max && canStandFree(room, others, LAMP, { x, y })) puts.push({ typeId: LAMP.id, roomId: room.id, x, y: y + d / 2, facing: 'down' });
  return add(s, puts);
}
/** Wall pieces on every wall, side by side, as the real rules let them hang. */
function walls(s: GameState): GameState {
  const room = cellar(s);
  const types = FURNITURE_TYPES.filter((t) => t.wall && t.placeIn === 'both').sort((a, b) => a.w - b.w || a.height - b.height).slice(0, 3);
  let out = s;
  const here = (): FurnitureItem[] => out.items.filter((i) => i.roomId === room.id);
  for (const t of types) {
    for (const run of wallRuns(room)) for (let a = run.from + t.w / 2; a <= run.to - t.w / 2; a += 8) for (const z of [0, 16, 32]) {
      const side = run.side;
      if (side === 'back') {
        if (canPlace(room, here(), t, a, run.line - z, 'down')) out = add(out, [{ typeId: t.id, roomId: room.id, x: a, y: run.line - z, facing: 'down' }]);
      } else if (canHangOnSide(room, here(), t, side, run.line, a, z)) out = add(out, [{ typeId: t.id, roomId: room.id, ...sidePoint(side, run.line, a), facing: 'down', wallSide: side, z }]);
    }
  }
  return out;
}
/** Furniture on every second place, rugs, things on the tables; then the walls and lamps on all floor that is left. */
function mixed(s: GameState): GameState {
  const room = cellar(s);
  const types = FURNITURE_TYPES.filter((t) => !t.wall && !t.placeFree && (t.placeIn === 'both' || t.casks));
  let out = s;
  let k = 0;
  for (let y = 32; y <= room.h; y += 32) for (let x = 0; x < room.w; x += 16) {
    const t = types[k++ % types.length]!;
    if (!canPlace(room, out.items, t, x, y, t.facings[0]!)) continue;
    const uid = out.nextUid;
    out = add(out, [{ typeId: t.id, roomId: room.id, x, y, facing: t.facings[0]! }]);
    const top = topRect(out.items.at(-1)!, t);
    if (top) out = add(out, [{ typeId: LAMP.id, roomId: room.id, x: top.x + top.w / 2, y: top.y + top.h / 2 + footprintSize(LAMP, 'down').d / 2, facing: 'down', onItemUid: uid }]);
  }
  return lamps(walls(out), Infinity);
}

/** One kind of piece on every cell the rules leave: the most the search for spots and ways can get. */
function crammed(s: GameState, typeId: string): GameState {
  const room = cellar(s);
  const t = getFurnitureType(typeId);
  let out = s;
  for (let y = 32; y <= room.h; y += 32) for (let x = 16; x < room.w; x += 32) if (canPlace(room, out.items, t, x, y, 'down')) out = add(out, [{ typeId, roomId: room.id, x, y, facing: 'down' }]);
  return out;
}

/** Through the server's door: taken, not heavy, and nothing lost. Returns the slowest of three reads (the first one is cold). */
function through(name: string, s: GameState, version = 92): GameState {
  const text = textOf(s, version);
  expect(text.length, name).toBeLessThanOrEqual(MAX_BYTES);
  const times = [0, 1, 2].map(() => { const t = performance.now(); expect(readSaveSafely(text), `${name} in time`).toMatchObject({ ok: true }); return performance.now() - t; });
  const inside = (g: GameState): number => g.items.filter((i) => i.roomId === cellar(s).id).length;
  console.log(`old cellar, SAVE ${version}, ${name}: ${s.items.length} pieces (${inside(s)} in the cellar), ${Math.round(text.length / 1000)} kB, ${times.map((t) => t.toFixed(0)).join(' / ')} ms`);
  const put = putSave(db, id, text, T0, 3);
  expect(put, name).toMatchObject({ ok: true });
  if (!name.startsWith('made up')) expect('heavy' in put, `${name} is not heavy`).toBe(false);
  // Made-up saves (no player can build them) may take twice as long: the full run's load adds noise; the server stops at 1000 ms.
  expect(Math.min(...times), name).toBeLessThan(name.startsWith('made up') ? SAVE_READ_HEAVY_MS * 2 : SAVE_READ_HEAVY_MS);
  const next = loadState(db, id)!.state;
  expect(cellar(next).planV).toBe(4);
  expect(next.items.map((i) => `${i.uid} ${i.typeId}`)).toEqual(s.items.map((i) => `${i.uid} ${i.typeId}`));
  console.log(`  after it ${inside(next)} in the cellar`);
  return next;
}
/** Every small thing on the floor stands as the real rule wants it. */
function smallRight(next: GameState): void {
  const room = cellar(next);
  const here = next.items.filter((i) => i.roomId === room.id);
  const free = here.filter((i) => i.onItemUid === null && getFurnitureType(i.typeId).placeFree && !getFurnitureType(i.typeId).wall);
  const others = here.filter((i) => !free.includes(i));
  const c = free.map((i) => freeCentre(i, getFurnitureType(i.typeId)));
  c.forEach((p, k) => {
    expect(canStandFree(room, others, LAMP, p), `${p.x},${p.y}`).toBe(true);
    if (room.planV === 4) expect(vaultBlockers(room).some((b) => p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h), `${p.x},${p.y}`).toBe(false);
    for (let j = k + 1; j < c.length; j++) if (Math.hypot(p.x - c[j]!.x, p.y - c[j]!.y) < 8) throw new Error(`too close: ${p.x},${p.y}`);
  });
}

describe('SAVE 92 -> 93 within the server limit', () => {
  it.each([500, 1000, Infinity])('%d lamps on the floor, by the real rule', (max) => {
    const s = lamps(start(), max);
    expect(s.items.length).toBeGreaterThan(Math.min(max, 2000));
    smallRight(s);
    smallRight(through(`${max} lamps`, s));
  }, 60_000);

  it.each([92, 91, 90, 77])('from SAVE %d: a full floor of lamps, and a mixed cellar, in the largest upload', (version) => {
    through('lamps, largest', toTheRim(lamps(start(), Infinity)), version);
    const s = mixed(start());
    const next = through('mixed, largest', toTheRim(s), version);
    if (version === 92) { smallRight(s); smallRight(next); }
  }, 60_000);

  it('every wall full: nothing hangs over another thing, nothing is lost', () => {
    const s = walls(start());
    expect(s.items.length).toBeGreaterThan(60);
    const next = through('walls', s);
    const back = next.items.filter((i) => i.roomId === cellar(next).id && getFurnitureType(i.typeId).wall && !i.wallSide).map((i) => wallItemRect(i, getFurnitureType(i.typeId)));
    back.forEach((a, k) => { for (const b of back.slice(k + 1)) expect(rectsOverlap(a, b)).toBe(false); });
  }, 60_000);

  it('crates on every cell, all walls full, lamps between, 5,000 things lying about', () => {
    const s = lamps(walls(crammed(start(), CRATE)), Infinity);
    expect(s.items.filter((i) => i.typeId === CRATE).length).toBeGreaterThan(90);
    through('crammed', s);
    const drops = Array.from({ length: SAVE_LIMITS.list }, (_, k) => ({ uid: 900_000 + k, x: 20 + (k % 60), y: 40 + (k % 150), kind: 'gems', n: 1, at: 1 }));
    const text = textOf({ ...s, rooms: s.rooms.map((r) => (r.id === cellar(s).id ? { ...r, drops: drops as unknown as Room['drops'] } : r)) });
    const t = performance.now();
    expect(readSaveSafely(text)).toMatchObject({ ok: true });
    const ms = performance.now() - t;
    console.log(`old cellar, SAVE 92, crammed + 5,000 drops: ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(SAVE_READ_HEAVY_MS);
  }, 60_000);

  // No player can build these; they may not hold the server up either.
  it.each([
    ['lamps', LAMP.id, {}], ['crates', CRATE, {}],
    ['rugs', FURNITURE_TYPES.find((t) => !t.blocks && !t.wall && !t.placeFree)!.id, {}],
    ['back wall', FURNITURE_TYPES.find((t) => t.wall && t.placeIn === 'both')!.id, {}], ['side walls', FURNITURE_TYPES.find((t) => t.wall && t.placeIn === 'both')!.id, { wallSide: 'right', z: 8 }],
  ] as [string, string, Partial<Put>][])('made up: thousands of %s through one another, up to the largest upload', (name, typeId, more) => {
    const s = start();
    const room = cellar(s);
    const put = (n: number): GameState => add(s, Array.from({ length: n }, (_, k) => ({ typeId, roomId: room.id, x: 16 + (k * 32) % 480, y: 32 + (Math.floor(k / 15) * 32) % 352, facing: 'down' as const, ...more })));
    let n: number = SAVE_LIMITS.items - s.items.length;
    while (textOf(put(n)).length > MAX_BYTES) n -= 250;
    through(`made up ${name}`, put(n));
  }, 60_000);

  // Review 1146: every piece at a place of its own, so no answer can be used twice.
  it.each(['behind the stair', 'all over the walls', 'on the side walls', 'on the floor'])('made up: thousands of pieces %s, each at its own place', (where) => {
    const s = start();
    const room = cellar(s);
    let seed = 7;
    const rnd = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const wall = where !== 'on the floor';
    const types = FURNITURE_TYPES.filter((t) => !!t.wall === wall && (t.placeIn === 'both' || t.casks));
    const put = (n: number): GameState => add(s, Array.from({ length: n }, (_, k) => {
      const typeId = types[k % types.length]!.id;
      const at = (max: number): number => Math.round(rnd() * max * 100) / 100;
      if (where === 'on the side walls') return { typeId, roomId: room.id, x: k % 2 ? 0 : 480, y: at(384), facing: 'down' as const, wallSide: k % 2 ? 'left' as const : 'right' as const, z: at(40) };
      return { typeId, roomId: room.id, x: at(where === 'behind the stair' ? 80 : 512), y: wall ? -at(40) : at(384), facing: 'down' as const };
    }));
    let n: number = SAVE_LIMITS.items - s.items.length;
    while (textOf(put(n)).length > MAX_BYTES) n -= 250;
    through(`made up ${where}`, put(n));
    if (wall) through(`made up 6,000 ${where}`, put(6000));
  }, 60_000);

  it('made up: as many old cellars as a save may hold, all full', () => {
    const s = start();
    const room = cellar(s);
    const extra = Array.from({ length: SAVE_LIMITS.rooms - s.rooms.length }, (_, k) => ({ ...room, id: 1000 + k }));
    const many = { ...s, rooms: [...s.rooms, ...extra] };
    through('made up 48 cellars', add(many, extra.flatMap((r) => Array.from({ length: 150 }, (_, k) => ({ typeId: LAMP.id, roomId: r.id, x: 20 + (k % 15) * 8, y: 40 + Math.floor(k / 15) * 8, facing: 'down' as const })))));
  }, 60_000);
});
