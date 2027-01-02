// SAFE LOAD (1 Dec 2026): cheap repair of a loaded save, so ONE broken piece never costs the whole game. Pure.
// It only drops what no rule can read: empty (null / non-object) list entries, furniture and blocks whose type the game does not know,
// and plants without a known seed. It COUNTS what it dropped (LoadResult.dropped), so the loader keeps the original text before it
// saves over it (an unknown id may come from a newer build). Every retired id that a migration converts is still in the catalog.

import { isBlockId } from './blockTypes.ts';
import { cleanEquipped } from './equipped.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { isSeedId } from './materials.ts';
import { isCryptFloorChest } from './plainChests.ts';
import { isTreeKindId } from './treeData.ts';
import { REALM_CHUNK, REALM_GEN, REALM_H } from './config/realm.ts';
import { OLD_RECIPES } from './recipeKnown.ts';
import { REALM_GEN_WORLD, WORLD_LOCK_ID, WORLD_NAME_MAX } from './config/worlds.ts';
import { chunksOf, decodeChunk, decodeRealm } from './realm/codec.ts';
import { basePaletteOf, inside, kindOf, type RealmCell } from './realm/grid.ts';
import { compactRealmPalette } from './realm/paletteCompact.ts';
import { writeRealmCell } from './realm/place.ts';
import { newRealm, realmSeedFrom, type RealmState } from './realm/state.ts';
import { emptyWorlds } from './realm/worldState.ts';

/** The generators a home land may have: an own world's (REALM_GEN_WORLD) never stands in its place. */
const HOME_GENS: readonly number[] = [1, 2];

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const TAVERN_LISTS = ['guests', 'mess', 'brews', 'cooks', 'works', 'casks', 'taps', 'stash', 'tray', 'commissions', 'gifts'] as const;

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
    // Before the migrations only the empty drops go: a growing room moves its drops (SAVE 92).
    next.rooms = rooms.map((r) => (layers ? repairLayers(r, (n) => (dropped += n)) : Array.isArray(r.drops) && !r.drops.every(isObj) ? { ...r, drops: keep(r.drops, isObj) } : r));
  }
  // CLAW 10 DEC: placed pieces nothing can draw come back to the bag, and uids stay unique (current shape only, nothing is dropped).
  if (layers && Array.isArray(next.items) && Array.isArray(next.rooms)) {
    const fixed = repairPlacement(next.items, next.rooms, next.nextUid);
    next.items = fixed.items;
    if (fixed.nextUid !== next.nextUid) next.nextUid = fixed.nextUid;
  }
  // SAVE 72: a missing or damaged Player.equipped is made readable (settings only: nothing is owned there, so nothing is counted as dropped).
  if (layers && isObj(next.player)) next.player = { ...next.player, equipped: cleanEquipped(next.player.equipped) };
  // Retired trial tool. Keep ownership and the ledger intact, clearing only its shortcut.
  if (layers && Array.isArray(next.hotbar) && next.hotbar.includes('tool:can')) {
    next.hotbar = next.hotbar.map((id) => id === 'tool:can' ? null : id);
  }
  // SAVE 74: a damaged recipe list gives every old recipe back (better one too many than one lost); an id this build does not know stays.
  if (layers && isObj(next.player)) next.player = { ...next.player, recipes: Array.isArray(next.player.recipes) ? next.player.recipes.filter((r) => typeof r === 'string') : [...OLD_RECIPES] };
  if (layers && isObj(next.tavern) && !Array.isArray(next.tavern.renownSteps)) next.tavern = { ...next.tavern, renownSteps: [] };
  // SAVE 95: the closed pouches and chests. One of a source this build does not know stays (it only cannot be opened here); a damaged luck number
  // becomes its id, so it still opens. Only an entry that names nothing goes. Ids stay unique and under nextUid.
  if (layers && isObj(next.player)) {
    const run = isObj(next.run) ? next.run : undefined;
    const fixed = repairFinds(next.player.closedFinds, next.nextUid, run?.place === 'crypt' ? run.heldFinds : undefined, next.items);
    dropped += fixed.dropped;
    if (fixed.finds !== next.player.closedFinds) next.player = { ...next.player, closedFinds: fixed.finds };
    if (run && run.heldFinds !== undefined) next.run = { ...run, heldFinds: fixed.held };
    if (fixed.nextUid !== next.nextUid) next.nextUid = fixed.nextUid;
  }
  // SAVE 75: a missing or damaged list of station batches is an empty one.
  if (layers && isObj(next.tavern) && !Array.isArray(next.tavern.works)) next.tavern = { ...next.tavern, works: [] };
  // REALM S2: only in the current shape (the realm exists from SAVE 52 on).
  if (layers) {
    const realm = repairRealm(next.realm, next.player);
    if (realm.dropped > 0 || realm.realm !== next.realm) next.realm = realm.realm;
    dropped += realm.dropped;
    const worlds = repairWorlds(next.worlds);
    if (worlds.dropped > 0 || worlds.worlds !== next.worlds) next.worlds = worlds.worlds;
    dropped += worlds.dropped;
  }
  return { state: next, dropped };
}

/**
 * CLAW 10 DEC (owner: "claw prizes disappear when I place them"): a piece is drawn only in the room its roomId names and, on a top, only
 * while the piece under it stands in that same room. A piece in a room that does not exist, or on a piece that is gone or elsewhere, can
 * never be seen: it goes back to the BAG (same uid, nothing lost). A uid used twice makes a move or place change BOTH entries (the
 * placing rules map by uid), so every later copy gets a fresh uid; nextUid always stays above every uid. Pure; unchanged lists are kept.
 */
export function repairPlacement(items: unknown[], rooms: unknown[], nextUid: unknown): { items: unknown[]; nextUid: unknown } {
  const roomIds = new Set(rooms.filter(isObj).map((r) => r.id));
  const byUid = new Map<unknown, Obj>();
  for (const i of items) if (isObj(i) && !byUid.has(i.uid)) byUid.set(i.uid, i);
  let top = usableUid(nextUid) ? Math.max(1, nextUid) : 1;
  for (const i of items) if (isObj(i) && usableUid(i.uid)) top = Math.max(top, i.uid + 1);
  const seen = new Set<unknown>();
  let changed = false;
  const toBag = (i: Obj): Obj => {
    const { rot: _rot, wallSide: _side, z: _z, ...rest } = i;
    return { ...rest, roomId: null, x: 0, y: 0, onItemUid: null };
  };
  const out = items.map((i) => {
    if (!isObj(i)) return i;
    let item = i;
    if (seen.has(item.uid)) item = { ...item, uid: top++ };
    seen.add(item.uid);
    const placed = typeof item.roomId === 'number';
    const under = item.onItemUid === null || item.onItemUid === undefined ? null : byUid.get(item.onItemUid);
    const lost = placed && (!roomIds.has(item.roomId) || (item.onItemUid !== null && item.onItemUid !== undefined && (!under || under === i || under.roomId !== item.roomId)));
    if (lost) item = toBag(item);
    if (item !== i) changed = true;
    return item;
  });
  return { items: changed ? out : items, nextUid: top };
}

// Leave ample room for the ledger's nextUid++ even after a damaged save near MAX_SAFE_INTEGER.
function usableUid(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v < 2 ** 48;
}

function repairFinds(list: unknown, nextUid: unknown, heldFinds: unknown, items: unknown) {
  const held: number[] = [];
  if (list === undefined) return { finds: undefined, nextUid, held, dropped: 0 };
  if (!Array.isArray(list)) return { finds: [], nextUid, held, dropped: 1 };
  const good = list.filter((f): f is Obj => isObj(f) && typeof f.source === 'string' && typeof f.tier === 'string');
  const oldHeld = new Set<unknown>(Array.isArray(heldFinds) ? heldFinds : []);
  // Reserve existing ids first. Only the missing and duplicate ids need new numbers.
  const reserved = new Set<number>();
  let top = usableUid(nextUid) ? nextUid : 1;
  for (const f of good) {
    if (!usableUid(f.id)) continue;
    reserved.add(f.id);
    top = Math.max(top, f.id + 1);
  }
  // If allocation would reach the boundary, rebuild the counter without the extreme ids.
  if (!usableUid(nextUid) || !usableUid(top + (good.length - reserved.size))) {
    top = 1;
    if (Array.isArray(items)) {
      for (const i of items) if (isObj(i) && usableUid(i.uid) && i.uid < 2 ** 47) top = Math.max(top, i.uid + 1);
    }
    for (const id of reserved) {
      if (id >= 2 ** 47) reserved.delete(id);
      else top = Math.max(top, id + 1);
    }
  }
  const finds = good.map((f) => {
    const id = typeof f.id === 'number' && reserved.delete(f.id) ? f.id : top++;
    // Match before renumbering. A dangling reference must never capture a newly assigned id.
    // Only floor chests can belong to a live crypt run. An older pouch may share a damaged id.
    if (oldHeld.has(f.id) && isCryptFloorChest(f.source)) held.push(id);
    const roll = typeof f.roll === 'number' && Number.isSafeInteger(f.roll) && f.roll >= 0 ? f.roll : id;
    return id === f.id && roll === f.roll ? f : { ...f, id, roll };
  });
  const same = finds.length === list.length && finds.every((f, i) => f === list[i]);
  return { finds: same ? list : finds, nextUid: top, held, dropped: list.length - good.length };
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
  // The worn spots (restore.ts): a list of words, or nothing.
  if (room.worn !== undefined) {
    if (Array.isArray(room.worn)) out.worn = room.worn.filter((w) => typeof w === 'string');
    else delete out.worn;
  }
  return out;
}

/** The saved chunks of a land that can be read (`kinds` = the palette's length); the others go back to the bare terrain, counted in `bad`. */
function readableChunks(chunks: Obj, gen: number, kinds: number): { chunks: Obj; bad: number } {
  const blank = new Uint8Array(REALM_CHUNK * REALM_H * REALM_CHUNK); // the base does not matter for the check, so no terrain is generated here
  const { nx, nz } = chunksOf(gen);
  const all = Object.entries(chunks);
  const good = all.filter(([key, diff]) => {
    const [cx, cz] = key.split(',').map(Number) as [number, number];
    if (typeof diff !== 'string' || !(cx >= 0 && cz >= 0 && cx < nx && cz < nz) || key !== `${cx},${cz}`) return false;
    try {
      decodeChunk(diff, blank, kinds);
      return true;
    } catch {
      return false;
    }
  });
  return { chunks: Object.fromEntries(good), bad: all.length - good.length };
}

/**
 * OWN WORLDS (SAVE 73): every world is checked on its own, so damage never reaches the home land or another world. A chunk that cannot be
 * read goes back to the bare terrain and the rest of the world stays; the same for the world's other parts (repairRealm). A kept world
 * always keeps its place, name and lock (laid again when its chunk was reset). Only an entry without an id or a land with a seed goes.
 */
function repairWorlds(worlds: unknown): { worlds: unknown; dropped: number } {
  if (!isObj(worlds)) return { worlds: emptyWorlds(), dropped: 1 };
  let dropped = 0;
  const used = new Set<number>();
  const fix = (w: unknown, kept: boolean): Obj | null => {
    if (w === null && !kept) return null;
    if (!isObj(w) || !Number.isInteger(w.id) || (w.id as number) < 1 || used.has(w.id as number) || !isObj(w.realm) || !Number.isInteger(w.realm.seed)) {
      dropped++;
      return null;
    }
    used.add(w.id as number);
    const r = repairRealm(w.realm, null, [REALM_GEN_WORLD]);
    let land = r.realm as RealmState;
    const bad = r.dropped;
    dropped += bad;
    const out: Obj = { ...w };
    if (typeof w.foundAt !== 'number') out.foundAt = 0;
    if (w.name !== undefined && (typeof w.name !== 'string' || w.name.length > WORLD_NAME_MAX)) delete out.name;
    if (kept && typeof w.keptAt !== 'number') out.keptAt = out.foundAt;
    if (!kept) {
      delete out.keptAt;
      delete out.lock;
    }
    const lock = out.lock;
    if (bad > 0 && isObj(lock)) {
      const g = decodeRealm(land);
      const cell = lock as unknown as RealmCell;
      if (inside(g, cell.x, cell.y, cell.z) && kindOf(g, cell.x, cell.y, cell.z) !== WORLD_LOCK_ID) land = writeRealmCell(land, g, cell, WORLD_LOCK_ID);
    }
    out.realm = land;
    const same = (land as unknown) === w.realm && Object.keys(out).length === Object.keys(w).length && Object.keys(out).every((k) => out[k] === w[k]);
    return same ? w : out;
  };
  const list = Array.isArray(worlds.kept) ? worlds.kept : [];
  if (!Array.isArray(worlds.kept)) dropped++;
  const kept = list.map((w) => fix(w, true)).filter((w) => w !== null);
  const wild = fix(worlds.wild ?? null, false);
  const count = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
  const nextId = Math.max(count(worlds.nextId) ? worlds.nextId : 1, 1, ...[...used].map((id) => id + 1));
  const sought = count(worlds.sought) ? worlds.sought : used.size;
  if (Array.isArray(worlds.kept) && kept.length === list.length && kept.every((w, i) => w === list[i]) && wild === worlds.wild && nextId === worlds.nextId && sought === worlds.sought) return { worlds, dropped };
  return { worlds: { ...worlds, wild, kept, nextId, sought }, dropped };
}

/**
 * REALM S2: a realm that cannot be read (no size, a palette that does not start with the base kinds: no block can be told then) is
 * reset to a fresh one with the same seed (counted as 1 dropped). 27 DEC: a chunk the codec refuses goes back to the bare terrain ALONE,
 * damaged cracks or a damaged spawn are emptied; unknown plants and non-object drops are dropped one by one. A missing
 * realm (a damaged file) gets a fresh one from the player's id and name, also counted.
 */
function repairRealm(realm: unknown, player: unknown, gens: readonly number[] = HOME_GENS): { realm: unknown; dropped: number } {
  const p = isObj(player) ? player : {};
  const fresh = (seed: number): unknown => newRealm(seed, undefined, gens === HOME_GENS ? REALM_GEN : gens[0]);
  if (!isObj(realm)) return { realm: fresh(realmSeedFrom(typeof p.id === 'number' ? p.id : 0, typeof p.name === 'string' ? p.name : '')), dropped: 1 };
  const seed = typeof realm.seed === 'number' && Number.isInteger(realm.seed) ? realm.seed >>> 0 : realmSeedFrom(typeof p.id === 'number' ? p.id : 0, typeof p.name === 'string' ? p.name : '');
  let dropped = 0;
  const out: Obj = { ...realm };
  try {
    const palette = realm.palette;
    const ok =
      gens.includes(realm.gen as number) &&
      typeof realm.size === 'number' &&
      Array.isArray(palette) &&
      palette.length <= 256 &&
      palette.every((k) => typeof k === 'string') &&
      basePaletteOf(realm.gen as number).every((k, i) => palette[i] === k);
    if (!ok || realm.seed !== seed) return { realm: fresh(seed), dropped: 1 };
    const read = readableChunks(isObj(realm.chunks) ? realm.chunks : {}, realm.gen as number, palette.length);
    out.chunks = read.chunks;
    dropped += read.bad + (isObj(realm.chunks) ? 0 : 1);
  } catch {
    return { realm: fresh(seed), dropped: 1 };
  }
  if (!isObj(realm.cracks)) {
    out.cracks = {};
    dropped++;
  }
  if (realm.spawn !== null && !isObj(realm.spawn)) {
    out.spawn = null;
    dropped++;
  }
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
  // BIG-LAND-4: optional realm.wild (spot id -> time taken) keeps only numeric times; realm.ringDay must be a whole day number.
  if (realm.wild !== undefined) {
    const good = isObj(realm.wild) && Object.values(realm.wild).every((t) => typeof t === 'number' && Number.isFinite(t));
    if (!good) {
      delete out.wild;
      dropped++;
    }
  }
  if (realm.ringDay !== undefined && !Number.isInteger(realm.ringDay)) {
    delete out.ringDay;
    dropped++;
  }
  // SPLICE TREE S4: kinds no chunk names any more leave the palette (paletteCompact.ts; nothing is dropped, cells stay the same).
  const kept = dropped > 0 ? out : realm;
  const compact = compactRealmPalette(kept as Parameters<typeof compactRealmPalette>[0]);
  return { realm: compact, dropped };
}

/** True when the rooms the game cannot run without are in the save (hotel, tavern). */
export function hasHomeRooms(state: unknown): boolean {
  if (!isObj(state) || !isObj(state.player) || !Array.isArray(state.rooms) || !isObj(state.tavern)) return false;
  const ids = new Set(state.rooms.map((r) => (isObj(r) ? r.id : undefined)));
  return [state.player.hotelRoomId, state.player.shopRoomId, state.tavern.roomId].every((id) => ids.has(id));
}
