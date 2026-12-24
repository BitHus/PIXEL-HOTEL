// REALM DROPS (B1 S2, docs/PLAN-REALM-B1.md 2): a broken realm block or a harvested realm plant pops its items out as ground drops, exactly
// like ROOM DROPS (roomDrops.ts: the ledger split, ROOM_DROP_CAP, DROP_LIFE_MS, the pickup entry), plus a LEVEL: x, y are the block
// column's middle in room px ((x + 0.5, z + 0.5) * BUILD_CELL) so the OB-8 physics (drops.ts) runs unchanged, and `lvl` is the stand level
// the drop lies on. Only a body within REALM_DROP_LEVELS levels pulls it in. Life ends go through roomDrops.ts bankExpiredDrops (it covers
// the realm). Pure: time is passed in.
import { BUILD_CELL } from '../config.ts';
import { DROP_OWNER_DELAY_MS, DROP_PICKUP_DELAY_MS } from '../config/drops.ts';
import { REALM_DROP_LEVELS } from '../config/realm.ts';
import { stepDrops, type Drop, type DropItem } from '../drops.ts';
import type { GameState } from '../gameState.ts';
import { isMaterialId } from '../materials.ts';
import { bankExpiredDrops, breakPull, dropSpot, type DropProblem, ownerWaits, ownStays, payDrop, placeDrops, takeRoomDrop, type PickupFilter, type RoomDrop, type RoomDropBy } from '../roomDrops.ts';
import type { LedgerReason, MaterialId, Point } from '../types.ts';
import { getCell, inside, isSolid, isStandTop, R_AIR, type RealmCell, type RealmGrid } from './grid.ts';
import type { RealmDrop } from './state.ts';
import { standable, type RealmBody } from './walk.ts';

/** The room-px ground point of a block column's middle. */
export const realmDropPoint = (x: number, z: number): Point => ({ x: (x + 0.5) * BUILD_CELL, y: (z + 0.5) * BUILD_CELL });

/** The room-px point of a body (its middle). */
export const realmBodyPoint = (b: RealmBody): Point => ({ x: b.x * BUILD_CELL, y: b.z * BUILD_CELL });

/** True when this body is close enough in height to take the drop. */
export const realmDropReach = (d: RealmDrop, b: RealmBody): boolean => Math.abs(d.lvl - b.y) <= REALM_DROP_LEVELS;

/**
 * Puts items on the realm's ground in `cell` (its column middle or the point `at`, level cell.y; ids from GameState.nextUid). Past ROOM_DROP_CAP an item
 * merges into the nearest pile of the same item, maker and level; one with no such pile comes back in `overflow`.
 */
export function addRealmDrops(
  state: GameState,
  cell: RealmCell,
  items: readonly DropItem[],
  meta: { by: RoomDropBy; from: LedgerReason; now: number; ownerPickupAt?: number },
  at: Point = realmDropPoint(cell.x, cell.z),
): { state: GameState; overflow: DropItem[]; added: RealmDrop[] } {
  const real = items.filter((l) => l.qty >= 1 && isMaterialId(l.item));
  if (real.length === 0) return { state, overflow: [], added: [] };
  const lvl = cell.y;
  const res = placeDrops<RealmDrop>(state.realm.drops, state.nextUid, at, real, meta, (d) => ({ ...d, lvl }), (d) => d.lvl === lvl);
  return { state: { ...state, realm: { ...state.realm, drops: res.drops }, nextUid: res.nextUid }, overflow: res.overflow, added: res.added };
}

/** A realm break or harvest: its materials pop out in `cell` (by 'break'); what the cap leaves over goes straight to the bag ('pickup', note 'overflow'). */
export function popRealmBreakDrops(state: GameState, cell: RealmCell, materials: Partial<Record<MaterialId, number>>, from: LedgerReason, now: number): GameState {
  const items: DropItem[] = (Object.entries(materials) as [MaterialId, number][]).filter(([, n]) => n > 0).map(([item, qty]) => ({ item, qty }));
  if (items.length === 0) return state;
  const res = addRealmDrops(state, cell, items, { by: 'break', from, now });
  let s = res.state;
  for (const l of res.overflow) s = takeRoomDrop(s, { item: l.item as MaterialId, qty: l.qty, by: 'break', from }, now, 'overflow') ?? s;
  return s;
}

export type RealmDropItemResult = { ok: true; state: GameState; drop: RealmDrop } | { ok: false; problem: DropProblem };

/**
 * The player drops `qty` of a bag material on the land they stand on (GameAPI dropItem in the realm): the room rule (roomDrops.ts dropItem)
 * on the realm's drops. It lands beside the body toward `dir` on a spot one can stand on at the same height, so it can be fetched again.
 */
export function dropRealmItem(state: GameState, g: RealmGrid, item: string, qty: number, body: RealmBody, dir: Point, now: number): RealmDropItemResult {
  const paid = payDrop(state, item, qty, now);
  if (!paid.ok) return paid;
  const y = Math.floor(body.y + 0.01);
  const cellOf = (p: Point): RealmCell => ({ x: Math.floor(p.x / BUILD_CELL), y, z: Math.floor(p.y / BUILD_CELL) });
  const at = dropSpot(realmBodyPoint(body), dir, (p) => {
    const c = cellOf(p);
    return standable(g, c.x, c.y, c.z);
  });
  const meta = { by: 'player', from: 'drop', now, ownerPickupAt: now + DROP_OWNER_DELAY_MS } as const;
  const res = addRealmDrops(paid.state, cellOf(at), [{ item, qty }], meta, at);
  if (res.overflow.length > 0) return { ok: false, problem: 'room_full' };
  const placed = res.added[0] ?? res.state.realm.drops.find((d) => d.item === item && d.by === 'player' && d.lvl === y);
  return { ok: true, state: res.state, drop: placed! };
}

/** How far sideways a drop over a hole or water looks for ground (columns). */
const GROUND_SEARCH = 6;

/** The level things lie on in this column at or under `from` (a block over it lifts it out), or null: no ground, water or lava. */
function groundAt(g: RealmGrid, x: number, from: number, z: number): number | null {
  let y = from;
  while (y < g.h && isSolid(g, x, y, z)) y++;
  while (y > 0 && !isSolid(g, x, y - 1, z)) {
    if (getCell(g, x, y - 1, z) !== R_AIR) return null;
    y--;
  }
  return y > 0 ? y : null;
}

/**
 * A lying drop on the ground (owner 24 Dec): it falls when the block under it goes, rises out of a block placed over it, and over a hole,
 * water or lava it lands on the nearest column with ground. A drop that is still popping or flying to the player is left alone.
 */
export function settleRealmDrop(g: RealmGrid, d: RealmDrop): RealmDrop {
  if (d.state !== 'rest' || d.ageMs < DROP_PICKUP_DELAY_MS || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return d;
  const x = Math.floor(d.x / BUILD_CELL);
  const z = Math.floor(d.y / BUILD_CELL);
  const here = groundAt(g, x, d.lvl, z);
  if (here !== null) return here === d.lvl ? d : { ...d, lvl: here };
  let best: RealmDrop | null = null;
  let bestD = Infinity;
  for (let dz = -GROUND_SEARCH; dz <= GROUND_SEARCH; dz++)
    for (let dx = -GROUND_SEARCH; dx <= GROUND_SEARCH; dx++) {
      const dist = Math.hypot(dx, dz);
      if (dist >= bestD || !inside(g, x + dx, d.lvl, z + dz)) continue;
      const lvl = groundAt(g, x + dx, d.lvl, z + dz);
      if (lvl === null || !isStandTop(g, x + dx, lvl - 1, z + dz)) continue;
      const at = realmDropPoint(x + dx, z + dz);
      best = { ...d, x: at.x, y: at.y, lvl };
      bestD = dist;
    }
  return best ?? d;
}

export interface RealmDropsStep {
  state: GameState;
  picked: RealmDrop[];
  full: RealmDrop[];
  /** Life ended (realm or any room): back in the bag. */
  banked: RoomDrop[];
}

/**
 * One step of the realm's drops for dtMs: pops land, drops near the body (and within REALM_DROP_LEVELS levels) fly in and go into the bag
 * (one 'pickup' entry each; it always fits), one nobody pulls falls to the ground (`grid`), a dropper's own drops wait, and every drop whose life ended
 * (realm and rooms) goes back to the bag.
 */
export function stepRealmDrops(state: GameState, body: RealmBody, dtMs: number, now: number, opts: { pickup?: PickupFilter; grid?: RealmGrid } = {}): RealmDropsStep {
  let s = state;
  const picked: RealmDrop[] = [];
  const full: RealmDrop[] = [];
  const list = state.realm.drops;
  if (list.length > 0) {
    const near = list.filter((d) => !ownerWaits(d, now) && realmDropReach(d, body));
    const far = list.filter((d) => ownerWaits(d, now) || !realmDropReach(d, body));
    const take = (d: Drop): boolean => {
      const rd = d as RealmDrop;
      const next = takeRoomDrop(s, rd, now);
      if (!next) return false;
      s = next;
      return true;
    };
    const a = stepDrops(near, realmBodyPoint(body), dtMs, take, breakPull, (d) => ownStays(d, realmBodyPoint(body)) || (opts.pickup === 'rare' && d.rank === 'common'), () => true);
    const b = stepDrops(far, { x: Infinity, y: Infinity }, dtMs, () => false);
    picked.push(...(a.picked as RealmDrop[]));
    full.push(...(a.full as RealmDrop[]));
    const byId = new Map<number, RealmDrop>([...(a.drops as RealmDrop[]), ...(b.drops as RealmDrop[])].map((d) => [d.id, d]));
    s = { ...s, realm: { ...s.realm, drops: list.filter((d) => byId.has(d.id)).map((d) => (opts.grid ? settleRealmDrop(opts.grid, byId.get(d.id)!) : byId.get(d.id)!)) } };
  }
  const exp = bankExpiredDrops(s, now);
  return { state: exp.state, picked, full, banked: exp.banked };
}
