// C6 EVERY KIND ITS OWN BLOW (23 Dec, vault note 'Crypt vechten opnieuw'; numbers: config/foeMoves.ts). Pure; step.ts hands over the
// plain melee enemies of a run started with run.foeMoves. Before, all of them had the same blow (a circle round themselves), so one
// answer fitted all. Now the wind-up, damage and rest stay, and the PLACE differs:
// - LEAP (slime, twin ooze, small ooze): the landing spot is where the player stood at the start of the wind-up. The last LEAP_AIR_MS it
//   flies there; landing hurts within its circle. A finisher knocks it out of the air.
// - SWEEP (skeleton, mimic): a cone in front of it. It turns with the player until SWEEP_LOCK_MS before the blow, then the way is fixed.
// - DIVE (bat): a line through the player, fixed at the start. After the wind-up it flies the whole line and hurts once in passing.
// 27 Dec, the four that still borrowed one of these:
// - HOPS (twin ooze 2, mimic 3): leaps in a row, each onto your new spot, until one lands on you or the row is over.
// - QUAKE (lid warden): a long narrow line from its maul; it turns with the player until QUAKE_LOCK_MS before the blow.
// - TOLL, then RING (bell keeper): the circle round it, then everything outside that circle up to TOLL_RING_PX.
// 28 Dec, the library foes (config/libraryFoes.ts):
// - DIVE of a biting book: a short snap that stops where it bites; one more, onto your new place, when you stepped out of the first.
// - LOB (ink spirit): the circle of a leap, but only the ink flies.
// - A blow you stepped out of (the last of a row) leaves its owner OPEN (fight2Packs.ts openFoe), like a roll through it does.
// Every start needs a free line and a free wind-up slot (packs: PACK_WINDUPS_MAX; a bat in its dive counts). No rng but the damage roll.

import {
  ATTACK_REACH, BOOK_BITE_HIT_PX, BOOK_BITE_PAST_PX, BOOK_BITE_RANGE_PX, BOOK_BITE_SPEED_PX_S, BOOK_BITES_MS, DIVE_HIT_PX, DIVE_PAST_PX, DIVE_RANGE_PX, DIVE_SPEED_PX_S, DUNGEON_TICK_MS, ENEMIES, FOE_BITE_FROM_LEVEL, FOE_BITE_MAX, FOE_BITE_PER_LEVEL, FOE_BITE_PLUS, HOP_REST_MS, INK_LOB_RADIUS_PX, INK_LOB_RANGE_PX, LEAP_AIR_MS, LEAP_RADIUS_BIT_PX, LEAP_RADIUS_MIMIC_PX, LEAP_RADIUS_PX,
  LEAP_RADIUS_TWIN_PX, LEAP_RANGE_PX, MIMIC_HOPS_MS, MIMIC_RANGE_PX, MISS_OPEN_NEAR_PX, MISS_OPEN_STAGGER_MS, PACK_WINDUP_WAIT_MS, QUAKE_HIT_PX, QUAKE_LEN_PX, QUAKE_LOCK_MS, QUAKE_RANGE_PX,
  SWEEP_ARC_DEG, SWEEP_LOCK_MS, SWEEP_REACH_PX, TOLL_RADIUS_PX, TOLL_RING_MS, TOLL_RING_PX, TWIN_FIRST_PLUS_MS, TWIN_HOPS_MS, type EnemyKind,
} from '../config.ts';
import { lineOfSight, type NavGrid } from '../nav.ts';
import { rngInt } from '../rng.ts';
import type { Point, Rng } from '../types.ts';
import { canDodge, isDodgeSafe, slide } from './combat.ts';
import { elderHit, elderRestMs } from './elders.ts';
import { enemyStopPx, pushEnemy } from './fight2.ts';
import { openFoe, windupSlotFree } from './fight2Packs.ts';
import { distToSegment, rayEnd } from './ranged.ts';
import type { DungeonRun, Enemy } from './run.ts';
import { leapSpotFree } from './spacing.ts';

const TICK = DUNGEON_TICK_MS;
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

export type FoeMoveKind = 'leap' | 'sweep' | 'dive' | 'quake' | 'toll' | 'ring' | 'lob';

/** The blow an enemy is making. Plain data; replaced, never changed in place. */
export interface FoeMove {
  kind: FoeMoveKind;
  /** The unit direction it faces (leap: to the landing spot, sweep: the cone's middle, dive: along the line). */
  dx: number;
  dy: number;
  /** leap, lob: the landing spot; dive, quake: the end of the line; the others: unused (its own place counts). */
  x: number;
  y: number;
  /** The whole wind-up of this blow (ms), when it is not the kind's own (a later one of a row). */
  ms?: number;
  /** sweep, quake: the direction no longer follows the player. */
  locked?: true;
  /** dive: px still to fly (missing = still winding up), and whether it hit already. */
  leftPx?: number;
  hit?: true;
}

const MOVES: Partial<Record<EnemyKind, FoeMoveKind>> = { slime: 'leap', twin_ooze: 'leap', ooze_bit: 'leap', skeleton: 'sweep', lid_warden: 'quake', bell_keeper: 'toll', bat: 'dive', bite_book: 'dive', ink_spirit: 'lob' };

/** The own blow of this enemy in this run, or null (another kind, or a run without the switch). */
export function foeMoveKind(r: Pick<DungeonRun, 'foeMoves'>, e: Pick<Enemy, 'kind'> & Partial<Pick<Enemy, 'mimic'>>): FoeMoveKind | null {
  return r.foeMoves ? (e.mimic ? 'leap' : (MOVES[e.kind] ?? null)) : null;
}

/** The wind-ups (ms) of the blows that follow the first in a row; most kinds have none. */
function rowOf(e: Pick<Enemy, 'kind' | 'mimic'>): readonly number[] {
  return e.mimic ? MIMIC_HOPS_MS : e.kind === 'twin_ooze' ? TWIN_HOPS_MS : e.kind === 'bell_keeper' ? [TOLL_RING_MS] : e.kind === 'bite_book' ? BOOK_BITES_MS : [];
}

/** How a kind dives: from how far, how far past you, how fast (px per s), and how near its line it hurts. */
const BAT_DIVE = { range: DIVE_RANGE_PX, past: DIVE_PAST_PX, speed: DIVE_SPEED_PX_S, half: DIVE_HIT_PX } as const;
const BOOK_DIVE = { range: BOOK_BITE_RANGE_PX, past: BOOK_BITE_PAST_PX, speed: BOOK_BITE_SPEED_PX_S, half: BOOK_BITE_HIT_PX } as const;
export const diveOf = (e: Pick<Enemy, 'kind'>): { range: number; past: number; speed: number; half: number } => (e.kind === 'bite_book' ? BOOK_DIVE : BAT_DIVE);

/** The landing circle of a leap or a lob (px). */
export function leapRadiusPx(e: Pick<Enemy, 'kind'> & Partial<Pick<Enemy, 'mimic'>>): number {
  return e.mimic ? LEAP_RADIUS_MIMIC_PX : e.kind === 'twin_ooze' ? LEAP_RADIUS_TWIN_PX : e.kind === 'ooze_bit' ? LEAP_RADIUS_BIT_PX : e.kind === 'ink_spirit' ? INK_LOB_RADIUS_PX : LEAP_RADIUS_PX;
}

/** The lane foeTells3d.ts draws for a dive or a crack: from `a` along the move's way, `len` long, square ends. */
function inLane(p: Point, a: Point, m: FoeMove, len: number, half: number): boolean {
  const ahead = (p.x - a.x) * m.dx + (p.y - a.y) * m.dy;
  return ahead >= 0 && ahead <= len && Math.abs((p.x - a.x) * m.dy - (p.y - a.y) * m.dx) <= half;
}

/** True when a player at `p` stands where this blow lands (a dive: on the line it still has to fly). The simulation's bot reads it too. */
export function foeMoveReaches(e: Pick<Enemy, 'kind' | 'x' | 'y'> & Partial<Pick<Enemy, 'mimic'>>, m: FoeMove, p: Point): boolean {
  if (m.kind === 'leap' || m.kind === 'lob') return dist(m, p) <= leapRadiusPx(e);
  if (m.kind === 'dive' || m.kind === 'quake') return inLane(p, e, m, dist(e, m), m.kind === 'dive' ? diveOf(e).half : QUAKE_HIT_PX);
  const d = dist(e, p);
  if (m.kind === 'toll') return d <= TOLL_RADIUS_PX;
  if (m.kind === 'ring') return d > TOLL_RADIUS_PX && d <= TOLL_RING_PX;
  if (d > SWEEP_REACH_PX) return false;
  if (d < 1e-6) return true;
  return ((p.x - e.x) * m.dx + (p.y - e.y) * m.dy) / d >= Math.cos(((SWEEP_ARC_DEG / 2) * Math.PI) / 180) - 1e-9;
}

/** What a landed blow does on top of the kind's own roll: only from FOE_BITE_FROM_LEVEL on, and only when the player had a roll ready and let it come. */
export function foeBitePlus(r: Pick<DungeonRun, 'timeMs' | 'player'>): number {
  const p = r.player;
  if (p.level < FOE_BITE_FROM_LEVEL || !canDodge(p, r.timeMs)) return 0;
  return Math.min(FOE_BITE_MAX, FOE_BITE_PLUS + FOE_BITE_PER_LEVEL * (p.level - FOE_BITE_FROM_LEVEL));
}

export interface FoeMoveHooks {
  /** The whole wind-up of this enemy now (its kind + Parry + the floor's mood), ms. */
  windupMs: number;
  /** The hit lands (armour, skills, ward, the death screen's name). */
  hurt: (raw: number, by: string, enemyId: number) => void;
  /** The usual chase (step.ts). */
  chase: () => void;
}

function start(r: DungeonRun, e: Enemy, kind: FoeMoveKind, grid: NavGrid): FoeMove {
  const p = r.player;
  const d = dist(e, p);
  const dx = d > 1e-6 ? (p.x - e.x) / d : 0;
  const dy = d > 1e-6 ? (p.y - e.y) / d : 1;
  const to = kind === 'dive' ? rayEnd(grid, e, dx, dy, d + diveOf(e).past) : kind === 'quake' ? rayEnd(grid, e, dx, dy, QUAKE_LEN_PX) : p;
  return { kind, dx, dy, x: to.x, y: to.y };
}

/** The blow came down: hit, rolled through (open), or stepped out of (open while the player is near). Returns true when it hurt. */
function land(r: DungeonRun, e: Enemy, m: FoeMove, inside: boolean, rng: Rng, h: FoeMoveHooks): boolean {
  const p = r.player;
  let hit = false;
  if (inside && isDodgeSafe(p, r.timeMs)) {
    r.events.push({ t: 'dodged', enemyId: e.id });
    openFoe(r, e);
  } else if (inside) {
    hit = true;
    h.hurt(elderHit(e, rngInt(rng, ENEMIES[e.kind].hitMin, ENEMIES[e.kind].hitMax)) + foeBitePlus(r), e.mimic ? 'mimic' : e.kind, e.id);
  } else if (dist(e, p) <= MISS_OPEN_NEAR_PX) openFoe(r, e, MISS_OPEN_STAGGER_MS);
  else r.events.push({ t: 'enemy_miss', enemyId: e.id });
  r.events.push({ t: 'foe_land', enemyId: e.id, move: m.kind, x: e.x, y: e.y, dx: m.dx, dy: m.dy, hit });
  return hit;
}

/** Stepped out, but its row is not over: a short breath, then the next one. False = that was the last. */
function again(r: DungeonRun, e: Enemy, m: FoeMove): boolean {
  if ((e.hops ?? 0) >= rowOf(e).length) return false;
  r.events.push({ t: 'foe_land', enemyId: e.id, move: m.kind, x: e.x, y: e.y, dx: m.dx, dy: m.dy, hit: false });
  delete e.move;
  e.hops = (e.hops ?? 0) + 1;
  e.cooldownMs = HOP_REST_MS;
  return true;
}

function done(e: Enemy): void {
  delete e.move;
  delete e.hops;
  e.path = [];
  e.cooldownMs = elderRestMs(e);
}

/** One tick of a plain enemy with a blow of its own (step.ts has handled stagger, sleep and a lost head already). */
export function foeMoveTick(r: DungeonRun, e: Enemy, grid: NavGrid, rng: Rng, h: FoeMoveHooks): void {
  const kind = foeMoveKind(r, e);
  if (!kind) return;
  const p = r.player;
  const m = e.move;

  // The dive itself: small enough steps, one hit in passing.
  if (m && m.leftPx !== undefined) {
    const dive = diveOf(e);
    const run = Math.min(m.leftPx, (dive.speed * TICK) / 1000);
    const from = { x: e.x, y: e.y };
    slide(e, m.dx, m.dy, run, grid);
    // It only HURTS in the drawn lane. A roll still counts just off its ends too: rolling through a near bat ends behind where it started.
    if (!m.hit && (inLane(p, from, m, dist(from, e), dive.half) || (isDodgeSafe(p, r.timeMs) && distToSegment(p, from.x, from.y, e.x, e.y) <= dive.half))) {
      if (!land(r, e, m, true, rng, h)) return done(e); // rolled through: it tumbles down beside you
      if (e.kind === 'bite_book') {
        // The teeth shut on you: it hangs before you, never through you (a tick is longer than a doll is wide).
        Object.assign(e, from);
        slide(e, m.dx, m.dy, Math.max(0, (p.x - from.x) * m.dx + (p.y - from.y) * m.dy - enemyStopPx(r)), grid);
        pushEnemy(r, e, enemyStopPx(r) - dist(e, p), grid);
        return done(e);
      }
      e.move = { ...m, leftPx: m.leftPx - run, hit: true };
    } else e.move = { ...m, leftPx: m.leftPx - run };
    if (e.move.leftPx! > 0.01) return;
    if (!e.move.hit && again(r, e, m)) return;
    if (!e.move.hit) land(r, e, m, false, rng, h);
    return done(e);
  }

  if (m && e.windupMs > 0) {
    if (m.kind === 'leap' && e.windupMs <= LEAP_AIR_MS) {
      // In the air: the rest of the way in equal parts, so a push on the way never makes it miss its spot by a jump.
      const n = Math.max(1, Math.ceil(e.windupMs / TICK));
      const d = dist(e, m);
      if (d > 1e-6) slide(e, (m.x - e.x) / d, (m.y - e.y) / d, d / n, grid);
    }
    e.windupMs = Math.max(0, e.windupMs - TICK);
    if ((m.kind === 'sweep' || m.kind === 'quake') && !m.locked) {
      const d = dist(e, p);
      const aim = d > 1e-6 ? { dx: (p.x - e.x) / d, dy: (p.y - e.y) / d } : { dx: m.dx, dy: m.dy };
      const end = m.kind === 'quake' ? rayEnd(grid, e, aim.dx, aim.dy, QUAKE_LEN_PX) : m;
      e.move = { ...m, ...aim, x: end.x, y: end.y, ...(e.windupMs <= (m.kind === 'quake' ? QUAKE_LOCK_MS : SWEEP_LOCK_MS) ? { locked: true as const } : {}) };
    }
    if (e.windupMs > 0) return;
    if (m.kind === 'dive') {
      e.move = { ...m, leftPx: dist(e, m) };
      r.events.push({ t: 'charge', enemyId: e.id });
      return;
    }
    const inside = foeMoveReaches(e, e.move!, p) && (m.kind !== 'ring' || lineOfSight(grid, e, p)); // the wide ring stops at a wall
    if (!inside && again(r, e, m)) return;
    land(r, e, e.move!, inside, rng, h);
    // It bounces off you: never left standing inside the doll.
    if (m.kind === 'leap') pushEnemy(r, e, enemyStopPx(r) - dist(e, p), grid);
    return done(e);
  }

  // Broken off (a finisher, a lost head), or a wind-up without a blow from a run an older build saved: nothing counts that one down.
  delete e.move;
  e.windupMs = 0;
  e.cooldownMs = Math.max(0, e.cooldownMs - TICK);
  if (e.hops && e.cooldownMs > 0) return; // between two blows of a row it stands still
  const next = e.hops && kind === 'toll' ? 'ring' : kind;
  const range = next === 'ring' ? Infinity : kind === 'lob' ? INK_LOB_RANGE_PX : kind === 'dive' ? diveOf(e).range : e.hops || (kind === 'leap' && !e.mimic) ? LEAP_RANGE_PX : e.mimic ? MIMIC_RANGE_PX : kind === 'quake' ? QUAKE_RANGE_PX : ATTACK_REACH;
  const can = dist(e, p) <= range && (next === 'ring' || lineOfSight(grid, e, p));
  if (e.hops && e.cooldownMs === 0 && !can) return done(e); // you ran out of its row
  if (e.cooldownMs === 0 && can) {
    if (!windupSlotFree(r) || ((kind === 'leap' || kind === 'lob') && !leapSpotFree(r, p))) e.cooldownMs = PACK_WINDUP_WAIT_MS;
    else {
      // A later blow has a wind-up of its own; what Parry or the floor adds to the first counts for it too.
      const ms = e.hops ? rowOf(e)[e.hops - 1]! + Math.max(0, h.windupMs - ENEMIES[e.kind].windupMs) : h.windupMs + (e.kind === 'twin_ooze' ? TWIN_FIRST_PLUS_MS : 0);
      e.move = { ...start(r, e, next, grid), ...(ms !== h.windupMs ? { ms } : {}) };
      e.windupMs = ms;
      e.path = [];
      r.events.push({ t: 'windup', enemyId: e.id, ms: e.windupMs });
      return;
    }
  }
  h.chase();
}
