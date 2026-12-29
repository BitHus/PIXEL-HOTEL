// MORE MONSTERS (24 Dec; numbers and what each one asks: config/moreMobs.ts). Pure; step.ts calls in.
// The spawns draw from their own rng (floorRng), so every other roll of a floor stays. In the crypt a skeleton, bowman or Twin Ooze
// turns into a warden or a bell keeper, which drop and count in the Book as a skeleton.

import {
  BEETLE_CHANCE, BEETLE_FROM_DEPTH, BEETLE_LEAD_PX, BELL_DUO_RING_MS, BELL_HEAR_PX, BELL_KEEPERS_PER_FLOOR, BELL_RETRY_MS, BELL_RING_MS, BELL_SEE_PX, DUNGEON_TICK_MS, ENEMIES, ENEMY_REPATH_MS, LID_BROKEN_MS,
  LID_GUARD_ARC_DEG, LID_TURN_DEG_S, LID_WARDENS_PER_FLOOR, MINE_MORE_MOBS_SHARE, MITE_FROM_DEPTH, MITE_IRON_FROM_DEPTH, MITE_RUN_MS, MITE_WAKE_PX, WORM_FROM_DEPTH, WORM_HIT_PX, WORM_SETTLE_MS,
  WORM_STRIKE_PX, WORM_UP_MISS_MS, WORM_UP_MS, type EnemyKind,
} from '../config.ts';
import { cellAt, findPath, isCellFree, lineOfSight, type NavGrid } from '../nav.ts';
import { rngInt } from '../rng.ts';
import type { Point, Rng } from '../types.ts';
import { isDodgeSafe, slide } from './combat.ts';
import { windupSlotFree } from './fight2Packs.ts';
import { blockAt, blockCenter, isFloorBlock } from './grid.ts';
import { blockDistances, floorRng, makeEnemy, type FloorPlan } from './layoutCommon.ts';
import type { Loot } from './loot.ts';
import { getMineBlock } from './mineBlocks.ts';
import type { DigState, DungeonMap, DungeonRun, Enemy } from './run.ts';

const TICK = DUNGEON_TICK_MS;
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const perFloor = (list: readonly number[], n: number): number => list[Math.min(list.length, Math.max(1, n)) - 1] ?? 0;

/** A kind that never hurts anyone: it does not count as a foe for the ladder hint or the way out of a tight spot. */
export const isHarmless = (e: Pick<Enemy, 'kind'>): boolean => e.kind === 'pebble_mite' || e.kind === 'glint_beetle';

/** The crypt floor with its Lid Wardens and Bell Keepers. The plan given is not changed. */
export function applyCryptMobs(plan: FloorPlan, seed: number, n: number): FloorPlan {
  const rng = floorRng(seed ^ 0x11dbe11, n + 3000);
  const of = (kind: EnemyKind): Enemy[] => plan.enemies.filter((e) => e.kind === kind && !e.mimic && !e.elder);
  // The other new kinds took most skeletons already: then the bowmen after the first, then a Twin Ooze.
  const pool = [...of('skeleton'), ...of('ash_bowman').slice(1), ...of('twin_ooze')];
  const want: EnemyKind[] = [
    ...Array<EnemyKind>(perFloor(LID_WARDENS_PER_FLOOR, n)).fill('lid_warden'),
    ...Array<EnemyKind>(perFloor(BELL_KEEPERS_PER_FLOOR, n)).fill('bell_keeper'),
  ];
  if (rng() < 0.5) want.reverse(); // short of places: now the one, now the other
  const changed = new Map(want.slice(0, pool.length).map((kind, i) => [pool[i]!.id, kind]));
  if (changed.size === 0) return plan;
  return { ...plan, enemies: plan.enemies.map((e) => (changed.has(e.id) ? makeEnemy(e.id, changed.get(e.id)!, n, e.x, e.y) : e)) };
}

/** The cells a beetle leads to: the rare nodes still standing, else the ore veins. Never one this pickaxe cannot break. */
export function richCells(dig: Pick<DigState, 'kinds' | 'rare' | 'lodes'>, mithril: boolean): number[] {
  const ok = (c: number): boolean => {
    const k = dig.kinds[c];
    return !!k && k !== 'bedrock' && (mithril || !getMineBlock(k).hard);
  };
  const rare = dig.rare.filter(ok);
  return rare.length > 0 ? rare : (dig.lodes ?? []).flat().filter(ok);
}

/** The cave floor with its mites and worms (in the place of slimes and bats) and now and then a beetle (added: it pays and hurts nothing). */
export function applyMineMobs<T extends { map: DungeonMap; enemies: Enemy[]; dig: DigState }>(plan: T, seed: number, depth: number, mithril: boolean): T {
  if (plan.dig.hollow) return plan;
  const rng = floorRng(seed ^ 0x6d17e5, depth + 3000);
  const pool = plan.enemies.filter((e) => e.kind === 'slime' || e.kind === 'bat');
  const changed = new Map<number, EnemyKind>();
  const count = depth < MITE_FROM_DEPTH ? 0 : Math.ceil(pool.length * MINE_MORE_MOBS_SHARE);
  for (let i = 0; i < count; i++) {
    const kind: EnemyKind = depth >= WORM_FROM_DEPTH && rng() < 0.5 ? 'rock_worm' : 'pebble_mite';
    changed.set(pool.splice(Math.floor(rng() * pool.length), 1)[0]!.id, kind);
  }
  const enemies = plan.enemies.map((e) => (changed.has(e.id) ? { ...makeEnemy(e.id, changed.get(e.id)!, depth, e.x, e.y), hid: true as const } : e));
  if (depth >= BEETLE_FROM_DEPTH && rng() < BEETLE_CHANCE && richCells(plan.dig, mithril).length > 0) {
    // A few steps from where you come in, on free floor.
    const s = blockAt(plan.map.spawn);
    const steps = blockDistances(plan.map, s.c, s.r);
    const busy = new Set([...enemies.map((e) => blockAt(e).r * plan.map.cols + blockAt(e).c), ...plan.dig.hazards.map((h) => h.r * plan.map.cols + h.c)]);
    const free = steps.flatMap((d, i) => (d >= 2 && d <= 4 && !busy.has(i) ? [i] : []));
    if (free.length > 0) {
      const at = free[Math.floor(rng() * free.length)]!;
      const p = blockCenter(at % plan.map.cols, Math.floor(at / plan.map.cols));
      enemies.push(makeEnemy(enemies.reduce((a, e) => Math.max(a, e.id), 0) + 1, 'glint_beetle', depth, p.x, p.y));
    }
  }
  return { ...plan, enemies, dig: { ...plan.dig, mobs: enemies.filter((e) => !isHarmless(e)).length } };
}

// ---------- Lid Warden ----------

/** True while the lid takes a blow from the player's side: not in its own strike, not reeling, not with the lid knocked aside. */
export function lidGuards(e: Pick<Enemy, 'kind' | 'x' | 'y' | 'face' | 'windupMs' | 'staggerMs' | 'guardMs'>, p: Point): boolean {
  if (e.kind !== 'lid_warden' || !e.face || e.windupMs > 0 || (e.staggerMs ?? 0) > 0 || (e.guardMs ?? 0) > 0) return false;
  const d = dist(e, p);
  return d < 1e-6 || ((p.x - e.x) * e.face.dx + (p.y - e.y) * e.face.dy) / d >= Math.cos(((LID_GUARD_ARC_DEG / 2) * Math.PI) / 180);
}

/** A finisher landed on it: the lid is knocked aside. */
export function breakLid(e: Enemy): void {
  if (e.kind === 'lid_warden') e.guardMs = LID_BROKEN_MS;
}

function turnTo(e: Enemy, p: Point): void {
  const want = Math.atan2(p.y - e.y, p.x - e.x);
  if (!e.face) {
    e.face = { dx: Math.cos(want), dy: Math.sin(want) };
    return;
  }
  const now = Math.atan2(e.face.dy, e.face.dx);
  const max = (LID_TURN_DEG_S * TICK * Math.PI) / 180000;
  const diff = Math.atan2(Math.sin(want - now), Math.cos(want - now));
  const a = now + Math.max(-max, Math.min(max, diff));
  e.face = { dx: Math.cos(a), dy: Math.sin(a) };
}

// ---------- Pebble Mite ----------

/** What a mite drops when it is caught. */
export const miteLoot = (depth: number): Loot => ({ item: depth >= MITE_IRON_FROM_DEPTH ? 'iron_ore' : 'copper_ore', qty: 1 });

const FLEE_TURNS = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9].map((a) => [Math.cos(a), Math.sin(a)] as const);

function miteTick(r: DungeonRun, e: Enemy, grid: NavGrid): void {
  const p = r.player;
  const d = dist(e, p);
  if (e.hid) {
    if (d > MITE_WAKE_PX && e.hp >= e.maxHp) return;
    delete e.hid;
    e.upMs = MITE_RUN_MS;
    r.events.push({ t: 'mite_run', enemyId: e.id });
  }
  e.upMs = (e.upMs ?? MITE_RUN_MS) - TICK;
  if (e.upMs <= 0) return gone(r, e);
  const ax = d > 1e-6 ? (e.x - p.x) / d : 1;
  const ay = d > 1e-6 ? (e.y - p.y) / d : 0;
  const free = (x: number, y: number): boolean => {
    const c = cellAt(grid, { x, y });
    return isCellFree(grid, c.c, c.r);
  };
  // Straight away from you, else the first side way that is open; cornered = it sits there.
  for (const [cos, sin] of FLEE_TURNS) {
    const dx = ax * cos - ay * sin;
    const dy = ax * sin + ay * cos;
    if (!free(e.x + dx * 10, e.y + dy * 10) || !free(e.x + dx * 20, e.y + dy * 20)) continue;
    slide(e, dx, dy, (ENEMIES.pebble_mite.speed * TICK) / 1000, grid);
    return;
  }
}

/** It left by itself: no kill, no loot. */
function gone(r: DungeonRun, e: Enemy): void {
  r.enemies = r.enemies.filter((x) => x.id !== e.id);
  dropTarget(r, e);
  r.events.push({ t: 'critter_gone', enemyId: e.id, x: e.x, y: e.y });
}

function dropTarget(r: DungeonRun, e: Enemy): void {
  if (r.player.targetEnemyId !== e.id) return;
  Object.assign(r.player, { targetEnemyId: null, pendingHit: false, attackHold: false });
}

// ---------- Rock Worm ----------

export interface MoreMobHooks {
  hurt: (raw: number, by: string, enemyId: number) => void;
  chase: () => void;
  /** The whole wind-up now (its kind + Parry), ms. */
  windupMs: number;
}

function wormTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng, h: MoreMobHooks): void {
  const p = r.player;
  if (!e.hid) {
    e.upMs = (e.upMs ?? 0) - TICK;
    if (e.upMs > 0) return;
    delete e.upMs;
    e.hid = true;
    e.cooldownMs = ENEMIES.rock_worm.attackEveryMs;
    dropTarget(r, e);
    r.events.push({ t: 'worm_down', enemyId: e.id });
    return;
  }
  if (e.windupMs > 0 && e.spot) {
    // The bulge runs to the spot, then stands still there.
    const moving = e.windupMs - WORM_SETTLE_MS;
    if (moving > 0) {
      const k = Math.min(1, TICK / moving);
      e.x += (e.spot.x - e.x) * k;
      e.y += (e.spot.y - e.y) * k;
    } else Object.assign(e, e.spot);
    e.windupMs = Math.max(0, e.windupMs - TICK);
    if (e.windupMs > 0) return;
    delete e.spot;
    delete e.hid;
    const near = dist(e, p) <= WORM_HIT_PX;
    const safe = near && isDodgeSafe(p, r.timeMs);
    const hit = near && !safe;
    e.upMs = hit ? WORM_UP_MS : WORM_UP_MISS_MS;
    r.events.push({ t: 'worm_up', enemyId: e.id, x: e.x, y: e.y, hit });
    if (safe) r.events.push({ t: 'dodged', enemyId: e.id });
    if (hit) h.hurt(rngInt(rng, ENEMIES.rock_worm.hitMin, ENEMIES.rock_worm.hitMax), 'rock_worm', e.id);
    return;
  }
  e.cooldownMs = Math.max(0, e.cooldownMs - TICK);
  if (e.cooldownMs === 0 && dist(e, p) <= WORM_STRIKE_PX && lineOfSight(grid, e, p)) {
    e.spot = { x: p.x, y: p.y };
    e.windupMs = h.windupMs;
    e.path = [];
    r.events.push({ t: 'windup', enemyId: e.id, ms: e.windupMs });
    return;
  }
  h.chase();
}

// ---------- Glint Beetle ----------

/** The beetle stands still for you: it sits by its vein, or you fell too far behind. */
export function beetleWaits(e: Pick<Enemy, 'path' | 'x' | 'y'>, player: Point): boolean {
  return e.path.length === 0 || dist(e, player) > BEETLE_LEAD_PX;
}

function beetleTick(r: DungeonRun, e: Enemy, grid: NavGrid): void {
  const dig = r.dig;
  if (!dig) return;
  const cols = r.map.cols;
  if (e.vein === undefined || !dig.kinds[e.vein]) {
    // The nearest rich node it can walk up to (the walk goes to the open floor beside it).
    delete e.vein;
    e.path = [];
    const near = richCells(dig, r.player.minesMithril).sort((a, b) => dist(e, blockCenter(a % cols, Math.floor(a / cols))) - dist(e, blockCenter(b % cols, Math.floor(b / cols))));
    for (const cell of near.slice(0, 6)) {
      if (walkTo(r, e, cell, grid)) break;
    }
    if (e.vein === undefined) return gone(r, e);
  }
  if (beetleWaits(e, r.player)) return;
  e.repathMs -= TICK;
  if (e.repathMs <= 0) walkTo(r, e, e.vein!, grid); // the floor may have changed
  let left = (ENEMIES.glint_beetle.speed * TICK) / 1000;
  while (left > 0 && e.path.length > 0) {
    const to = e.path[0]!;
    const d = dist(e, to);
    if (d <= left) {
      Object.assign(e, { x: to.x, y: to.y, path: e.path.slice(1) });
      left -= d;
    } else {
      e.x += ((to.x - e.x) / d) * left;
      e.y += ((to.y - e.y) / d) * left;
      left = 0;
    }
  }
  if (e.path.length === 0) r.events.push({ t: 'beetle_vein', enemyId: e.id, cell: e.vein! });
}

function walkTo(r: DungeonRun, e: Enemy, cell: number, grid: NavGrid): boolean {
  const c = cell % r.map.cols;
  const row = Math.floor(cell / r.map.cols);
  const sides = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([dc, dr]) => isFloorBlock(r.map, c + dc, row + dr)).map(([dc, dr]) => blockCenter(c + dc, row + dr)).sort((a, b) => dist(e, a) - dist(e, b));
  for (const s of sides) {
    const path = findPath(grid, e, s);
    if (!path) continue;
    e.vein = cell;
    e.path = path.length > 1 ? path.slice(1) : [s];
    e.repathMs = ENEMY_REPATH_MS * 4;
    return true;
  }
  return false;
}

// ---------- Bell Keeper ----------

/** The sleeping pack its bell reaches: the nearest one within BELL_HEAR_PX, never the king's room. */
function bellPack(r: DungeonRun, e: Enemy): { room: number; members: Enemy[] } | null {
  let best: { room: number; members: Enemy[] } | null = null;
  let bestD = BELL_HEAR_PX;
  for (const p of r.packs ?? []) {
    if (p.woke) continue;
    const members = p.ids.flatMap((id) => (id === e.id ? [] : (r.enemies.find((x) => x.id === id) ?? [])));
    if (p.bell === e.id && members.length > 0) return { room: p.room, members }; // SET PAIRS: its own sleepers
    if (members.length === 0 || members.some((x) => x.kind === 'bone_king')) continue;
    const d = Math.min(...members.map((x) => dist(x, e)));
    if (d <= bestD) {
      best = { room: p.room, members };
      bestD = d;
    }
  }
  return best;
}

/** How long this keeper rings: longer in a bell pair, where you have to cross its room. */
export function bellRingMs(r: Partial<Pick<DungeonRun, 'packs'>>, e: Partial<Pick<Enemy, 'id'>>): number {
  return r.packs?.some((p) => p.bell !== undefined && p.bell === e.id) ? BELL_DUO_RING_MS : BELL_RING_MS;
}

/** True = it is busy with its bell; false = the usual fight (step.ts). */
function bellTick(r: DungeonRun, e: Enemy, grid: NavGrid): boolean {
  if (e.ringing) {
    if (e.windupMs <= 0) {
      // A finisher broke it off.
      delete e.ringing;
      e.bellWaitMs = BELL_RETRY_MS;
      return false;
    }
    e.windupMs = Math.max(0, e.windupMs - TICK);
    if (e.windupMs > 0) return true;
    delete e.ringing;
    e.rang = true;
    e.cooldownMs = ENEMIES.bell_keeper.attackEveryMs;
    const pack = bellPack(r, e);
    if (pack) {
      for (const p of r.packs ?? []) if (p.room === pack.room) p.woke = true;
      for (const x of pack.members) {
        x.called = true;
        if (x.kind === 'bat') x.awake = true;
      }
      r.events.push({ t: 'room_wake', room: pack.room, ids: pack.members.map((x) => x.id) });
    }
    r.events.push({ t: 'bell', enemyId: e.id, called: pack?.members.length ?? 0 });
    return true;
  }
  if (e.rang || e.windupMs > 0 || e.hops) return false;
  if ((e.bellWaitMs ?? 0) > 0) {
    e.bellWaitMs = Math.max(0, e.bellWaitMs! - TICK);
    return false;
  }
  // SET PAIRS: over its own sleepers it rings the moment you step into the room (no prop hides you), and it stays by its bell until it rang.
  const own = r.packs?.some((p) => p.bell === e.id && !p.woke && p.ids.some((id) => id !== e.id && r.enemies.some((x) => x.id === id))) === true;
  if (!own && (dist(e, r.player) > BELL_SEE_PX || !lineOfSight(grid, e, r.player))) return false;
  if (!windupSlotFree(r) || !bellPack(r, e)) return own;
  e.ringing = true;
  e.windupMs = bellRingMs(r, e);
  e.path = [];
  r.events.push({ t: 'windup', enemyId: e.id, ms: e.windupMs });
  return true;
}

/** One tick of a kind of this file; true = done, false = step.ts goes on with the usual blow and chase. */
export function moreMobTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng, h: MoreMobHooks): boolean {
  switch (e.kind) {
    case 'lid_warden':
      if ((e.guardMs ?? 0) > 0) e.guardMs = Math.max(0, e.guardMs! - TICK);
      if (e.windupMs <= 0) turnTo(e, r.player);
      else if (e.move) e.face = { dx: e.move.dx, dy: e.move.dy };
      return false;
    case 'bell_keeper':
      return bellTick(r, e, grid);
    case 'pebble_mite':
      miteTick(r, e, grid);
      return true;
    case 'rock_worm':
      wormTick(r, e, grid, rng, h);
      return true;
    case 'glint_beetle':
      beetleTick(r, e, grid);
      return true;
    default:
      return false;
  }
}
