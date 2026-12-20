// REALM DROPS (B1 S2, docs/PLAN-REALM-B1.md 2): a broken realm block or a harvested realm plant pops its items out as ground drops, exactly
// like ROOM DROPS (roomDrops.ts: the ledger split, ROOM_DROP_CAP, DROP_LIFE_MS, the pickup entry), plus a LEVEL: x, y are the block
// column's middle in room px ((x + 0.5, z + 0.5) * BUILD_CELL) so the OB-8 physics (drops.ts) runs unchanged, and `lvl` is the stand level
// the drop lies on. Only a body within REALM_DROP_LEVELS levels pulls it in. Life ends go through roomDrops.ts bankExpiredDrops (it covers
// the realm). Pure: time is passed in.
import { BUILD_CELL } from '../config.ts';
import { REALM_BREAK_MAGNET_PX, REALM_DROP_LEVELS } from '../config/realm.ts';
import { stepDrops, type Drop, type DropItem } from '../drops.ts';
import type { GameState } from '../gameState.ts';
import { isMaterialId } from '../materials.ts';
import { bagHasRoomFor, bankExpiredDrops, ownerWaits, placeDrops, takeRoomDrop, type PickupFilter, type RoomDrop, type RoomDropBy } from '../roomDrops.ts';
import type { LedgerReason, MaterialId, Point } from '../types.ts';
import type { RealmCell } from './grid.ts';
import type { RealmDrop } from './state.ts';
import type { RealmBody } from './walk.ts';

/** The room-px ground point of a block column's middle. */
export const realmDropPoint = (x: number, z: number): Point => ({ x: (x + 0.5) * BUILD_CELL, y: (z + 0.5) * BUILD_CELL });

/** The room-px point of a body (its middle). */
export const realmBodyPoint = (b: RealmBody): Point => ({ x: b.x * BUILD_CELL, y: b.z * BUILD_CELL });

/** True when this body is close enough in height to take the drop. */
export const realmDropReach = (d: RealmDrop, b: RealmBody): boolean => Math.abs(d.lvl - b.y) <= REALM_DROP_LEVELS;

/**
 * Puts items on the realm's ground in `cell` (its column middle, level cell.y; ids from GameState.nextUid). Past ROOM_DROP_CAP an item
 * merges into the nearest pile of the same item, maker and level; one with no such pile comes back in `overflow`.
 */
export function addRealmDrops(
  state: GameState,
  cell: RealmCell,
  items: readonly DropItem[],
  meta: { by: RoomDropBy; from: LedgerReason; now: number; ownerPickupAt?: number },
): { state: GameState; overflow: DropItem[]; added: RealmDrop[] } {
  const real = items.filter((l) => l.qty >= 1 && isMaterialId(l.item));
  if (real.length === 0) return { state, overflow: [], added: [] };
  const lvl = cell.y;
  const res = placeDrops<RealmDrop>(state.realm.drops, state.nextUid, realmDropPoint(cell.x, cell.z), real, meta, (d) => ({ ...d, lvl }), (d) => d.lvl === lvl);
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

export interface RealmDropsStep {
  state: GameState;
  picked: RealmDrop[];
  full: RealmDrop[];
  /** Life ended (realm or any room): back in the bag. */
  banked: RoomDrop[];
}

/**
 * One step of the realm's drops for dtMs: pops land, drops near the body (and within REALM_DROP_LEVELS levels) fly in and go into the bag
 * (one 'pickup' entry each; a full bag leaves them lying, reported once), a dropper's own drops wait, and every drop whose life ended
 * (realm and rooms) goes back to the bag.
 */
export function stepRealmDrops(state: GameState, body: RealmBody, dtMs: number, now: number, opts: { pickup?: PickupFilter } = {}): RealmDropsStep {
  let s = state;
  const picked: RealmDrop[] = [];
  const full: RealmDrop[] = [];
  const list = state.realm.drops;
  if (list.length > 0) {
    const near = list.filter((d) => !ownerWaits(d, now) && realmDropReach(d, body));
    const far = list.filter((d) => ownerWaits(d, now) || !realmDropReach(d, body));
    const take = (d: Drop): boolean => {
      const rd = d as RealmDrop;
      if (!bagHasRoomFor(s, rd.item)) return false;
      const next = takeRoomDrop(s, rd, now);
      if (!next) return false;
      s = next;
      return true;
    };
    const a = stepDrops(near, realmBodyPoint(body), dtMs, take, (d) => ((d as RealmDrop).by === 'break' ? REALM_BREAK_MAGNET_PX : 0), (d) => opts.pickup === 'rare' && d.rank === 'common');
    const b = stepDrops(far, { x: Infinity, y: Infinity }, dtMs, () => false);
    picked.push(...(a.picked as RealmDrop[]));
    full.push(...(a.full as RealmDrop[]));
    const byId = new Map<number, RealmDrop>([...(a.drops as RealmDrop[]), ...(b.drops as RealmDrop[])].map((d) => [d.id, d]));
    s = { ...s, realm: { ...s.realm, drops: list.filter((d) => byId.has(d.id)).map((d) => byId.get(d.id)!) } };
  }
  const exp = bankExpiredDrops(s, now);
  return { state: exp.state, picked, full, banked: exp.banked };
}
