// ROOM TO READ (25 Dec, fight2 runs): foes stop standing inside each other, so you see who strikes. Pure helpers for step.ts, called once
// per tick after every enemy moved. No rng, no new state: the order of r.enemies decides, so the same run gives the same run.
// - Two foes keep FOE_SPACING_PX between their middles; around one that winds up FOE_STRIKER_SPACING_PX: the others make room for the blow.
// - The striker itself never shifts (its circle, cone or line must not slide while you read it), nor do the king, a sentinel, a sleeper
//   or a skeleton at its head. Something in the air (a leap, a dive, a charging ram) passes over: it neither gives way nor pushes.
// - A foe slides at most FOE_SPREAD_MAX_PX a tick, along walls, never closer to the player than it may walk. It flows round the ring.
// - Two leaps never aim at one spot at once (leapSpotFree): the second slime waits its turn, so every circle on the floor is its own.

import { DUNGEON_BLOCK, ENEMY_CHASE_RANGE, FOE_SPACING_PX, FOE_SPREAD_MAX_PX, FOE_STRIKER_SPACING_PX, LEAP_AIR_MS } from '../config.ts';
import { lineOfSight, type NavGrid } from '../nav.ts';
import type { Point } from '../types.ts';
import { isFoe, slide } from './combat.ts';
import { enemyStopPx } from './fight2.ts';
import { packAsleep } from './fight2Packs.ts';
import type { DungeonRun, Enemy } from './run.ts';

const PASSES = 3;
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** In the air or running: it passes the others. */
function passes(e: Enemy): boolean {
  if (e.charge || e.move?.leftPx !== undefined) return true;
  return e.move?.kind === 'leap' && e.windupMs > 0 && e.windupMs <= LEAP_AIR_MS;
}

/** It keeps its place; the others go round it. */
function stands(r: DungeonRun, e: Enemy): boolean {
  if (e.windupMs > 0 || e.hops || e.kind === 'bone_king' || e.kind === 'laser_sentinel' || e.head) return true;
  if (r.life && e.kind === 'bat' && !e.awake) return true;
  return packAsleep(r, e);
}

/** The room two foes keep between their middles now (px). */
export function foeGapPx(a: Pick<Enemy, 'windupMs'>, b: Pick<Enemy, 'windupMs'>): number {
  return a.windupMs > 0 || b.windupMs > 0 ? FOE_STRIKER_SPACING_PX : FOE_SPACING_PX;
}

/** After the enemies' ticks: whoever stands too close to another gives way (fight2 runs only). */
export function spreadFoes(r: DungeonRun, grid: NavGrid): void {
  if (!r.fight2) return;
  const p = r.player;
  const foes = r.enemies.filter((e) => isFoe(e) && !passes(e) && dist(e, p) <= ENEMY_CHASE_RANGE + DUNGEON_BLOCK);
  if (foes.length < 2) return;
  const still = foes.map((e) => stands(r, e));
  const left = foes.map(() => FOE_SPREAD_MAX_PX);
  const stop = enemyStopPx(r);
  const give = (i: number, dx: number, dy: number, px: number): void => {
    const e = foes[i]!;
    const len = Math.min(px, left[i]!);
    if (len < 0.01) return;
    left[i]! -= len;
    // Never pushed in on the player: the part of the way towards the doll goes sideways round it instead.
    const d = dist(e, p);
    if (d > 1e-6) {
      const ox = (e.x - p.x) / d;
      const oy = (e.y - p.y) / d;
      const out = dx * ox + dy * oy;
      if (out < 0 && d + out * len < stop) {
        const side = dx * -oy + dy * ox >= 0 ? 1 : -1;
        dx = -oy * side;
        dy = ox * side;
      }
    }
    const was = { x: e.x, y: e.y };
    slide(e, dx, dy, len, grid);
    // Along a wall the slide can still end nearer the doll than it may walk: then it stays, a bit too close to the other.
    if (dist(e, p) < Math.min(stop, d) - 0.01) Object.assign(e, was);
    if (e.path.length > 0 && !lineOfSight(grid, e, e.path[0]!)) e.path = []; // shoved round a corner: it looks for a new way
  };
  for (let n = 0; n < PASSES; n++) {
    let moved = false;
    for (let i = 0; i < foes.length; i++) {
      for (let j = i + 1; j < foes.length; j++) {
        if (still[i] && still[j]) continue;
        const a = foes[i]!;
        const b = foes[j]!;
        const d = dist(a, b);
        const short = foeGapPx(a, b) - d;
        if (short <= 0.01) continue;
        // On one point: across the line to the player, so they part to both sides of the doll's view.
        const pd = dist(a, p);
        const dx = d > 1e-6 ? (b.x - a.x) / d : pd > 1e-6 ? -(a.y - p.y) / pd : 1;
        const dy = d > 1e-6 ? (b.y - a.y) / d : pd > 1e-6 ? (a.x - p.x) / pd : 0;
        if (!still[i]) give(i, -dx, -dy, still[j] ? short : short / 2);
        if (!still[j]) give(j, dx, dy, still[i] ? short : short / 2);
        moved = true;
      }
    }
    if (!moved) return;
  }
}

/** May a leap (or a blot of ink) aim at `at` now? Not while another leap comes down within FOE_SPACING_PX of it. */
export function leapSpotFree(r: Pick<DungeonRun, 'enemies'>, at: Point): boolean {
  return !r.enemies.some((e) => (e.move?.kind === 'leap' || e.move?.kind === 'lob') && e.windupMs > 0 && dist(e.move, at) < FOE_SPACING_PX);
}
