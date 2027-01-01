// ROOM DROPS (owner 30 Nov; docs/RESEARCH-DROPS-RARITY.md ideas 1, 6, 8; NOTES ROOM DROPS): ground items in the hotel, tavern and farm.
// A broken block or a harvested plant pops its items out on the floor (by 'break'), and the player can drop bag materials at their
// feet (by 'player'). The magnet, the pop and the touch are the OB-8 mine/crypt drops (drops.ts stepDrops); this file adds what a
// room needs: saved drops (Room.drops), unique ids (GameState.nextUid), the ledger, the life (DROP_LIFE_MS, then back to the bag,
// never deleted), the per-room cap (ROOM_DROP_CAP: more merge into the nearest pile of the same item) and the dropper's own delay.
//
// COUNTING ONCE: the break or harvest keeps its own ledger entry (reason 'block_break' / 'harvest' / 'splice', with the gems and the
// note, WITHOUT the materials), so the quests (one entry = one break) count exactly as before, at the break. The items enter the bag
// later in ONE 'pickup' entry per drop (magnet, life end or overflow): the Book counts them there, once. A player's own drop leaves the
// bag in a 'drop' entry (the same state change that creates it) and comes back in a 'pickup' entry marked notFound (no Book count).
// Pure: time is passed in, no rng (the landing spot is a hash of the id).

import { BUILD_CELL, BREAK_MAGNET_PX, DROP_LIFE_MS, DROP_OWN_REACH_PX, DROP_OWNER_DELAY_MS, DROP_THROW_PX, ROOM_DROP_CAP, ROOM_DROPS_ENABLED } from './config.ts';
import { allWorlds, foldWorld, lensWorld } from './realm/worldState.ts';
import { scatterArc, stepDrops, type Drop, type DropItem } from './drops.ts';
import { addSizes, sizesGone } from './fishMarket.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { rankOf } from './ranks.ts';
import type { Room, RoomKind } from './room.ts';
import type { FishSizeCount, LedgerReason, MaterialId, Point } from './types.ts';

export type RoomDropBy = 'break' | 'player';

/** A drop lying in a room (saved with the room). x, y are room px; ageMs only drives the pop and the magnet. */
export interface RoomDrop extends Drop {
  item: MaterialId;
  by: RoomDropBy;
  /** The ledger reason of what made it: 'block_break', 'harvest' or 'splice' for a break, 'drop' for a player drop (the pickup note names it). */
  from: LedgerReason;
  /** When it was made (ms). At at + DROP_LIFE_MS it goes back to the bag. */
  at: number;
  /** A player drop: its dropper cannot take it back before this (ms). */
  ownerPickupAt?: number;
  /** Fish out of the bag: how many of this pile are small, large, huge (missing = all medium, also a pile from before this was kept). */
  fishSizes?: FishSizeCount;
}

export type DropProblem = 'off' | 'no_room' | 'not_material' | 'no_drop' | 'bad_qty' | 'not_enough' | 'room_full';

/** The room kinds where breaks pop ground drops and the player can drop things (blocks and plants live only here). */
export const ROOM_DROP_KINDS: readonly RoomKind[] = ['hotel', 'shop', 'farm'];

/** True when breaks in this room pop ground drops (the kill switch and the room kind). */
export const roomDropsHere = (kind: RoomKind, enabled: boolean = ROOM_DROPS_ENABLED): boolean => enabled && ROOM_DROP_KINDS.includes(kind);

export const roomDropsOf = (room: Room): readonly RoomDrop[] => room.drops ?? [];

/** True when an item may be dropped on the ground: a known material without the noDrop flag (untradeable). */
export function canDropItem(id: string): boolean {
  return isMaterialId(id) && getMaterialType(id).noDrop !== true;
}

const withDrops = (state: GameState, roomId: number, drops: RoomDrop[]): GameState => ({
  ...state,
  rooms: state.rooms.map((r) => (r.id === roomId ? { ...r, drops } : r)),
});

/**
 * Puts items on the floor of a room at a point (each item one drop on the OB-8 pop arc; ids from GameState.nextUid). Past ROOM_DROP_CAP
 * an item merges into the nearest pile of the same item and the same maker (by and from); one with no such pile comes back in `overflow`.
 */
export function addRoomDrops(
  state: GameState,
  roomId: number,
  at: Point,
  items: readonly DropItem[],
  meta: { by: RoomDropBy; from: LedgerReason; now: number; ownerPickupAt?: number },
): { state: GameState; overflow: DropItem[]; added: RoomDrop[] } {
  const room = state.rooms.find((r) => r.id === roomId);
  const real = items.filter((l) => l.qty >= 1 && isMaterialId(l.item));
  if (!room || real.length === 0) return { state, overflow: room ? [] : [...real], added: [] };
  const res = placeDrops(roomDropsOf(room), state.nextUid, at, real, meta, (d) => d);
  return { state: { ...withDrops(state, roomId, res.drops), nextUid: res.nextUid }, overflow: res.overflow, added: res.added };
}

/**
 * The list part of addRoomDrops (shared with the realm, realm/drops.ts): new drops on the pop arc while the list is under ROOM_DROP_CAP,
 * past it a merge into the nearest pile with the same item and maker (`same` may narrow it, e.g. the realm's level), the rest in overflow.
 * `make` turns a new room drop into the list's own kind (the realm adds its level). `items` must be real (qty >= 1, materials).
 */
export function placeDrops<T extends RoomDrop>(
  list: readonly T[],
  firstUid: number,
  at: Point,
  real: readonly DropItem[],
  meta: { by: RoomDropBy; from: LedgerReason; now: number; ownerPickupAt?: number },
  make: (d: RoomDrop) => T,
  same: (d: T) => boolean = () => true,
): { drops: T[]; nextUid: number; overflow: DropItem[]; added: T[] } {
  const drops = [...list];
  let nextUid = firstUid;
  const overflow: DropItem[] = [];
  const added: T[] = [];
  real.forEach((l, i) => {
    if (drops.length < ROOM_DROP_CAP) {
      const id = nextUid++;
      const v = scatterArc(id, i, real.length);
      const d = make({
        id,
        item: l.item as MaterialId,
        qty: l.qty,
        rank: l.rank ?? rankOf(l.item),
        x: at.x,
        y: at.y,
        vx: v.vx,
        vy: v.vy,
        ageMs: 0,
        state: 'pop',
        by: meta.by,
        from: meta.from,
        at: meta.now,
        ...(meta.ownerPickupAt !== undefined ? { ownerPickupAt: meta.ownerPickupAt } : {}),
        ...(l.fishSizes ? { fishSizes: l.fishSizes } : {}),
      });
      drops.push(d);
      added.push(d);
      return;
    }
    let best = -1;
    let bestDist = Infinity;
    drops.forEach((d, j) => {
      if (d.item !== l.item || d.by !== meta.by || d.from !== meta.from || !same(d)) return;
      const dist = Math.hypot(d.x - at.x, d.y - at.y);
      if (dist < bestDist) {
        best = j;
        bestDist = dist;
      }
    });
    if (best < 0) {
      overflow.push(l);
      return;
    }
    const pile = drops[best]!;
    const fishSizes = addSizes(pile.fishSizes, l.fishSizes);
    // The pile lives as long as its newest part; a dropper's delay holds for the newest part too.
    drops[best] = {
      ...pile,
      qty: pile.qty + l.qty,
      at: Math.max(pile.at, meta.now),
      full: false,
      ...(meta.ownerPickupAt !== undefined ? { ownerPickupAt: Math.max(pile.ownerPickupAt ?? 0, meta.ownerPickupAt) } : {}),
      ...(fishSizes ? { fishSizes } : {}),
    };
  });
  return { drops, nextUid, overflow, added };
}

/** True when a drop of this item lies on any floor (a room or the realm), not picked up yet. */
export function dropLying(state: GameState, item: string): boolean {
  return state.rooms.some((x) => (x.drops ?? []).some((d) => d.item === item)) || (state.realm?.drops ?? []).some((d) => d.item === item);
}

/** The items of one drop into the bag: ONE 'pickup' ledger entry (a player's own drop is not a new find). Null if the ledger refuses. */
export function takeRoomDrop(state: GameState, d: Pick<RoomDrop, 'item' | 'qty' | 'by' | 'from' | 'fishSizes'>, now: number, how = 'pickup'): GameState | null {
  return applyChange(
    state,
    {
      reason: 'pickup',
      materials: { [d.item]: d.qty },
      ...(d.by === 'player' ? { notFound: { [d.item]: d.qty } } : {}),
      ...(d.fishSizes ? { fishSizes: { [d.item]: d.fishSizes } } : {}),
      note: `${how} ${d.from}`,
    },
    now,
  );
}

/**
 * A break or harvest in a room: its materials pop out on the floor at the cell's middle (by 'break', from = the break's reason).
 * What the cap leaves over goes straight to the bag ('pickup', note 'overflow'), so nothing is lost.
 */
export function popBreakDrops(state: GameState, roomId: number, c: number, r: number, materials: Partial<Record<MaterialId, number>>, from: LedgerReason, now: number): GameState {
  const items: DropItem[] = (Object.entries(materials) as [MaterialId, number][]).filter(([, n]) => n > 0).map(([item, qty]) => ({ item, qty }));
  if (items.length === 0) return state;
  const at = { x: (c + 0.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL };
  const res = addRoomDrops(state, roomId, at, items, { by: 'break', from, now });
  let s = res.state;
  for (const l of res.overflow) s = takeRoomDrop(s, { item: l.item as MaterialId, qty: l.qty, by: 'break', from }, now, 'overflow') ?? s;
  return s;
}

/** The turns (degrees) dropSpot tries off the asked direction, nearest first. */
const DROP_TURNS = [0, 45, -45, 90, -90, 135, -135, 180] as const;

/**
 * Where a dropped item lands: DROP_THROW_PX from the feet toward `dir` (any length; the client passes the side of the screen the player
 * looks from), else the nearest turn of it that is `free`, else at the feet.
 */
export function dropSpot(feet: Point, dir: Point, free: (p: Point) => boolean): Point {
  const base = Number.isFinite(dir.x) && Number.isFinite(dir.y) && (dir.x !== 0 || dir.y !== 0) ? Math.atan2(dir.y, dir.x) : Math.PI / 2;
  for (const turn of DROP_TURNS) {
    const a = base + (turn * Math.PI) / 180;
    const p = { x: feet.x + Math.cos(a) * DROP_THROW_PX, y: feet.y + Math.sin(a) * DROP_THROW_PX };
    if (free(p)) return p;
  }
  return feet;
}

/** The bag side of a drop (rooms and the land): the checks and the 'drop' ledger entry. `lies` = what to put down (fish keep their sizes). */
export function payDrop(state: GameState, item: string, qty: number, now: number): { ok: true; state: GameState; lies: DropItem } | { ok: false; problem: DropProblem } {
  if (!isMaterialId(item)) return { ok: false, problem: 'not_material' };
  if (!canDropItem(item)) return { ok: false, problem: 'no_drop' };
  if (!Number.isInteger(qty) || qty < 1) return { ok: false, problem: 'bad_qty' };
  if ((state.player.materials[item] ?? 0) < qty) return { ok: false, problem: 'not_enough' };
  const paid = applyChange(state, { reason: 'drop', materials: { [item]: -qty }, note: `drop ${item}` }, now);
  if (!paid) return { ok: false, problem: 'not_enough' };
  const fishSizes = sizesGone(state.player, paid.player)?.[item];
  return { ok: true, state: paid, lies: { item, qty, ...(fishSizes ? { fishSizes } : {}) } };
}

export type DropItemResult = { ok: true; state: GameState; drop: RoomDrop } | { ok: false; problem: DropProblem };

/**
 * The player drops `qty` of a bag material at `at` (dropSpot) in the room they are in (GameAPI dropItem). The items leave the bag ('drop')
 * in the same state change that puts them on the floor; the dropper's own magnet ignores the drop until now + DROP_OWNER_DELAY_MS.
 * Refused: drops off, a room without drops, not a material, a noDrop item, a bad amount, fewer in the bag, or a full room with no pile
 * of the same item to merge into.
 */
export function dropItem(state: GameState, item: string, qty: number, at: Point, now: number, enabled: boolean = ROOM_DROPS_ENABLED): DropItemResult {
  if (!enabled) return { ok: false, problem: 'off' };
  const room = state.rooms.find((r) => r.id === state.currentRoomId);
  if (!room || room.ownerId !== state.player.id || !roomDropsHere(room.kind, enabled)) return { ok: false, problem: 'no_room' };
  const paid = payDrop(state, item, qty, now);
  if (!paid.ok) return paid;
  const res = addRoomDrops(paid.state, room.id, at, [paid.lies], { by: 'player', from: 'drop', now, ownerPickupAt: now + DROP_OWNER_DELAY_MS });
  if (res.overflow.length > 0) return { ok: false, problem: 'room_full' };
  const placed = res.added[0] ?? roomDropsOf(res.state.rooms.find((r) => r.id === room.id)!).find((d) => d.item === item && d.by === 'player');
  return { ok: true, state: res.state, drop: placed! };
}

export interface RoomDropsStep {
  state: GameState;
  /** Taken by the magnet this step (popups, the fly-in). */
  picked: RoomDrop[];
  /** Turned "Bag full" this step (once per drop). */
  full: RoomDrop[];
  /** Their life ended: back in the bag (any room). */
  banked: RoomDrop[];
}

/** The extra pull of what the player broke or harvested (config BREAK_MAGNET_PX). */
export const breakPull = (d: Drop): number => ((d as RoomDrop).by === 'break' ? BREAK_MAGNET_PX : 0);

/** True while the dropper (solo: the player stepping) must not take this drop yet. */
export const ownerWaits = (d: RoomDrop, now: number): boolean => d.by === 'player' && d.ownerPickupAt !== undefined && now < d.ownerPickupAt;

/** A player's own drop never flies over from afar (it would come back by itself): only from DROP_OWN_REACH_PX, when they step to it. */
export const ownStays = (d: Drop, me: Point): boolean => (d as RoomDrop).by === 'player' && Math.hypot(d.x - me.x, d.y - me.y) > DROP_OWN_REACH_PX;

/**
 * Ends the life of every drop in every room at now: each goes back to the bag in its own 'pickup' entry (note 'expired'), whatever the bag
 * holds (nothing is ever lost). The offline catch-up: a room you are not in banks its drops here, the time passed in.
 */
export function bankExpiredDrops(state: GameState, now: number): { state: GameState; banked: RoomDrop[] } {
  let s = state;
  const banked: RoomDrop[] = [];
  for (const room of state.rooms) {
    const list = roomDropsOf(room);
    if (!list.some((d) => now >= d.at + DROP_LIFE_MS)) continue;
    const keep: RoomDrop[] = [];
    for (const d of list) {
      if (now < d.at + DROP_LIFE_MS) {
        keep.push(d);
        continue;
      }
      const next = takeRoomDrop(s, d, now, 'expired');
      if (next) {
        s = next;
        banked.push(d);
      } else keep.push(d);
    }
    s = withDrops(s, room.id, keep);
  }
  // REALM S2: the realm's drops end their life the same way.
  const realmList = state.realm?.drops ?? [];
  if (realmList.some((d) => now >= d.at + DROP_LIFE_MS)) {
    const keep: typeof realmList = [];
    for (const d of realmList) {
      const next = now >= d.at + DROP_LIFE_MS ? takeRoomDrop(s, d, now, 'expired') : null;
      if (next) {
        s = next;
        banked.push(d);
      } else keep.push(d);
    }
    s = { ...s, realm: { ...s.realm, drops: keep } };
  }
  return { state: s, banked };
}

/**
 * The player leaves a place (a room id, or 'realm' = the land of this state): what they broke or harvested there and did not take yet comes
 * along into the bag now (note 'left'), so nothing turns up later from nowhere (owner 24 Dec). Things they dropped on purpose stay.
 */
export function takeDropsAlong(state: GameState, place: number | 'realm', now: number): GameState {
  const list = place === 'realm' ? state.realm.drops : roomDropsOf(state.rooms.find((r) => r.id === place) ?? ({} as Room));
  if (!list.some((d) => d.by === 'break')) return state;
  let s = state;
  const taken = new Set<number>();
  for (const d of list) {
    const next = d.by === 'break' ? takeRoomDrop(s, d, now, 'left') : null;
    if (!next) continue;
    s = next;
    taken.add(d.id);
  }
  if (place === 'realm') return { ...s, realm: { ...s.realm, drops: s.realm.drops.filter((d) => !taken.has(d.id)) } };
  return withDrops(s, place, list.filter((d) => !taken.has(d.id)));
}

/** A new session starts outside the previous land. Recover only earned stacks, even in
 * locked worlds that the player may never revisit. A paused run resumes with its own loot. */
export function recoverGroundRewards(state: GameState, now: number): GameState {
  let next = takeDropsAlong(state, 'realm', now);
  for (const room of state.rooms) {
    if (room.drops?.length) next = takeDropsAlong(next, room.id, now);
  }
  for (const world of allWorlds(state.worlds)) {
    if (!world.realm.drops.some(d => d.by === 'break')) continue;
    const lens = lensWorld(next, world.id);
    if (lens) next = foldWorld(takeDropsAlong(lens, 'realm', now)) ?? next;
  }
  return next;
}

/** Pickup filter (device setting): 'all' = the magnet takes everything (default); 'rare' = common drops are not pulled in (walking onto one still takes it). */
export type PickupFilter = 'all' | 'rare';

export interface RoomDropsStepOptions {
  pickup?: PickupFilter;
}

/**
 * One step of the drops in a room for dtMs (the clock passed in): pops land, drops near the avatar fly in and go into the bag (one
 * 'pickup' entry each; the bag tab grows for a new kind, so it always fits: owner 24 Dec), the dropper's own drops wait for ownerPickupAt, and every
 * drop whose life ended (in any room) goes back to the bag.
 */
export function stepRoomDrops(state: GameState, roomId: number, avatar: Point, dtMs: number, now: number, opts: RoomDropsStepOptions = {}): RoomDropsStep {
  const room = state.rooms.find((r) => r.id === roomId);
  let s = state;
  const picked: RoomDrop[] = [];
  const full: RoomDrop[] = [];
  const list = room ? roomDropsOf(room) : [];
  if (room && list.length > 0) {
    const ready = list.filter((d) => !ownerWaits(d, now));
    const waiting = list.filter((d) => ownerWaits(d, now));
    const take = (d: Drop): boolean => {
      const rd = d as RoomDrop;
      const next = takeRoomDrop(s, rd, now);
      if (!next) return false;
      s = next;
      return true;
    };
    const a = stepDrops(ready, avatar, dtMs, take, breakPull, (d) => ownStays(d, avatar) || (opts.pickup === 'rare' && d.rank === 'common'), () => true);
    // The dropper's own drops still land and age, but no magnet reaches them yet.
    const b = stepDrops(waiting, { x: Infinity, y: Infinity }, dtMs, () => false);
    picked.push(...(a.picked as RoomDrop[]));
    full.push(...(a.full as RoomDrop[]));
    const byId = new Map<number, RoomDrop>([...(a.drops as RoomDrop[]), ...(b.drops as RoomDrop[])].map((d) => [d.id, d]));
    s = withDrops(s, roomId, list.filter((d) => byId.has(d.id)).map((d) => byId.get(d.id)!));
  }
  const exp = bankExpiredDrops(s, now);
  return { state: exp.state, picked, full, banked: exp.banked };
}
