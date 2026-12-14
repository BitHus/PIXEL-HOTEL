// JOYS D5 (IDEAS-14DEC A5): the adopted cat in the tavern hops on an EMPTY stool, stays a while and hops down; a guest (or you) taking
// the stool sends her down at once. Pure: the clock, the rng, who sits where and the walking path are passed in. Look only: nothing is
// saved and no rule of the tavern reads it (the stool stays free for guests).
import { CAT_JUMP_MS, CAT_STOOL_PET_MS, CAT_STOOL_REACH_PX, CAT_STOOL_SPEED, CAT_STOOL_STAY_MS, CAT_STOOL_WAIT_MS } from './config.ts';
import { getFurnitureType } from './furniture.ts';
import { rngInt, rngPick } from './rng.ts';
import { seatSpots } from './seats.ts';
import type { FurnitureItem, Point, Rng } from './types.ts';

export interface CatStool {
  uid: number;
  index: number;
  typeId: string;
  /** The seat point (world px). */
  x: number;
  y: number;
}

/** The stools of a room: placed one-seat pieces drawn as a stool that you sit on. */
export function catStools(items: readonly FurnitureItem[], roomId: number): CatStool[] {
  const out: CatStool[] = [];
  for (const item of items) {
    if (item.roomId !== roomId || item.onItemUid !== null) continue;
    const type = getFurnitureType(item.typeId);
    if (type.icon?.shape !== 'stool' || type.seats.length !== 1 || type.seats[0]!.pose !== 'sit') continue;
    const s = seatSpots(item, type)[0]!;
    out.push({ uid: item.uid, index: s.index, typeId: item.typeId, x: s.x, y: s.y });
  }
  return out;
}

export type CatPerch =
  | { phase: 'floor'; nextAt: number }
  | { phase: 'go'; stool: CatStool; path: Point[] }
  | { phase: 'jump'; stool: CatStool; from: Point; t0: number }
  | { phase: 'up'; stool: CatStool; from: Point; until: number }
  | { phase: 'down'; stool: CatStool; from: Point; t0: number };

export interface CatPerchInput {
  nowMs: number;
  dtMs: number;
  rng: Rng;
  stools: readonly CatStool[];
  /** A guest has this seat (or walks to it), or you sit on it. */
  taken(s: CatStool): boolean;
  /** The walk from `from` toward the stool (ends on the free floor beside it), or null. */
  approach(from: Point, s: CatStool): Point[] | null;
}

export interface CatPerchStep {
  perch: CatPerch;
  /** Where the cat is on the floor plan (world px). */
  x: number;
  y: number;
  /** 0 = on the floor, 1 = on the seat; hopFrac adds the arc of a hop on top (0 outside a hop). */
  lift: number;
  arc: number;
  moving: boolean;
}

export const spawnPerch = (nowMs: number, rng: Rng): CatPerch => ({ phase: 'floor', nextAt: nowMs + rngInt(rng, ...CAT_STOOL_WAIT_MS) });

const rest = (nowMs: number, rng: Rng): CatPerch => spawnPerch(nowMs, rng);

/** One step. `cat` = where the cat stands now; on the floor the step leaves her to her own brain (pet.ts). */
export function stepCatPerch(perch: CatPerch, cat: Point, i: CatPerchInput): CatPerchStep {
  const floor = (p: CatPerch, at: Point = cat, moving = false): CatPerchStep => ({ perch: p, x: at.x, y: at.y, lift: 0, arc: 0, moving });
  if (perch.phase === 'floor') {
    if (i.nowMs < perch.nextAt) return floor(perch);
    const free = i.stools.filter((s) => !i.taken(s));
    if (free.length === 0) return floor(rest(i.nowMs, i.rng));
    const stool = rngPick(i.rng, free);
    const path = i.approach(cat, stool);
    const end = path?.[path.length - 1];
    if (!path || !end || Math.hypot(end.x - stool.x, end.y - stool.y) > CAT_STOOL_REACH_PX) return floor(rest(i.nowMs, i.rng));
    return floor({ phase: 'go', stool, path: path.slice(1) }, cat, true);
  }
  const stool = i.stools.find((s) => s.uid === perch.stool.uid && s.index === perch.stool.index);
  const free = stool !== undefined && !i.taken(stool);
  if (perch.phase === 'go') {
    if (!free) return floor(rest(i.nowMs, i.rng));
    let { x, y } = cat;
    let left = (i.dtMs / 1000) * CAT_STOOL_SPEED;
    const path = [...perch.path];
    while (left > 0 && path.length > 0) {
      const p = path[0]!;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d <= left) {
        ({ x, y } = p);
        left -= d;
        path.shift();
      } else {
        x += ((p.x - x) / d) * left;
        y += ((p.y - y) / d) * left;
        left = 0;
      }
    }
    if (path.length === 0) return floor({ phase: 'jump', stool, from: { x, y }, t0: i.nowMs }, { x, y });
    return floor({ phase: 'go', stool, path }, { x, y }, true);
  }
  // In the air or up: a stool that was picked up or moved away drops her where she came from.
  if (!stool) return floor(rest(i.nowMs, i.rng), perch.from);
  if (perch.phase === 'up') {
    if (!free || i.nowMs >= perch.until) return { perch: { phase: 'down', stool, from: perch.from, t0: i.nowMs }, x: stool.x, y: stool.y, lift: 1, arc: 0, moving: false };
    return { perch, x: stool.x, y: stool.y, lift: 1, arc: 0, moving: false };
  }
  const k = Math.min(1, Math.max(0, (i.nowMs - perch.t0) / CAT_JUMP_MS));
  const up = perch.phase === 'jump' ? k : 1 - k;
  const at = { x: perch.from.x + (stool.x - perch.from.x) * up, y: perch.from.y + (stool.y - perch.from.y) * up };
  const arc = Math.sin(k * Math.PI);
  if (k < 1) return { perch, x: at.x, y: at.y, lift: up, arc, moving: false };
  if (perch.phase === 'down') return floor(rest(i.nowMs, i.rng), perch.from);
  return { perch: { phase: 'up', stool, from: perch.from, until: i.nowMs + rngInt(i.rng, ...CAT_STOOL_STAY_MS) }, x: stool.x, y: stool.y, lift: 1, arc: 0, moving: false };
}

/** A pet: on the stool she stays a while longer. */
export function petPerch(perch: CatPerch, nowMs: number): CatPerch {
  return perch.phase === 'up' ? { ...perch, until: Math.max(perch.until, nowMs + CAT_STOOL_PET_MS) } : perch;
}
