// RT5 PUZZLE POCKET (docs/ROADMAP.md BIG-MINE-1, docs/RESEARCH-RETURN-D2D7-7DEC.md RT5, NOTES BIG-MINE-1 RT5 PUZZLE POCKET). On a cave
// depth from MINE_POCKET_FROM_DEPTH to DIG_DEPTH_MAX, with the seeded MINE_POCKET_CHANCE, one 5 x 5 open nook of the caves gets a
// miners' chest in its middle and MINE_POCKET_LANTERNS cold lanterns two blocks out (north, east, south, west: the ring order). The
// rule is the Lantern Hollow's (mineHollow.ts): a tap flips a lantern and its two ring neighbours; all lit = the chest opens and pays
// MINE_POCKET_CHEST (sure, items only). Placed AFTER the floor is made, with its own rng (salt 8000 + depth): no ore, rare, find, mob,
// hazard or the ladder moves; the nook is cleared out of open floor, plain rock (stone, dirt, clay) and the bedrock between the caves,
// touching the floor the spawn reaches (often a little room cut into the cave wall), and every floor cell reached before is still reached after (checked), so a pocket never shuts a way. Pure: seed passed in.

import { DIG_DEPTH_MAX, MINE_POCKET_CHANCE, MINE_POCKET_FROM_DEPTH, MINE_POCKET_LANTERNS, MINE_POCKET_SPAWN_CLEAR } from '../config.ts';
import { blockAt } from './grid.ts';
import { floorRng } from './layoutCommon.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import { ringStart, type MineHollow } from './mineHollow.ts';
import type { DigState, DungeonBlock, DungeonMap, Enemy } from './run.ts';

/** The ring round the chest, in ring order (a tap flips the one before and after, wrapping). */
const RING: readonly (readonly [number, number])[] = [
  [0, -2],
  [2, 0],
  [0, 2],
  [-2, 0],
];
const N4: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** True for a depth that may hold a pocket (the hollow floor never: it is the big one). */
export const pocketDepth = (depth: number): boolean => depth >= MINE_POCKET_FROM_DEPTH && depth <= DIG_DEPTH_MAX;

/** The floor cells 4-connected to `from` (`blocks` 'floor' only). */
function reachable(blocks: readonly DungeonBlock[], cols: number, rows: number, from: number): Uint8Array {
  const seen = new Uint8Array(blocks.length);
  if (blocks[from] !== 'floor') return seen;
  const queue = [from];
  seen[from] = 1;
  while (queue.length > 0) {
    const cell = queue.pop()!;
    const c = cell % cols;
    const r = (cell - c) / cols;
    for (const [dc, dr] of N4) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const j = nr * cols + nc;
      if (!seen[j] && blocks[j] === 'floor') {
        seen[j] = 1;
        queue.push(j);
      }
    }
  }
  return seen;
}

/** A pocket's plan: the chest, the ring (ring order), its start, and the plain rock cells the nook clears to floor. */
export interface PocketPlan {
  chest: number;
  lanterns: number[];
  lit: boolean[];
  cleared: number[];
}

/** Where the pocket of a floor goes, or null: not a pocket depth, the roll missed, or no nook. The 5 x 5 nook is open floor and PLAIN
 *  ROCK or BEDROCK only (stone, dirt, clay without a find; never ore, a rare, the ladder, a hazard or a mob); that rock is cleared. The
 *  nook must touch the floor the spawn reaches, and every floor cell reached before is still reached after (nothing is ever shut off). */
export function planPocket(
  seed: number,
  depth: number,
  map: Pick<DungeonMap, 'cols' | 'rows' | 'blocks' | 'spawn' | 'exit'>,
  dig: Pick<DigState, 'kinds' | 'hazards' | 'finds' | 'ladder'>,
  enemies: readonly Pick<Enemy, 'x' | 'y'>[],
  on: boolean = true,
): PocketPlan | null {
  if (!on || !pocketDepth(depth)) return null;
  const rng = floorRng(seed, 8000 + depth);
  if (rng() >= MINE_POCKET_CHANCE) return null;
  const { cols, rows, blocks } = map;
  const at = (c: number, r: number): number => r * cols + c;
  const spawn = blockAt(map.spawn);
  const busy = new Set<number>();
  for (const h of dig.hazards) busy.add(at(h.c, h.r));
  for (const e of enemies) {
    const b = blockAt(e);
    busy.add(at(b.c, b.r));
  }
  if (dig.ladder != null) busy.add(dig.ladder);
  const usable = (i: number): boolean => {
    if (busy.has(i) || dig.finds?.[i]) return false;
    const k = dig.kinds[i];
    if (k === undefined) return false;
    if (k === '') return blocks[i] === 'floor';
    return k === 'bedrock' || (getMineBlock(k).filler === true && !getMineBlock(k).hard);
  };
  const from = at(spawn.c, spawn.r);
  const before = reachable(blocks, cols, rows, from);
  const spots: number[] = [];
  for (let r = 3; r < rows - 3; r++) {
    for (let c = 3; c < cols - 3; c++) {
      if (Math.abs(c - spawn.c) + Math.abs(r - spawn.r) < MINE_POCKET_SPAWN_CLEAR) continue;
      if (Math.max(Math.abs(c - map.exit.c), Math.abs(r - map.exit.r)) <= 3) continue; // the ladder rock keeps its sides
      let all = true;
      let touches = false;
      for (let dr = -2; dr <= 2 && all; dr++) {
        for (let dc = -2; dc <= 2 && all; dc++) {
          const i = at(c + dc, r + dr);
          all = usable(i);
          if (before[i]) touches = true;
        }
      }
      if (all && touches) spots.push(at(c, r));
    }
  }
  const lit = ringStart(MINE_POCKET_LANTERNS, rng);
  // A seeded order; the first spot that shuts nothing off wins.
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [spots[i], spots[j]] = [spots[j]!, spots[i]!];
  }
  for (const chest of spots) {
    const c = chest % cols;
    const r = (chest - c) / cols;
    const lanterns = RING.slice(0, MINE_POCKET_LANTERNS).map(([dc, dr]) => at(c + dc, r + dr));
    const ring = new Set([chest, ...lanterns]);
    const next = blocks.slice();
    const cleared: number[] = [];
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const i = at(c + dc, r + dr);
        if (ring.has(i)) next[i] = 'wall';
        else {
          if (dig.kinds[i] !== '') cleared.push(i);
          next[i] = 'floor';
        }
      }
    }
    const after = reachable(next, cols, rows, from);
    let ok = true;
    for (let i = 0; i < blocks.length && ok; i++) if (before[i] && !ring.has(i) && !after[i]) ok = false;
    // The chest and every lantern can be reached (an open side next to each).
    for (const cell of ring) {
      if (!ok) break;
      const cc = cell % cols;
      const rr = (cell - cc) / cols;
      ok = N4.some(([dx, dy]) => after[at(cc + dx, rr + dy)] === 1);
    }
    if (ok) return { chest, lanterns, lit, cleared };
  }
  return null;
}

/** A cave floor with its pocket laid in (a new map and dig; the same plan back when there is none). */
export function withPocket<P extends { map: DungeonMap; dig: DigState; enemies: readonly Pick<Enemy, 'x' | 'y'>[] }>(plan: P, seed: number, depth: number, on = true): P {
  const pk = planPocket(seed, depth, plan.map, plan.dig, plan.enemies, on);
  if (!pk) return plan;
  const kinds: (MineBlockId | '')[] = plan.dig.kinds.slice();
  const blocks: DungeonBlock[] = plan.map.blocks.slice();
  kinds[pk.chest] = 'hollow_chest';
  pk.lanterns.forEach((cell, i) => {
    kinds[cell] = pk.lit[i] ? 'lantern_lit' : 'lantern_dark';
  });
  for (const cell of [pk.chest, ...pk.lanterns]) blocks[cell] = 'wall';
  for (const cell of pk.cleared) {
    kinds[cell] = '';
    blocks[cell] = 'floor';
  }
  const hollow: MineHollow = { lanterns: pk.lanterns, chest: pk.chest, note: 0, pocket: true };
  return { ...plan, map: { ...plan.map, blocks }, dig: { ...plan.dig, kinds, hollow } };
}
