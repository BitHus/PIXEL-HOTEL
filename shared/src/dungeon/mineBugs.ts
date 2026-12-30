// THE CALM MINE (29 Dec, owner: 'no fighting, collectable insects'). A calm visit (run.dig.bugs set) holds no enemies: calmFloor turns one
// in BUG_ONE_IN foes a floor was given into an insect on the same spot that remembers whom it replaced (`from`), and a catch pays the xp, finds
// and gem rolls of that many foes, so nobody loses income. The common insects of one floor are all the same kind. The warden of depth 5 and 10 becomes the GREAT STONE on the ladder. A few extra insects sit in the rock.
// Catching: the 'catch' input walks up to it and picks it up; no fight, no damage, nothing gets away for good. Every roll here is a hash of the
// run's seed, depth and id: no rng is drawn, so all other rolls of a floor stay as they were. Pure: no clock.

import {
  BUG_CALM_SPEED, BUG_CATCH_PX, BUG_CIRCLE_PX, BUG_CRAWL_SPEED, BUG_CREEP_MS, BUG_CREEP_SPEED, BUG_DASH_MS, BUG_DASH_SPEED, BUG_FLY_MS, BUG_IN_ROCK_SHARE, BUG_LAND_MS, BUG_ONE_IN, BUG_LEAD_ONE_IN, BUG_LEAD_PX, BUG_LEAD_SPEED,
  BUG_REST_MS, BUG_ROUND_MS, BUG_RUSTLE_PX, BUG_SHY_PX, BUG_SHY_REST_MS, BUG_UNDER_MS, BUG_UP_MS, BUGS_PER_FLOOR_MIN, CALM_SPAWN_CLEAR, CATCH_CALM_PX, CATCH_WALK_SPEED, DUNGEON_TICK_MS, GREAT_STONE_AT,
  GREAT_STONE_BUGS, GREAT_STONE_HITS, GREAT_STONE_PAYS, MOTH_NEAR_PX, MOTH_SEES_PX, MOTH_SPEED, type EnemyKind,
} from '../config.ts';
import { BUG_TYPES, getBug, type BugId } from '../bugTypes.ts';
import { cellAt, findPath, isCellFree, type NavGrid } from '../nav.ts';
import type { Point } from '../types.ts';
import { slide } from './combat.ts';
import { blockAt, blockCenter, isFloorBlock } from './grid.ts';
import { bandRoll } from './mineBands.ts';
import { richCells } from './moreMobs.ts';
import type { DigState, DungeonMap, DungeonRun, Enemy } from './run.ts';

/** One insect of the floor, plain JSON data. */
export interface MineBug {
  id: number;
  kind: BugId;
  x: number;
  y: number;
  /** The foe it stands in for: a catch pays what that foe paid. Missing = an extra insect (its own small xp). */
  from?: EnemyKind;
  /** The rock (cell) it sits in; it crawls out once that is broken. Missing = it is out. */
  node?: number;
  /** What it does now: rest (sits: catch it), go (creeps, bolts, flies, walks), under (a worm below the floor), and ms left of it. */
  act: 'rest' | 'go' | 'under';
  ms: number;
  /** Which way it goes (unit). */
  dx: number;
  dy: number;
  /** The middle of a flutterer's circle. */
  home?: Point;
  /** The glow beetle: the rich node it leads to and its way there. */
  vein?: number;
  path?: Point[];
}

const TICK = DUNGEON_TICK_MS;
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const roll = (seed: number, depth: number, n: number): number => bandRoll(seed ^ 0x62756, depth, n);

/** The foes that already were insects or shy things of the rock, and who they are now. */
const WAS: Partial<Record<EnemyKind, BugId>> = { pebble_mite: 'stone_woodlouse', rock_worm: 'lantern_worm', glint_beetle: 'glow_beetle' };

/** Which insect stands in for a foe: the old critters have their own, the others go by the depth's weights. */
export function bugFor(seed: number, depth: number, id: number, from?: EnemyKind): BugId {
  const own = from && WAS[from];
  if (own) return own;
  const list = BUG_TYPES.filter((b) => depth >= b.from && depth <= b.to);
  let at = roll(seed, depth, 1000 + id) * list.reduce((n, b) => n + b.weight, 0);
  for (const b of list) if ((at -= b.weight) < 0) return b.id;
  return 'stone_woodlouse';
}

/** The id says for how many foes an insect stands, so a floor saved before 30 Dec (every foe an insect, ids below this) still pays one each and
 *  no save changes: from here on it stands for BUG_ONE_IN foes, and from STONE_BUG_ID (out of the great stone) for GREAT_STONE_PAYS. */
export const RARE_BUG_ID = 100_000;
const STONE_BUG_ID = 200_000;
/** For how many foes a catch pays (an extra insect stands in for none). */
export const bugPays = (b: Pick<MineBug, 'id' | 'from'>): number => (!b.from ? 0 : b.id >= STONE_BUG_ID ? GREAT_STONE_PAYS : b.id >= RARE_BUG_ID ? BUG_ONE_IN : 1);

function makeBug(seed: number, depth: number, id: number, at: Point, from?: EnemyKind, kind: BugId = bugFor(seed, depth, id, from)): MineBug {
  const a = roll(seed, depth, 2000 + id) * Math.PI * 2;
  return { id, kind, x: at.x, y: at.y, ...(from && from !== 'glint_beetle' ? { from } : {}), act: 'rest', ms: Math.round(roll(seed, depth, 3000 + id) * BUG_REST_MS), dx: Math.cos(a), dy: Math.sin(a), ...(getBug(kind).move === 'fly' ? { home: { ...at } } : {}) };
}

/** Plain rocks an insect can sit in: stone or dirt with nothing else in them, not the ladder's, a few steps from where you come down. */
function bugRocks(map: DungeonMap, dig: DigState): number[] {
  const s = blockAt(map.spawn);
  return dig.kinds.flatMap((k, i) => {
    if ((k !== 'stone' && k !== 'dirt') || i === dig.ladder || dig.finds?.[i]) return [];
    const steps = Math.abs((i % map.cols) - s.c) + Math.abs(Math.floor(i / map.cols) - s.r);
    return steps >= CALM_SPAWN_CLEAR ? [i] : [];
  });
}

/**
 * A finished cave floor made calm: no enemies, one in BUG_ONE_IN foes an insect, the warden a great stone on the ladder, and a floor's minimum of insects.
 * `old` = a floor of a visit already under way (calmRun): there every foe is an insect that pays for one, so nothing depends on luck; `rocks` = the
 * ones already hit (no insect goes in those). The plan given is not changed. A pre-cave dig floor has no insects, but must also stay free of foes on descent.
 */
export function calmFloor<T extends { map: DungeonMap; enemies: Enemy[]; dig: DigState }>(plan: T, seed: number, depth: number, old: { rocks?: ReadonlySet<number> } | null = null): T {
  const { map, dig } = plan;
  if (!dig.cave) return { ...plan, enemies: [] };
  if (dig.bugs) return plan;
  const { guardian, ...rest } = dig;
  const warden = guardian && !guardian.done ? guardian.id : -1;
  const bugs: MineBug[] = [];
  let usual: BugId | null = null; // the floor's common insect: never three kinds in one cave
  const add = (id: number, at: Point, from?: EnemyKind): MineBug => {
    const own = bugFor(seed, depth, id, from);
    const common = getBug(own).rank === 'common';
    const b = makeBug(seed, depth, id, at, from, common ? (usual ??= own) : own);
    bugs.push(b);
    return b;
  };
  for (const e of plan.enemies) if (e.id !== warden && old) add(e.id, { x: e.x, y: e.y }, e.kind);
  else if (e.id !== warden && roll(seed, depth, 6000 + e.id) * (e.kind === 'glint_beetle' ? BUG_LEAD_ONE_IN : BUG_ONE_IN) < 1) add(RARE_BUG_ID + e.id, { x: e.x, y: e.y }, e.kind);
  const rocks = dig.hollow && !dig.hollow.pocket ? [] : bugRocks(map, dig).filter((i) => !old?.rocks?.has(i));
  const into = (b: MineBug, near: boolean): boolean => {
    if (rocks.length === 0) return false;
    let k = Math.floor(roll(seed, depth, 4000 + b.id) * rocks.length);
    if (near) rocks.forEach((_, j) => (dist(b, cellPoint(map, rocks[j]!)) < dist(b, cellPoint(map, rocks[k]!)) ? (k = j) : 0));
    const node = rocks.splice(k, 1)[0]!;
    Object.assign(b, cellPoint(map, node), { node });
    return true;
  };
  for (const b of bugs) if (getBug(b.kind).move !== 'lead' && roll(seed, depth, 5000 + b.id) < BUG_IN_ROCK_SHARE) into(b, true);
  let id = plan.enemies.reduce((m, e) => Math.max(m, e.id), 0);
  while (bugs.length < BUGS_PER_FLOOR_MIN && rocks.length > 0) {
    into(add(++id, { x: 0, y: 0 }), false);
  }
  const great = warden >= 0 && dig.ladder !== undefined && dig.kinds[dig.ladder] ? { great: { cell: dig.ladder, stage: 0 as const } } : {};
  return { ...plan, enemies: [], dig: { ...rest, bugs, mobs: bugs.length, ...great } };
}

const cellPoint = (map: Pick<DungeonMap, 'cols'>, cell: number): Point => blockCenter(cell % map.cols, Math.floor(cell / map.cols));

/** A visit saved with foes (before SAVE 86) goes on calm: the same floor, bag, drops, hp and way; what already was dug stays dug. */
export function calmRun(run: DungeonRun): DungeonRun {
  if (run.place !== 'mine' || run.dig?.bugs || run.calm) return run;
  const { attackHold: _hold, roll: _roll, ...player } = run.player;
  const calm: DungeonRun = { ...run, calm: true, enemies: [], player: { ...player, targetEnemyId: null, pendingHit: false, path: player.targetEnemyId == null ? player.path : [] } };
  // Both pre-cave formats normally bank on open (retireDigRun). Keep them safe even if banking fails.
  if (!run.dig?.cave) return calm;
  const c = calmFloor({ map: run.map, enemies: run.enemies, dig: run.dig }, run.seed, run.dig.depth, { rocks: new Set(Object.keys(run.dig.hits).map(Number)) });
  // The fight you were in goes on where it was: the warden's lost hp are hits in the stone, and helpers it already called do not come again.
  const g = run.dig.guardian;
  const w = g && run.enemies.find((e) => e.id === g.id);
  const hits = w && w.maxHp > 0 ? Math.floor(Math.max(0, 1 - w.hp / w.maxHp) * GREAT_STONE_HITS) : 0;
  const dig: DigState = c.dig.great && g
    ? { ...c.dig, great: { ...c.dig.great, stage: g.phase === 3 ? 2 : g.phase === 2 ? 1 : 0 }, hits: hits > 0 ? { ...c.dig.hits, [c.dig.great.cell]: Math.min(hits, GREAT_STONE_HITS - 1) } : c.dig.hits }
    : c.dig;
  return { ...calm, dig };
}

/** The great stone still on the ladder of this floor, or undefined. */
export const greatStoneAt = (d: Pick<DigState, 'great' | 'kinds'>, cell: number): boolean => d.great?.cell === cell && !!d.kinds[cell];

/** True when the net can take it now: out of its rock, not under the floor and not in the air. */
export const bugOut = (b: Pick<MineBug, 'node' | 'act' | 'kind'>): boolean => b.node === undefined && b.act !== 'under' && !(b.act === 'go' && getBug(b.kind).move === 'fly');

/** The insect nearest to `p` within `reach` px that is out of its rock (a worm under the floor counts: the catch waits for it), or null. */
export function nearBug(r: Pick<DungeonRun, 'dig'>, p: Point, reach: number): MineBug | null {
  let best: MineBug | null = null;
  let d = reach;
  for (const b of r.dig?.bugs ?? []) {
    if (b.node !== undefined || dist(b, p) > d) continue;
    best = b;
    d = dist(b, p);
  }
  return best;
}

/** The rocks that rustle now: an insect inside and the player near. */
export const rustlingCells = (r: DungeonRun): number[] =>
  (r.dig?.bugs ?? []).flatMap((b) => (b.node !== undefined && dist(b, r.player) <= BUG_RUSTLE_PX ? [b.node] : []));

// ---------- the 'catch' input ----------

/** Walk up to insect `id`, the last bit calmly, and net it (it waits for a flyer to land, a worm to look out). False = no such insect (or it still sits in its rock). */
export function catchInput(r: DungeonRun, id: number): boolean {
  const b = r.dig?.bugs?.find((x) => x.id === id);
  if (!b || b.node !== undefined) return false;
  Object.assign(r.player, { targetBug: id, targetDig: null, pendingDig: false, path: [] });
  return true;
}

/** The net left the hand: the catch is off and you stop where you are (GameAPI, before every step; the run itself does not know the hand). */
export function dropCatch(run: DungeonRun): DungeonRun {
  return run.player.targetBug == null ? run : { ...run, player: { ...run.player, targetBug: null, path: [] } };
}

/** Before the player walks: the way to the insect (found again when it has moved off the end of the way). */
export function bugWalkTarget(r: DungeonRun, grid: NavGrid): void {
  const p = r.player;
  if (p.targetBug == null) return;
  const b = r.dig?.bugs?.find((x) => x.id === p.targetBug);
  if (!b) {
    p.targetBug = null;
    return;
  }
  if (dist(p, b) <= BUG_CATCH_PX * 0.8) {
    p.path = [];
    return;
  }
  const end = p.path[p.path.length - 1];
  if (end && dist(end, b) <= BUG_CATCH_PX / 2) return;
  const path = findPath(grid, p, b);
  if (path) p.path = path.slice(1);
  else if (p.path.length === 0) p.targetBug = null; // no way there
}

/** Your pace now: calm on the last bit to the insect you tapped (px per second; null = your usual pace). */
export function catchPace(r: DungeonRun): number | null {
  const b = r.player.targetBug == null ? undefined : r.dig?.bugs?.find((x) => x.id === r.player.targetBug);
  return b && dist(b, r.player) <= CATCH_CALM_PX ? CATCH_WALK_SPEED : null;
}

/** After the player walked: in reach and it is out = caught (taken off the floor and given back). */
export function bugAfterWalk(r: DungeonRun): MineBug | null {
  const p = r.player;
  const d = r.dig;
  if (p.targetBug == null || !d?.bugs) return null;
  const b = d.bugs.find((x) => x.id === p.targetBug);
  if (!b || !bugOut(b) || dist(p, b) > BUG_CATCH_PX) return null;
  d.bugs = d.bugs.filter((x) => x !== b);
  p.targetBug = null;
  p.path = [];
  return b;
}

// ---------- the great stone ----------

/** After a swing on it: at each third of the way insects crawl out in place of the slimes the warden called. */
export function greatStoneStep(r: DungeonRun, frac: number): void {
  const d = r.dig;
  const g = d?.great;
  if (!d?.bugs || !g) return;
  while (g.stage < 2 && frac >= GREAT_STONE_AT[g.stage === 0 ? 0 : 1]) {
    const at = cellPoint(r.map, g.cell);
    const stage: 1 | 2 = g.stage === 0 ? 1 : 2;
    g.stage = stage;
    for (let i = 0; i < GREAT_STONE_BUGS; i++) {
      const a = (i / GREAT_STONE_BUGS) * Math.PI * 2 + Math.PI / 4;
      const c = g.cell % r.map.cols;
      const row = Math.floor(g.cell / r.map.cols);
      const sides = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([dc, dr]) => isFloorBlock(r.map, c + dc, row + dr));
      const side = sides[(i + g.stage) % Math.max(1, sides.length)];
      const spot = side ? blockCenter(c + side[0], row + side[1]) : at;
      const b = makeBug(r.seed, d.depth, STONE_BUG_ID + g.stage * 10 + i, { x: spot.x + Math.cos(a) * 5, y: spot.y + Math.sin(a) * 5 }, 'slime');
      d.bugs.push(b);
      r.events.push({ t: 'bug_out', bugId: b.id, kind: b.kind, x: b.x, y: b.y });
    }
    r.events.push({ t: 'great_crack', cell: g.cell, stage });
  }
}

// ---------- one tick ----------

const freeAt = (grid: NavGrid, x: number, y: number): boolean => {
  const c = cellAt(grid, { x, y });
  return isCellFree(grid, c.c, c.r);
};
const TURNS = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI].map((a) => [Math.cos(a), Math.sin(a)] as const);

/** Points it away from the player, else the first side way that is open. */
function turnAway(b: MineBug, p: Point, grid: NavGrid): void {
  const d = dist(b, p);
  const ax = d > 1e-6 ? (b.x - p.x) / d : b.dx;
  const ay = d > 1e-6 ? (b.y - p.y) / d : b.dy;
  for (const [cos, sin] of TURNS) {
    const dx = ax * cos - ay * sin;
    const dy = ax * sin + ay * cos;
    if (!freeAt(grid, b.x + dx * 12, b.y + dy * 12) || !freeAt(grid, b.x + dx * 22, b.y + dy * 22)) continue;
    b.dx = dx;
    b.dy = dy;
    return;
  }
}

const advance = (b: MineBug, speed: number, grid: NavGrid): void => slide(b, b.dx, b.dy, (speed * TICK) / 1000, grid);

/** The insects of the floor move; one whose rock broke crawls out. `moved` = how far the player came in this tick (px). */
export function bugTick(r: DungeonRun, grid: NavGrid, moved: number): void {
  const d = r.dig;
  if (!d?.bugs) return;
  const p = r.player;
  const rushing = (moved * 1000) / TICK > BUG_CALM_SPEED;
  for (const b of d.bugs) {
    const { move } = getBug(b.kind);
    if (b.node !== undefined) {
      if (d.kinds[b.node]) continue;
      delete b.node;
      b.act = 'rest';
      b.ms = BUG_REST_MS; // sits a moment in the crumbs: time to see it and take the net
      if (move === 'fly') b.home = { x: b.x, y: b.y };
      r.events.push({ t: 'bug_out', bugId: b.id, kind: b.kind, x: b.x, y: b.y });
      continue;
    }
    b.ms = Math.max(0, b.ms - TICK);
    switch (move) {
      case 'still':
        if (b.ms === 0) {
          const go = b.act !== 'go' && dist(b, p) > BUG_CATCH_PX;
          b.act = go ? 'go' : 'rest';
          b.ms = go ? BUG_CREEP_MS : BUG_REST_MS;
          if (go && !freeAt(grid, b.x + b.dx * 12, b.y + b.dy * 12)) Object.assign(b, { dx: -b.dx, dy: -b.dy });
        }
        if (b.act === 'go') advance(b, BUG_CREEP_SPEED, grid);
        break;
      case 'shy':
        if (b.act === 'go') {
          advance(b, BUG_DASH_SPEED, grid);
          if (b.ms === 0) Object.assign(b, { act: 'rest', ms: BUG_SHY_REST_MS });
        } else if (b.ms === 0 && rushing && dist(b, p) <= BUG_SHY_PX) {
          turnAway(b, p, grid);
          Object.assign(b, { act: 'go', ms: BUG_DASH_MS });
          r.events.push({ t: 'bug_run', bugId: b.id });
        }
        break;
      case 'fly':
        flyTick(r, b, grid, moved);
        break;
      case 'burrow':
        if (b.ms === 0) {
          b.act = b.act === 'under' ? 'rest' : 'under';
          b.ms = b.act === 'under' ? BUG_UNDER_MS : BUG_UP_MS;
          if (b.act === 'under') turnAway(b, p, grid);
        }
        if (b.act === 'under') advance(b, BUG_CRAWL_SPEED, grid);
        break;
      case 'lead':
        leadTick(r, b, grid);
        break;
    }
  }
}

/** A flyer circles its spot and lands on it. The moon moth's spot drifts to your lamp while you stand still. */
function flyTick(r: DungeonRun, b: MineBug, grid: NavGrid, moved: number): void {
  const h = (b.home ??= { x: b.x, y: b.y });
  const p = r.player;
  const d = dist(h, p);
  if (b.kind === 'moon_moth' && b.act === 'go' && moved < 0.5 && d < MOTH_SEES_PX && d > MOTH_NEAR_PX) {
    const step = (MOTH_SPEED * TICK) / 1000;
    const to = { x: h.x + ((p.x - h.x) / d) * step, y: h.y + ((p.y - h.y) / d) * step };
    if (freeAt(grid, to.x, to.y)) b.home = to;
  }
  if (b.ms === 0) {
    b.act = b.act === 'go' ? 'rest' : 'go';
    b.ms = b.act === 'go' ? BUG_FLY_MS : BUG_LAND_MS;
  }
  const spot = b.home!;
  const a = (((r.timeMs + b.id * 977) % BUG_ROUND_MS) / BUG_ROUND_MS) * Math.PI * 2;
  // Its circle closes in the last part of a flight, so it lands on its spot.
  const wide = b.act === 'go' ? Math.min(1, b.ms / 600, (BUG_FLY_MS - b.ms) / 600) * BUG_CIRCLE_PX : 0;
  const x = spot.x + Math.cos(a) * wide;
  const y = spot.y + Math.sin(a) * wide;
  if (!freeAt(grid, x, y)) return;
  const dd = Math.hypot(x - b.x, y - b.y);
  if (dd > 0.05) Object.assign(b, { dx: (x - b.x) / dd, dy: (y - b.y) / dd });
  Object.assign(b, { x, y });
}

/** The glow beetle walks to the nearest rich node, waits when you fall behind and then sits by it. */
function leadTick(r: DungeonRun, b: MineBug, grid: NavGrid): void {
  const d = r.dig!;
  const { cols } = r.map;
  if (b.vein === undefined || !d.kinds[b.vein]) {
    if (b.vein === undefined && b.ms > 0) return;
    delete b.vein;
    b.path = [];
    b.act = 'rest';
    b.ms = BUG_REST_MS; // nothing left to show, or no way: it sits, and looks again later
    const near = richCells(d, r.player.minesMithril).sort((p, q) => dist(b, cellPoint(r.map, p)) - dist(b, cellPoint(r.map, q)));
    for (const cell of near.slice(0, 6)) {
      const c = cell % cols;
      const row = Math.floor(cell / cols);
      const sides = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([dc, dr]) => isFloorBlock(r.map, c + dc, row + dr)).map(([dc, dr]) => blockCenter(c + dc, row + dr)).sort((p, q) => dist(b, p) - dist(b, q));
      const path = sides[0] ? findPath(grid, b, sides[0]) : null;
      if (!path) continue;
      b.vein = cell;
      b.path = path.length > 1 ? path.slice(1) : [];
      break;
    }
    return;
  }
  const to = b.path?.[0];
  b.act = to && dist(b, r.player) <= BUG_LEAD_PX ? 'go' : 'rest';
  if (!to || b.act === 'rest') return;
  const dd = dist(b, to);
  const step = (BUG_LEAD_SPEED * TICK) / 1000;
  if (dd > 1e-6) Object.assign(b, { dx: (to.x - b.x) / dd, dy: (to.y - b.y) / dd });
  if (dd <= step) {
    Object.assign(b, { x: to.x, y: to.y });
    b.path = b.path!.slice(1);
    if (b.path.length === 0) {
      b.act = 'rest';
      r.events.push({ t: 'bug_vein', bugId: b.id, cell: b.vein });
    }
  } else Object.assign(b, { x: b.x + b.dx * step, y: b.y + b.dy * step });
}
