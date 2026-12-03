// SAFE LOAD (1 Dec 2026): cheap repair of a loaded save, so ONE broken piece never costs the whole game. Pure.
// It only drops what no rule can read: empty (null / non-object) list entries, furniture and blocks whose type the game does not know,
// and plants without a known seed. It COUNTS what it dropped (LoadResult.dropped), so the loader keeps the original text before it
// saves over it (an unknown id may come from a newer build). Every retired id that a migration converts is still in the catalog.

import { isBlockId } from './blockTypes.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { isSeedId } from './materials.ts';
import { isTreeKindId } from './treeData.ts';
import { REALM_CHUNK, REALM_GEN, REALM_H } from './config/realm.ts';
import { chunksOf, decodeChunk } from './realm/codec.ts';
import { basePaletteOf } from './realm/grid.ts';
import { newRealm, realmSeedFrom } from './realm/state.ts';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const TAVERN_LISTS = ['guests', 'mess', 'brews', 'cooks', 'casks', 'taps', 'stash', 'tray', 'commissions'] as const;

/**
 * `layers` = also check the room layers (blocks, plants): only for a state in the CURRENT shape (after the migrations; old block
 * layers had another shape). The list and furniture checks are safe in every version, so they also run before the migrations.
 */
export function repairState(state: unknown, layers: boolean): { state: unknown; dropped: number } {
  if (!isObj(state)) return { state, dropped: 0 };
  let dropped = 0;
  const keep = (list: unknown[], ok: (x: unknown) => boolean): unknown[] => {
    const out = list.filter(ok);
    dropped += list.length - out.length;
    return out.length === list.length ? list : out;
  };
  const next: Obj = { ...state };

  if (Array.isArray(next.items)) {
    const known = new Set<string>(FURNITURE_TYPES.map((t) => t.id));
    const gone = new Set<unknown>();
    const items = keep(next.items, (i) => {
      if (!isObj(i)) return false;
      if (typeof i.typeId !== 'string' || known.has(i.typeId)) return true; // a missing typeId is a damaged file: the shape check refuses it
      gone.add(i.uid);
      return false;
    });
    // What stood on a dropped piece goes back to the bag.
    next.items = gone.size === 0 ? items : items.map((i) => (isObj(i) && gone.has(i.onItemUid) ? { ...i, roomId: null, x: 0, y: 0, onItemUid: null } : i));
  }
  if (Array.isArray(next.ledger)) next.ledger = keep(next.ledger, isObj);
  if (isObj(next.tavern)) {
    const tavern: Obj = { ...next.tavern };
    for (const key of TAVERN_LISTS) {
      const list = tavern[key];
      if (Array.isArray(list)) tavern[key] = keep(list, isObj);
    }
    next.tavern = tavern;
  }
  if (Array.isArray(next.rooms)) {
    const rooms = keep(next.rooms, isObj) as Obj[];
    next.rooms = layers ? rooms.map((r) => repairLayers(r, (n) => (dropped += n))) : rooms;
  }
  // REALM S2: only in the current shape (the realm exists from SAVE 52 on).
  if (layers) {
    const realm = repairRealm(next.realm, next.player);
    if (realm.dropped > 0 || realm.realm !== next.realm) next.realm = realm.realm;
    dropped += realm.dropped;
  }
  return { state: next, dropped };
}

function repairLayers(room: Obj, count: (n: number) => void): Obj {
  const out: Obj = { ...room };
  if (isObj(room.blocks)) {
    const blocks: Obj = {};
    for (const [key, stack] of Object.entries(room.blocks)) {
      const list = Array.isArray(stack) ? stack : [];
      const good = list.filter((b) => isObj(b) && typeof b.id === 'string' && isBlockId(b.id));
      count(Array.isArray(stack) ? list.length - good.length : 1);
      if (good.length > 0) blocks[key] = good;
    }
    out.blocks = blocks;
  }
  if (isObj(room.plants)) {
    const plants: Obj = {};
    for (const [key, p] of Object.entries(room.plants)) {
      if (isObj(p) && typeof p.seed === 'string' && isSeedId(p.seed)) plants[key] = p;
      else count(1);
    }
    out.plants = plants;
  }
  if (Array.isArray(room.drops)) {
    const drops = room.drops.filter(isObj);
    count(room.drops.length - drops.length);
    out.drops = drops;
  }
  return out;
}

/**
 * REALM S2: a realm that cannot be read (wrong shape, a chunk the codec refuses, a palette that does not start with the base kinds) is
 * reset to a fresh one with the same seed (counted as 1 dropped); unknown plants and non-object drops are dropped one by one. A missing
 * realm (a damaged file) gets a fresh one from the player's id and name, also counted.
 */
function repairRealm(realm: unknown, player: unknown): { realm: unknown; dropped: number } {
  const p = isObj(player) ? player : {};
  const fresh = (seed: number): unknown => newRealm(seed, undefined, REALM_GEN);
  if (!isObj(realm)) return { realm: fresh(realmSeedFrom(typeof p.id === 'number' ? p.id : 0, typeof p.name === 'string' ? p.name : '')), dropped: 1 };
  const seed = typeof realm.seed === 'number' && Number.isInteger(realm.seed) ? realm.seed >>> 0 : realmSeedFrom(typeof p.id === 'number' ? p.id : 0, typeof p.name === 'string' ? p.name : '');
  try {
    const palette = realm.palette;
    const ok =
      (realm.gen === 1 || realm.gen === 2) &&
      typeof realm.size === 'number' &&
      Array.isArray(palette) &&
      palette.length <= 256 &&
      palette.every((k) => typeof k === 'string') &&
      basePaletteOf(realm.gen).every((k, i) => palette[i] === k) &&
      isObj(realm.chunks) &&
      Object.values(realm.chunks).every((c) => typeof c === 'string') &&
      isObj(realm.cracks) &&
      (realm.spawn === null || isObj(realm.spawn));
    if (!ok || realm.seed !== seed) return { realm: fresh(seed), dropped: 1 };
    // Each saved chunk must decode (the codec throws on damage); the base does not matter for that, so no terrain is generated here.
    const blank = new Uint8Array(REALM_CHUNK * REALM_H * REALM_CHUNK);
    const { nx, nz } = chunksOf(realm.gen as number);
    for (const [key, diff] of Object.entries(realm.chunks as Record<string, string>)) {
      const [cx, cz] = key.split(',').map(Number) as [number, number];
      if (!Number.isInteger(cx) || !Number.isInteger(cz) || cx < 0 || cz < 0 || cx >= nx || cz >= nz) throw new Error('bad chunk key');
      decodeChunk(diff, blank, palette.length);
    }
  } catch {
    return { realm: fresh(seed), dropped: 1 };
  }
  let dropped = 0;
  const out: Obj = { ...realm };
  const plants: Obj = {};
  for (const [key, pl] of Object.entries(isObj(realm.plants) ? realm.plants : {})) {
    if (isObj(pl) && typeof pl.seed === 'string' && isSeedId(pl.seed)) plants[key] = pl;
    else dropped++;
  }
  if (!isObj(realm.plants)) dropped++;
  out.plants = plants;
  const list = Array.isArray(realm.drops) ? realm.drops : [];
  const drops = list.filter(isObj);
  dropped += list.length - drops.length + (Array.isArray(realm.drops) ? 0 : 1);
  out.drops = drops;
  // WG1: optional realm.trees: a record that is not a known tree shape is dropped (a wild tree then simply stands untouched again).
  if (realm.trees !== undefined) {
    const trees: Obj = {};
    const num = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
    for (const [key, r] of Object.entries(isObj(realm.trees) ? realm.trees : {})) {
      const good =
        isObj(r) &&
        (r.gone === true ||
          (typeof r.kind === 'string' && isTreeKindId(r.kind) && num(r.hits) && ((num(r.plantedAt) && num(r.readyAt)) || r.felledAt === null || num(r.felledAt))));
      if (good) trees[key] = r;
      else dropped++;
    }
    if (!isObj(realm.trees)) dropped++;
    out.trees = trees;
  }
  // LW3: optional realm.dailyFinds: a record that is not { day, taken: string[], count } is dropped (nothing counts as taken today then).
  if (realm.dailyFinds !== undefined) {
    const f = realm.dailyFinds;
    const good =
      isObj(f) && Number.isInteger(f.day) && Array.isArray(f.taken) && f.taken.every((t) => typeof t === 'string') && Number.isInteger(f.count) && (f.count as number) >= 0;
    if (!good) {
      delete out.dailyFinds;
      dropped++;
    }
  }
  return dropped > 0 ? { realm: out, dropped } : { realm, dropped: 0 };
}

/** True when the rooms the game cannot run without are in the save (hotel, tavern). */
export function hasHomeRooms(state: unknown): boolean {
  if (!isObj(state) || !isObj(state.player) || !Array.isArray(state.rooms) || !isObj(state.tavern)) return false;
  const ids = new Set(state.rooms.map((r) => (isObj(r) ? r.id : undefined)));
  return [state.player.hotelRoomId, state.player.shopRoomId, state.tavern.roomId].every((id) => ids.has(id));
}
