// C5 CRYPT RUNE GATE (docs/PLAN-DEPTH-14DEC.md C5; Pixel Worlds' nether keys as a pattern, our own look). Pure rules; run.ts places
// floor 1's keys, step.ts the next floors' and ticks the pick-up.
// - Only a crypt LIFE run started with runes (run.runes; missing = none, older runs play as before). A floor with a way deeper holds
//   RUNE_KEYS_PER_FLOOR keys, one per main room (never the spawn room or the Bone King's arena); the last floor holds none.
// - Walking within RUNE_PICK_PX of a key takes it (no tap, no item: it only counts). While keys are missing the stairs offer no 'deeper'
//   (exitChoices); LEAVE is never sealed, so nobody is ever trapped.
// - NEVER UNSOLVABLE: a key lies only on a floor block reachable from the spawn on the nav grid, off every chest, prop, enemy, breakable,
//   the shrine and every trap block, at least RUNE_SPAWN_SAFE_BLOCKS from the spawn and more than one block from the stairs. need = the
//   keys actually placed (a floor with no room for a key has no gate).
// - Placement uses its own rng (floorRng(seed ^ SALT, 8000 + floor)): the layout's, fight's, breakables', shrine's and traps' rolls stay.

import { DUNGEON_BLOCK, RUNE_KEYS_PER_FLOOR, RUNE_PICK_PX, RUNE_SPAWN_SAFE_BLOCKS } from '../config.ts';
import { findPath } from '../nav.ts';
import type { Point, Rng } from '../types.ts';
import { dungeonNavGrid } from './grid.ts';
import { floorRng, type FloorPlan } from './layoutCommon.ts';
import type { DungeonRun, SmashState } from './run.ts';
import type { ShrineState } from './shrine.ts';
import { trapCells, type TrapState } from './traps.ts';

const U = DUNGEON_BLOCK;
/** The rune keys' own rng salt. */
const SALT = 0x52e6a;

/** One rune key on the floor (world px, the middle of its block). */
export interface RuneKey {
  id: number;
  x: number;
  y: number;
}

/** This floor's rune keys: the ones still lying there, how many the stairs need and how many were taken. */
export interface RuneState {
  floor: number;
  items: RuneKey[];
  need: number;
  got: number;
}

/** What else lies on the floor (a key never goes there). */
export interface RuneAvoid {
  smash?: SmashState;
  shrine?: ShrineState;
  traps?: TrapState;
}

/**
 * The floor's rune keys; need 0 = this floor has no gate (the last floor, or no room for a key). Pure: the same plan, things to avoid
 * and rng give the same keys.
 */
export function planRunes(plan: FloorPlan, avoid: RuneAvoid, floor: number, maxFloors: number, rng: Rng): RuneState {
  if (floor >= maxFloors) return { floor, items: [], need: 0, got: 0 };
  const map = plan.map;
  const cols = map.cols;
  const key = (c: number, r: number): number => r * cols + c;
  const cellOf = (p: Point): number => key(Math.floor(p.x / U), Math.floor(p.y / U));
  const isFloor = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < cols && r < map.rows && map.blocks[key(c, r)] === 'floor';
  const inRect = (c: number, r: number, rc: { x: number; y: number; w: number; h: number }): boolean => c >= rc.x && c < rc.x + rc.w && r >= rc.y && r < rc.y + rc.h;
  const taken = new Set<number>();
  for (const d of map.decor ?? []) taken.add(key(d.c, d.r));
  for (const b of map.chestBlocks ?? []) taken.add(key(b.c, b.r));
  for (const ch of plan.chests) taken.add(cellOf(ch));
  for (const e of plan.enemies) taken.add(cellOf(e));
  for (const b of avoid.smash?.items ?? []) taken.add(cellOf(b));
  if (avoid.shrine) taken.add(cellOf(avoid.shrine));
  for (const t of avoid.traps?.items ?? []) {
    taken.add(key(t.c, t.r));
    for (const x of trapCells(t)) taken.add(key(x.c, x.r));
  }
  const spawn = { c: Math.floor(map.spawn.x / U), r: Math.floor(map.spawn.y / U) };
  const cheb = (c: number, r: number, o: { c: number; r: number }): number => Math.max(Math.abs(c - o.c), Math.abs(r - o.r));
  const grid = dungeonNavGrid(map);
  // Rooms a key never lies in: the spawn room and the arena (the arena theme, or a room holding the king).
  const rooms = map.rooms
    .map((rc, i) => ({ rc, i }))
    .filter(({ rc, i }) => i !== 0 && map.roomInfo?.[i]?.theme !== 'arena' && !plan.enemies.some((e) => e.kind === 'bone_king' && inRect(Math.floor(e.x / U), Math.floor(e.y / U), rc)));
  // The room order: a Fisher-Yates shuffle with the keys' own rng.
  for (let i = rooms.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rooms[i], rooms[j]] = [rooms[j]!, rooms[i]!];
  }
  const items: RuneKey[] = [];
  for (const { rc } of rooms) {
    if (items.length >= RUNE_KEYS_PER_FLOOR) break;
    const cands: { c: number; r: number }[] = [];
    for (let r = rc.y; r < rc.y + rc.h; r++) {
      for (let c = rc.x; c < rc.x + rc.w; c++) {
        if (!isFloor(c, r) || taken.has(key(c, r))) continue;
        if (cheb(c, r, spawn) < RUNE_SPAWN_SAFE_BLOCKS || cheb(c, r, map.exit) <= 1) continue;
        cands.push({ c, r });
      }
    }
    while (cands.length > 0) {
      const at = cands.splice(Math.floor(rng() * cands.length), 1)[0]!;
      const p = { x: (at.c + 0.5) * U, y: (at.r + 0.5) * U };
      if (!findPath(grid, map.spawn, p)) continue; // never a key the player cannot walk to
      items.push({ id: items.length + 1, ...p });
      taken.add(key(at.c, at.r));
      break;
    }
  }
  return { floor, items, need: items.length, got: 0 };
}

/** The rune keys of floor `floor` of a run (its own rng from the run seed and the floor; run.ts / step.ts call this). */
export function floorRunes(seed: number, floor: number, maxFloors: number, plan: FloorPlan, avoid: RuneAvoid): RuneState {
  return planRunes(plan, avoid, floor, maxFloors, floorRng((seed ^ SALT) >>> 0, 8000 + floor));
}

/** A floor without a gate (BIG-CRYPT-1: every floor but the run's rune gate floor). */
export function noRunes(floor: number): RuneState {
  return { floor, items: [], need: 0, got: 0 };
}

/** True while this floor's stairs down are sealed (keys missing). No runes on this floor = never sealed. */
export function runesSealed(r: Pick<DungeonRun, 'runes' | 'floor'>): boolean {
  const s = r.runes;
  return !!s && s.floor === r.floor && s.got < s.need;
}

/** One tick: every key within RUNE_PICK_PX of the player is taken (event 'rune'; the last one also 'runes_done'). */
export function runeTick(r: DungeonRun): void {
  const s = r.runes;
  if (!s || s.floor !== r.floor || s.items.length === 0) return;
  const p = r.player;
  const near = s.items.filter((k) => Math.hypot(k.x - p.x, k.y - p.y) <= RUNE_PICK_PX);
  if (near.length === 0) return;
  let got = s.got;
  for (const k of near) {
    got += 1;
    r.events.push({ t: 'rune', id: k.id, x: k.x, y: k.y, got, need: s.need });
  }
  r.runes = { ...s, items: s.items.filter((k) => !near.includes(k)), got }; // a new object: the run before this step keeps its own
  if (got >= s.need) r.events.push({ t: 'runes_done' });
}

/** The run HUD's short count ('runes 1/3'), or '' when this floor has no gate. */
export function runeLabel(r: Pick<DungeonRun, 'runes' | 'floor'>): string {
  const s = r.runes;
  return s && s.floor === r.floor && s.need > 0 ? `runes ${s.got}/${s.need}` : '';
}
