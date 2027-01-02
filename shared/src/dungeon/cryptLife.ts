// D2 CRYPT LIFE (owner 14 Dec "the crypt is boring"; docs/IDEAS-14DEC.md M2 + M10, docs/PLAN-DEPTH-14DEC.md C3). Pure rules on the
// run, only for a crypt run started with CRYPT_LIFE_ENABLED (run.life); step.ts calls them. No rng: every choice is a hash of the run
// seed, the floor and the place (the layout's and the fight's rolls stay exactly as they are), so a seeded run replays the same.
// - M2 PERSONALITY (never harder): a bat hangs asleep until the player comes within BAT_WAKE_PX or hits it. A skeleton that first drops
//   to half hp loses its head: the head pops away from the player, the skeleton drops its wind-up and stumbles after it (no attack),
//   puts it back on and fights on. (The slime's squeak and visual split are client look only.)
// - C3 BREAKABLES: crates, urns and skull piles on wall-side floor blocks; one tap walks within SMASH_REACH_PX and breaks it. ONE
//   wooden chest of the floor is carved into them (it is removed from the floor): one breakable holds that chest's exact roll, so the
//   loot per floor stays level (never extra gold or gems).
// - M10 LANDMARK CHOICE: near the floor's landmark, once per floor, 'rest' (heal LANDMARK_REST_HEAL of max hp) or 'ward' (the next
//   enemy hit on this floor does nothing).

import {
  BAT_WAKE_PX,
  DUNGEON_BLOCK,
  DUNGEON_TICK_MS,
  ENEMIES,
  LANDMARK_PICK_BLOCKS,
  LANDMARK_REST_HEAL,
  SKELETON_HEAD_FUMBLE_MS,
  SKELETON_HEAD_ON_PAUSE_MS,
  SKELETON_HEAD_POP_PX,
  SKELETON_HEAD_SEARCH_MS,
  SKELETON_HEADLESS_SPEED,
  SMASH_CARVE_MIN_WOODEN,
  SMASH_PER_FLOOR,
  SMASH_PER_ROOM,
  SMASH_REACH_PX,
} from '../config.ts';
import { findPath, type NavGrid } from '../nav.ts';
import type { Point } from '../types.ts';
import { onFloor } from './grid.ts';
import { floorLandmark } from './landmarkWake.ts';
import type { FloorPlan } from './layoutCommon.ts';
import type { Breakable, DungeonRun, Enemy, LandmarkPick, SmashState } from './run.ts';

const U = DUNGEON_BLOCK;
const KINDS: readonly Breakable['kind'][] = ['crate', 'urn', 'skulls'];

/** A 32-bit hash of four integers (murmur-style mix; its own salt, never the layout's rng). */
export function lifeHash(seed: number, floor: number, a: number, b: number): number {
  let h = Math.imul((seed ^ 0x2d1c3a7) >>> 0, 0x9e3779b1) ^ Math.imul(floor + 11, 0x85ebca6b);
  h = Math.imul(h ^ (a + 0x51), 0xc2b2ae35) ^ Math.imul(b + 0x7f, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

// ---------- C3 BREAKABLES ----------

/**
 * The floor's breakables: up to SMASH_PER_FLOOR on floor blocks of the main rooms (not the spawn room) that touch a wall, never on a
 * prop, chest, enemy, the spawn or within one block of the exit, at most SMASH_PER_ROOM per room, two blocks apart. With at least
 * SMASH_CARVE_MIN_WOODEN plain wooden chests, one of them leaves the floor and one breakable holds its roll (stash). Pure.
 */
export function applySmash(plan: FloorPlan, seed: number, floor: number): { plan: FloorPlan; smash: SmashState } {
  const map = plan.map;
  const cols = map.cols;
  const isFloor = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < map.rows && map.blocks[r * cols + c] === 'floor';
  const taken = new Set<number>();
  const take = (p: Point): void => void taken.add(Math.floor(p.y / U) * cols + Math.floor(p.x / U));
  for (const d of map.decor ?? []) taken.add(d.r * cols + d.c);
  for (const c of plan.chests) take(c);
  for (const e of plan.enemies) take(e);
  take(map.spawn);
  const cands: { c: number; r: number; room: number; h: number }[] = [];
  map.rooms.forEach((room, i) => {
    if (i === 0) return;
    for (let r = room.y; r < room.y + room.h; r++) {
      for (let c = room.x; c < room.x + room.w; c++) {
        if (!isFloor(c, r) || taken.has(r * cols + c)) continue;
        if (Math.max(Math.abs(c - map.exit.c), Math.abs(r - map.exit.r)) <= 1) continue;
        if (isFloor(c - 1, r) && isFloor(c + 1, r) && isFloor(c, r - 1) && isFloor(c, r + 1)) continue; // wall side only
        cands.push({ c, r, room: i, h: lifeHash(seed, floor, c, r) });
      }
    }
  });
  cands.sort((a, b) => a.h - b.h || a.r - b.r || a.c - b.c);
  const picked: typeof cands = [];
  const perRoom = new Map<number, number>();
  for (const k of cands) {
    if (picked.length >= SMASH_PER_FLOOR) break;
    if ((perRoom.get(k.room) ?? 0) >= SMASH_PER_ROOM) continue;
    if (picked.some((o) => Math.max(Math.abs(o.c - k.c), Math.abs(o.r - k.r)) < 2)) continue;
    picked.push(k);
    perRoom.set(k.room, (perRoom.get(k.room) ?? 0) + 1);
  }
  const items: Breakable[] = picked.map((k, i) => ({ id: i + 1, kind: KINDS[(k.h >>> 8) % KINDS.length]!, x: (k.c + 0.5) * U, y: (k.r + 0.5) * U }));
  const wooden = plan.chests.filter((c) => c.kind === 'wooden' && !c.mimic && !c.opened);
  if (items.length === 0 || wooden.length < SMASH_CARVE_MIN_WOODEN) return { plan, smash: { items, stash: null } };
  const pick = lifeHash(seed, floor, -1, -1);
  const chest = wooden[pick % wooden.length]!;
  const holder = items[(pick >>> 12) % items.length]!;
  return { plan: { ...plan, chests: plan.chests.filter((c) => c.id !== chest.id) }, smash: { items, stash: { breakableId: holder.id, chestId: chest.id } } };
}

/** What breaking the stash needs from step.ts: roll the carved chest's loot (same table, extra rolls, spore and gems as opening it) at a point. */
export interface SmashHooks {
  stash(chestId: number, at: Point): void;
}

function smashOne(r: DungeonRun, b: Breakable, hooks: SmashHooks): void {
  const s = r.smash;
  if (!s) return;
  const stash = s.stash?.breakableId === b.id ? s.stash : null;
  if (stash && r.bagShut) return;
  r.smash = { items: s.items.filter((x) => x.id !== b.id), stash: stash ? null : s.stash };
  r.events.push({ t: 'smash', id: b.id, kind: b.kind, x: b.x, y: b.y, stash: stash !== null });
  if (stash) hooks.stash(stash.chestId, b);
}

/** The 'smash' input: break it now when in reach, else walk there (it breaks on arrival, smashAfterWalk). Unknown id = nothing. */
export function smashInput(r: DungeonRun, id: number, grid: NavGrid, hooks: SmashHooks): void {
  const b = r.smash?.items.find((x) => x.id === id);
  if (!b) return;
  const p = r.player;
  p.targetEnemyId = null;
  p.pendingHit = false;
  p.attackHold = false;
  p.targetRockId = null;
  p.pendingSwing = false;
  if (dist(p, b) <= SMASH_REACH_PX) {
    p.path = [];
    p.targetSmash = null;
    smashOne(r, b, hooks);
    return;
  }
  const path = findPath(grid, p, b);
  if (!path) return;
  p.path = path.slice(1);
  p.targetSmash = id;
}

/** Every tick after the walk: the breakable walked to breaks once in reach. */
export function smashAfterWalk(r: DungeonRun, hooks: SmashHooks): void {
  const p = r.player;
  if (p.targetSmash == null) return;
  const b = r.smash?.items.find((x) => x.id === p.targetSmash);
  if (!b) {
    p.targetSmash = null;
    return;
  }
  if (dist(p, b) > SMASH_REACH_PX) return;
  p.targetSmash = null;
  p.path = [];
  smashOne(r, b, hooks);
}

/** The nearest breakable within SMASH_REACH_PX (the ACTION 'Use' button falls back to it), or null. */
export function smashInReach(r: Pick<DungeonRun, 'player' | 'smash'>): Breakable | null {
  let best: Breakable | null = null;
  for (const b of r.smash?.items ?? []) if (dist(b, r.player) <= SMASH_REACH_PX && (!best || dist(b, r.player) < dist(best, r.player))) best = b;
  return best;
}

/** ACTION 'Use' with no chest or exit in reach: breaks the nearest breakable in reach (true), else false. */
export function smashNearest(r: DungeonRun, hooks: SmashHooks): boolean {
  const b = smashInReach(r);
  if (!b) return false;
  smashOne(r, b, hooks);
  return true;
}

// ---------- M2 PERSONALITY ----------

/** True while this bat sleeps (the tick does nothing for it). It wakes (event 'bat_wake') when the player is within BAT_WAKE_PX or it was hit. */
export function batAsleep(r: DungeonRun, e: Enemy): boolean {
  if (!r.life || e.kind !== 'bat' || e.mimic || e.awake) return false;
  if (dist(e, r.player) > BAT_WAKE_PX && e.hp >= e.maxHp) return true;
  e.awake = true;
  r.events.push({ t: 'bat_wake', enemyId: e.id });
  return false;
}

/** A point SKELETON_HEAD_POP_PX from the skeleton (away from the player, else to a side) with open floor all the way; else its feet. */
function headSpot(r: DungeonRun, e: Enemy): Point {
  const p = r.player;
  const len = Math.hypot(e.x - p.x, e.y - p.y) || 1;
  const ux = (e.x - p.x) / len;
  const uy = (e.y - p.y) / len;
  for (const [dx, dy] of [[ux, uy], [-uy, ux], [uy, -ux]] as const) {
    let ok = true;
    for (let k = 1; k <= 4 && ok; k++) ok = onFloor(r.map, { x: e.x + (dx * SKELETON_HEAD_POP_PX * k) / 4, y: e.y + (dy * SKELETON_HEAD_POP_PX * k) / 4 });
    if (ok) return { x: e.x + dx * SKELETON_HEAD_POP_PX, y: e.y + dy * SKELETON_HEAD_POP_PX };
  }
  return { x: e.x, y: e.y };
}

/** After a hit that left it alive: a skeleton (not a mimic) at half hp or less for the first time loses its head (event 'head_off'). */
export function headOff(r: DungeonRun, e: Enemy): void {
  if (!r.life || r.place !== 'crypt' || e.kind !== 'skeleton' || e.mimic || e.headDone || e.hp <= 0 || e.hp * 2 > e.maxHp) return;
  const at = headSpot(r, e);
  e.headDone = true;
  e.head = { x: at.x, y: at.y, ms: SKELETON_HEAD_SEARCH_MS, fumble: SKELETON_HEAD_FUMBLE_MS };
  e.windupMs = 0; // the blow it was winding up is lost with the head
  e.path = [];
  r.events.push({ t: 'head_off', enemyId: e.id, x: at.x, y: at.y });
}

/** The tick of a headless skeleton (true = handled): it stumbles to the head and puts it back on (event 'head_on'), never attacks. */
export function headTick(r: DungeonRun, e: Enemy): boolean {
  const h = e.head;
  if (!h) return false;
  const ms = h.ms - DUNGEON_TICK_MS;
  const fumble = Math.max(0, h.fumble - DUNGEON_TICK_MS);
  const d = dist(e, h);
  const move = (ENEMIES[e.kind].speed * SKELETON_HEADLESS_SPEED * DUNGEON_TICK_MS) / 1000;
  if (d > 0) {
    const k = Math.min(move, d) / d;
    e.x += (h.x - e.x) * k;
    e.y += (h.y - e.y) * k;
  }
  if ((d <= move && fumble === 0) || ms <= 0) {
    delete e.head;
    e.cooldownMs = Math.max(e.cooldownMs, SKELETON_HEAD_ON_PAUSE_MS);
    r.events.push({ t: 'head_on', enemyId: e.id });
    return true;
  }
  e.head = { ...h, ms, fumble }; // a new object: the run before this step keeps its own
  return true;
}

// ---------- M10 LANDMARK CHOICE ----------

/** True while the landmark's gift can be taken: a life run, active, near the floor's landmark, not taken on this floor. */
export function landmarkChoiceOpen(r: Pick<DungeonRun, 'life' | 'place' | 'status' | 'floor' | 'landmarkPick' | 'map' | 'player'>): boolean {
  if (!r.life || r.place !== 'crypt' || r.status !== 'active' || r.landmarkPick?.floor === r.floor) return false;
  const lm = floorLandmark(r.map);
  if (!lm) return false;
  return Math.hypot(r.player.x / U - (lm.c + 0.5), r.player.y / U - (lm.r + 0.5)) <= LANDMARK_PICK_BLOCKS;
}

/** The 'landmark' input: 'rest' heals LANDMARK_REST_HEAL of max hp, 'ward' eats the next enemy hit of this floor. Once per floor. */
export function landmarkInput(r: DungeonRun, pick: LandmarkPick): void {
  if ((pick !== 'rest' && pick !== 'ward') || !landmarkChoiceOpen(r)) return;
  const p = r.player;
  let healed = 0;
  if (pick === 'rest') {
    healed = Math.min(p.maxHp - p.hp, Math.round(p.maxHp * LANDMARK_REST_HEAL));
    p.hp += healed;
  } else p.ward = true;
  r.landmarkPick = { floor: r.floor, pick };
  r.events.push({ t: 'landmark_pick', pick, healed });
}

/** An enemy hit is about to land: the ward eats it (true, event 'warded') and is gone. */
export function wardEats(r: DungeonRun, enemyId: number): boolean {
  if (!r.player.ward) return false;
  r.player.ward = false;
  r.events.push({ t: 'warded', enemyId });
  return true;
}
