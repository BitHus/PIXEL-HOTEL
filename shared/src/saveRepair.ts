// SAFE LOAD (1 Dec 2026): cheap repair of a loaded save, so ONE broken piece never costs the whole game. Pure.
// It only drops what no rule can read: empty (null / non-object) list entries, furniture and blocks whose type the game does not know,
// and plants without a known seed. It COUNTS what it dropped (LoadResult.dropped), so the loader keeps the original text before it
// saves over it (an unknown id may come from a newer build). Every retired id that a migration converts is still in the catalog.

import { isBlockId } from './blockTypes.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { isSeedId } from './materials.ts';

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

/** True when the rooms the game cannot run without are in the save (hotel, tavern). */
export function hasHomeRooms(state: unknown): boolean {
  if (!isObj(state) || !isObj(state.player) || !Array.isArray(state.rooms) || !isObj(state.tavern)) return false;
  const ids = new Set(state.rooms.map((r) => (isObj(r) ? r.id : undefined)));
  return [state.player.hotelRoomId, state.player.shopRoomId, state.tavern.roomId].every((id) => ids.has(id));
}
