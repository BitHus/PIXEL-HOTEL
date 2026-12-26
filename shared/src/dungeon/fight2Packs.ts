// C5 PACKS at run time (22 Dec, fight2 life runs; the placement is cryptFight.ts packFight). Pure helpers for step.ts.
// - WAKE PER ROOM: a pack does nothing until the player stands in its room, or one of it was hurt or is gone; then all wake in the
//   same tick (event 'room_wake', its bats too). No door shuts: walking away is allowed.
// - CLEAR: when the last of a pack falls the room is clear (event 'room_clear'). The gem piles and ground drops of the pack's earlier
//   kills were HELD (rolled at the kill as always, so the rng order is that of a run without packs) and pop together now, around
//   the place the last one fell. A run that leaves the room unfinished leaves that held loot behind.
// - NOT ALL AT ONCE: at most PACK_WINDUPS_MAX enemies wind up at the same time; the next waits PACK_WINDUP_WAIT_MS.
// - C4: a roll through a melee blow opens the enemy (see openFoe).

import { BOSS_AFTER_OPEN_MS, BOSS_OPEN_MS, CLEAN_ROOM_WARD, DODGE_OPEN_MS, DODGE_OPEN_STAGGER_MS, DROP_POP_MS, DUNGEON_BLOCK, MISS_OPEN_NEAR_PX, PACK_WINDUPS_MAX } from '../config.ts';
import { nextDropId, scatterArc, type Drop } from '../drops.ts';
import type { PackPlan } from './cryptFight.ts';
import { staggerMsOf } from './fight2.ts';
import type { DungeonRun, Enemy, GemPickup, RunEvent } from './run.ts';

/** One pack of this floor. ids = its members (a split ooze's bits join). */
export interface PackState extends PackPlan {
  /** SET PAIRS, the bell pair: the player came in or hurt the keeper, so the keeper is up; the others sleep on until its bell or a blow. */
  seen?: true;
  woke?: true;
  cleared?: true;
  /** C6: a blow landed on the player since it woke (the room can no longer be cleared clean). */
  touched?: true;
  /** Loot of its fallen members, waiting for the room to be clear. */
  held?: { pickups: GemPickup[]; drops: Drop[]; gems: { id: number; qty: number }[] };
}

export function startPacks(plans: readonly PackPlan[]): PackState[] {
  return plans.map((p) => ({ ...p, ids: [...p.ids] }));
}

export function clonePacks(packs: readonly PackState[]): PackState[] {
  return packs.map((p) => ({ ...p, ids: [...p.ids], ...(p.held ? { held: { pickups: p.held.pickups.map((x) => ({ ...x })), drops: p.held.drops.map((x) => ({ ...x })), gems: p.held.gems.map((x) => ({ ...x })) } } : {}) }));
}

const packOf = (r: Pick<DungeonRun, 'packs'>, id: number): PackState | undefined => r.packs?.find((p) => p.ids.includes(id));

/** True while this enemy's pack still sleeps (its tick does nothing). */
export function packAsleep(r: Pick<DungeonRun, 'packs'>, e: Pick<Enemy, 'id'>): boolean {
  const p = packOf(r, e.id);
  return !!p && !p.woke && !(p.bell === e.id && p.seen);
}

/** Each tick, before the enemies: a sleeping pack wakes when the player stands in its room, or a member was hurt or is gone. */
export function packWakeTick(r: DungeonRun): void {
  if (!r.packs) return;
  // A woken pack whose last member is gone without a counted kill (a Wickling that burst): the room is clear, at the player.
  for (const p of r.packs) if (p.woke && !p.cleared && !p.ids.some((id) => r.enemies.some((e) => e.id === id))) clearPack(r, p, r.player);
  const c = Math.floor(r.player.x / DUNGEON_BLOCK);
  const row = Math.floor(r.player.y / DUNGEON_BLOCK);
  for (const p of r.packs) {
    if (p.woke) continue;
    const rc = r.map.rooms[p.room];
    const inside = !!rc && c >= rc.x && c < rc.x + rc.w && row >= rc.y && row < rc.y + rc.h;
    const members = p.ids.map((id) => r.enemies.find((e) => e.id === id));
    if (p.bell !== undefined) {
      // THE BELL PAIR: coming in wakes only the keeper; the sleepers wake by its bell (moreMobs.ts) or by a blow on one of them.
      const keeper = r.enemies.find((e) => e.id === p.bell);
      if (!p.seen && keeper && (inside || keeper.hp < keeper.maxHp)) {
        p.seen = true;
        r.events.push({ t: 'room_wake', room: p.room, ids: [keeper.id], duo: 'bell' });
      }
      if (members.every((e, i) => p.ids[i] === p.bell || (e && e.hp >= e.maxHp))) continue;
    } else if (!inside && members.every((e) => e && e.hp >= e.maxHp)) continue;
    p.woke = true;
    for (const e of members) if (e && e.kind === 'bat') e.awake = true;
    r.events.push({ t: 'room_wake', room: p.room, ids: members.filter((e): e is Enemy => !!e).map((e) => e.id), ...(p.duo && p.bell === undefined ? { duo: p.duo } : {}) });
  }
}

/** What a kill is about to add: remember the list lengths (call before the kill). */
export function packMark(r: DungeonRun): { pickups: number; drops: number; events: number; ids: Set<number> } {
  return { pickups: r.pickups.length, drops: (r.drops ?? []).length, events: r.events.length, ids: new Set(r.enemies.map((e) => e.id)) };
}

/**
 * After a kill of enemy `e` (already out of r.enemies): a pack member's fresh gem piles and ground drops are held while others of its
 * pack live; the last one's fall clears the room and everything held pops at once around `e`. New enemies of the kill (ooze bits) join.
 */
export function packAfterKill(r: DungeonRun, e: Pick<Enemy, 'id' | 'x' | 'y'>, mark: ReturnType<typeof packMark>): void {
  const p = packOf(r, e.id);
  if (!p || p.cleared) return;
  if (p.bell === e.id && !p.woke) return; // the keeper fell before its bell: the others sleep on, and what it dropped is yours
  if (!p.woke) {
    // Felled in one blow while asleep: the wake comes before the kill's own events.
    p.woke = true;
    r.events.splice(mark.events, 0, { t: 'room_wake', room: p.room, ids: p.ids.filter((id) => r.enemies.some((x) => x.id === id)) });
    mark = { ...mark, events: mark.events + 1 };
  }
  for (const x of r.enemies) if (!mark.ids.has(x.id)) p.ids.push(x.id);
  const alive = p.ids.some((id) => r.enemies.some((x) => x.id === id));
  if (alive) {
    // Hold what this kill laid on the ground (its events go too; they come back at the clear).
    const held = p.held ?? { pickups: [], drops: [], gems: [] };
    const fresh: RunEvent[] = r.events.slice(mark.events);
    held.pickups.push(...r.pickups.splice(mark.pickups));
    if (r.drops) held.drops.push(...r.drops.splice(mark.drops));
    for (const ev of fresh) if (ev.t === 'gem_drop') held.gems.push({ id: ev.id, qty: ev.qty });
    r.events = [...r.events.slice(0, mark.events), ...fresh.filter((ev) => ev.t !== 'gem_drop' && ev.t !== 'drop')];
    p.held = held;
    return;
  }
  clearPack(r, p, e);
}

/** The room is clear: the event, and everything held pops at once around `e` (hash scatter, no rng). */
function clearPack(r: DungeonRun, p: PackState, e: { x: number; y: number }): void {
  p.cleared = true;
  // C6 THE ROOM'S GOAL: not one blow landed = a ward for the next one on this floor.
  const clean = CLEAN_ROOM_WARD && r.foeMoves === true && !p.touched;
  if (clean) r.player.ward = true;
  r.events.push({ t: 'room_clear', room: p.room, x: e.x, y: e.y, ...(clean ? { clean: true as const } : {}) });
  const held = p.held;
  delete p.held;
  if (!held) return;
  const n = held.pickups.length + held.drops.length;
  let i = 0;
  const at = (id: number): { x: number; y: number } => {
    const o = n > 1 ? scatterArc(id, i, n) : { vx: 0, vy: 0 };
    i += 1;
    return { x: e.x + (o.vx * DROP_POP_MS) / 1000, y: e.y + (o.vy * DROP_POP_MS) / 1000 };
  };
  for (const g of held.pickups) {
    const q = at(g.id);
    r.pickups.push({ ...g, x: q.x, y: q.y, bornMs: r.timeMs });
  }
  for (const g of held.gems) r.events.push({ t: 'gem_drop', id: g.id, x: e.x, y: e.y, qty: g.qty });
  const have = r.drops ?? [];
  let id = nextDropId(have);
  for (const d of held.drops) {
    const fresh: Drop = { ...d, id: id++, x: e.x, y: e.y, ageMs: 0 };
    have.push(fresh);
    r.events.push({ t: 'drop', id: fresh.id, item: fresh.item, qty: fresh.qty, rank: fresh.rank, x: e.x, y: e.y });
  }
  if (have.length > 0) r.drops = have;
}

/**
 * Leaving the floor alive (exit, deeper, leave) with a room not cleared: its held loot is not lost. The drops go back on the ground
 * (the caller's sweep takes them like any drop), the gems go into the run bag. Call before the sweep.
 */
export function packFlush(r: DungeonRun): void {
  for (const p of r.packs ?? []) {
    const held = p.held;
    if (!held) continue;
    delete p.held;
    r.bag.gems += held.pickups.reduce((a, g) => a + g.qty, 0);
    const have = r.drops ?? [];
    let id = nextDropId(have);
    for (const d of held.drops) have.push({ ...d, id: id++ });
    if (have.length > 0) r.drops = have;
  }
}

/** May another plain enemy start its wind-up now? (At most PACK_WINDUPS_MAX at once in a fight2 run.) */
export function windupSlotFree(r: Pick<DungeonRun, 'fight2' | 'enemies'>): boolean {
  if (!r.fight2) return true;
  return r.enemies.filter((e) => e.windupMs > 0 || e.move?.leftPx !== undefined).length < PACK_WINDUPS_MAX; // C6: a bat in its dive counts
}

/** C6: a blow landed on the player (also one a ward ate): every woken room not cleared yet is no longer clean. */
export function packTouched(r: DungeonRun): void {
  for (const p of r.packs ?? []) if ((p.woke || p.seen) && !p.cleared) p.touched = true;
}

/** C4: the player rolled through enemy e's blow (C6: or stepped out of it): e reels a moment and the next hit within DODGE_OPEN_MS is a finisher. */
export function openFoe(r: DungeonRun, e: Enemy, reelMs = DODGE_OPEN_STAGGER_MS): void {
  if (!r.fight2) return;
  r.player.openUntil = r.timeMs + DODGE_OPEN_MS;
  if (staggerMsOf(r, e) > 0) e.staggerMs = Math.max(e.staggerMs ?? 0, reelMs);
  r.events.push({ t: 'opened', enemyId: e.id, ms: DODGE_OPEN_MS });
}

/** READABLE BOSSES: the Bone King of a fight2 run, or the mine's warden (missing its blow leaves it stuck). */
export function isOpenBoss(r: Pick<DungeonRun, 'fight2' | 'dig'>, e: Pick<Enemy, 'id' | 'kind'>): boolean {
  return e.kind === 'bone_king' ? r.fight2 === true : r.dig?.guardian !== undefined && r.dig.guardian.id === e.id;
}

/** A boss's blow came down beside the player (stepped out or rolled through): it is stuck BOSS_OPEN_MS. False = no such boss, or the
 *  player ran far off (the caller then does what it always did). Set the usual cooldown BEFORE this: it shortens it. */
export function openBoss(r: DungeonRun, e: Enemy): boolean {
  if (!isOpenBoss(r, e) || Math.hypot(e.x - r.player.x, e.y - r.player.y) > MISS_OPEN_NEAR_PX) return false;
  e.staggerMs = BOSS_OPEN_MS;
  e.cooldownMs = BOSS_AFTER_OPEN_MS;
  e.path = [];
  if (r.fight2) r.player.openUntil = r.timeMs + DODGE_OPEN_MS;
  r.events.push({ t: 'opened', enemyId: e.id, ms: BOSS_OPEN_MS, boss: true });
  return true;
}
