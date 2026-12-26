// VEIN HEARTS (26 Dec, vault 'Diepte bos mijn crypte' step 3; owner: ore veins that ask a choice). Every big vein of a cave floor (a group of
// VEIN_HEART_MIN or more touching ore nodes of one kind: the lodes, today's seam, a shaft's ore) has a HEART: the node farthest from where you
// came in, with VEIN_HEART_ORE more ore. A trail of colour on the floor leads to it.
//   Heart LAST: you get every node of the vein and the heart.
//   Heart FIRST: quick, but what still stands of the vein crumbles to plain stone (a seam cut short this way pays no bar any more).
// The heart always has a free side (so both ways are open) and never shuts another node of its vein in (so the neat way always works).
// The extra ore comes OUT OF the floor's own: about VEIN_HEART_BUDGET loose ore nodes per heart turn to stone. No new block or item, no saved
// shape: `dig.hearts` is a loose field of the run. Laid last, with its own rng (salt 13000 + depth): nothing else on the floor moves. Pure.

import { CAVE_FIRST_ORE_RADIUS, VEIN_HEART_BUDGET, VEIN_HEART_FROM_DEPTH, VEIN_HEART_MIN, VEIN_HEART_ORE, VEIN_HEART_TRAIL, WALL_LOOSE_KEEP } from '../config.ts';
import { blockAt } from './grid.ts';
import { floorRng } from './layoutCommon.ts';
import type { Loot } from './loot.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import { floorVeins } from './mineTally.ts';
import type { DigState, DungeonMap, DungeonRun } from './run.ts';

/** One big vein and its heart (plain JSON: a saved run keeps it). It goes from the list when its heart breaks. */
export interface VeinHeart {
  kind: MineBlockId;
  cell: number;
  /** Every node of the vein, the heart too, ascending. */
  vein: number[];
  /** Floor cells of the colour trail, the last one beside the heart. */
  trail: number[];
}

type Kinds = readonly (MineBlockId | '')[];

/** Steps over the cells `open` allows, from `from` (-1 = no way), and the cell each was reached from. */
function flood(from: number, cols: number, size: number, open: (cell: number) => boolean): { steps: Int32Array; back: Int32Array } {
  const steps = new Int32Array(size).fill(-1);
  const back = new Int32Array(size).fill(-1);
  steps[from] = 0;
  const queue = [from];
  for (let k = 0; k < queue.length; k++) {
    const cell = queue[k]!;
    for (const n of sides(cell, cols, size)) {
      if (steps[n] !== -1 || !open(n)) continue;
      steps[n] = steps[cell]! + 1;
      back[n] = cell;
      queue.push(n);
    }
  }
  return { steps, back };
}

const sides = (cell: number, cols: number, size: number): number[] =>
  [cell % cols > 0 ? cell - 1 : -1, cell % cols < cols - 1 ? cell + 1 : -1, cell - cols, cell + cols].filter((n) => n >= 0 && n < size);

/** The heart of a vein: its farthest node from `spawn` (in steps past nodes) that has a free side and shuts no other node of the vein in. */
function heartOf(kinds: Kinds, cols: number, spawn: number, vein: readonly number[]): number | null {
  const size = kinds.length;
  const inVein = new Set(vein);
  const far = flood(spawn, cols, size, (c) => kinds[c] !== 'bedrock').steps;
  const free = flood(spawn, cols, size, (c) => kinds[c] === '').steps;
  const order = [...vein].sort((a, b) => far[b]! - far[a]! || a - b);
  for (const cell of order) {
    if (!sides(cell, cols, size).some((n) => free[n]! >= 0)) continue;
    const { steps } = flood(spawn, cols, size, (c) => kinds[c] === '' || (inVein.has(c) && c !== cell));
    if (vein.every((c) => c === cell || steps[c]! >= 0)) return cell;
  }
  return null;
}

/** The last VEIN_HEART_TRAIL floor cells of the shortest free way from `spawn` to the heart. */
function trailTo(kinds: Kinds, cols: number, spawn: number, heart: number): number[] {
  const { steps, back } = flood(spawn, cols, kinds.length, (c) => kinds[c] === '');
  const end = sides(heart, cols, kinds.length).filter((n) => steps[n]! >= 0).sort((a, b) => steps[a]! - steps[b]! || a - b)[0];
  const out: number[] = [];
  for (let c = end ?? -1; c >= 0 && out.length < VEIN_HEART_TRAIL; c = back[c]!) out.unshift(c);
  return out;
}

/** The hearts of a finished floor (no rng). Ore in a wall (wallVein.ts has its own heart) and nodes that hide a find are left out. */
export function planVeinHearts(map: Pick<DungeonMap, 'cols' | 'spawn'>, dig: Pick<DigState, 'kinds' | 'walls' | 'finds' | 'depth'>): VeinHeart[] {
  if (dig.depth < VEIN_HEART_FROM_DEPTH) return [];
  const { cols } = map;
  const s = blockAt(map.spawn);
  const spawn = s.r * cols + s.c;
  const out = new Set((dig.walls ?? []).map((v) => v.trunk[0]!));
  const loose = dig.kinds.map((k, i) => (out.has(i) || dig.finds?.[i] ? '' : k));
  return floorVeins(loose, cols, true).flatMap((vein) => {
    if (vein.length < VEIN_HEART_MIN) return [];
    const cell = heartOf(dig.kinds, cols, spawn, vein);
    return cell === null ? [] : [{ kind: dig.kinds[cell] as MineBlockId, cell, vein, trail: trailTo(dig.kinds, cols, spawn, cell) }];
  });
}

/** A cave floor with its hearts laid in (`on` false = the same plan back; a floor without a big vein gets an empty list, which says that
 *  this visit has them). */
export function withVeinHearts<P extends { map: DungeonMap; dig: DigState }>(plan: P, seed: number, depth: number, on: boolean): P {
  if (!on || !plan.dig.cave) return plan;
  const { map, dig } = plan;
  const hearts = planVeinHearts(map, dig);
  if (hearts.length === 0) return { ...plan, dig: { ...dig, hearts } };
  const { cols } = map;
  const rng = floorRng(seed, 13000 + depth);
  const s = blockAt(map.spawn);
  const kinds = dig.kinds.slice();
  // The ore budget: loose ore (never a big vein, a lode, the seam, ore in a wall, a find or the ore by the spawn), the heart's own kind first.
  const keep = new Set([...hearts.flatMap((h) => h.vein), ...(dig.lodes ?? []).flat(), ...(dig.seam ?? []), ...(dig.walls ?? []).map((v) => v.trunk[0]!)]);
  const pool = kinds.flatMap((k, i) => {
    if (k === '' || keep.has(i) || dig.finds?.[i]) return [];
    const b = getMineBlock(k);
    if (b.filler || b.rare || b.unbreakable || !b.drop) return [];
    return Math.abs((i % cols) - s.c) + Math.abs(Math.floor(i / cols) - s.r) <= CAVE_FIRST_ORE_RADIUS ? [] : [i];
  });
  for (const h of hearts) {
    const n = Math.floor(VEIN_HEART_BUDGET) + (rng() < VEIN_HEART_BUDGET % 1 ? 1 : 0);
    for (let k = 0; k < n && pool.length > WALL_LOOSE_KEEP; k++) {
      const same = pool.filter((i) => kinds[i] === h.kind);
      const from = same.length > 0 ? same : pool;
      const cell = from[Math.floor(rng() * from.length)]!;
      pool.splice(pool.indexOf(cell), 1);
      kinds[cell] = 'stone';
    }
  }
  return { ...plan, dig: { ...dig, kinds, hearts } };
}

/** The big vein whose heart is this cell (null = not a heart, or it is gone). */
export const veinHeartAt = (dig: Pick<DigState, 'hearts'> | undefined | null, cell: number): VeinHeart | null => dig?.hearts?.find((h) => h.cell === cell) ?? null;

/** How many other nodes of the vein would crumble if this heart broke now (0 = not a heart, or the rest is dug). */
export function heartGuarded(dig: Pick<DigState, 'hearts' | 'kinds'> | undefined | null, cell: number): number {
  const h = veinHeartAt(dig, cell);
  return h ? h.vein.filter((c) => c !== cell && dig!.kinds[c] === h.kind).length : 0;
}

/** A node broke (its cell is floor already). A heart gives its extra ore; the nodes of its vein that still stand turn to stone, and then the
 *  vein counts no more: not as a lode, not in the floor's tally, not as today's seam. Writes new arrays, the old ones stay as they were. */
export function veinHeartOnBreak(r: DungeonRun, cell: number, kind: MineBlockId): Loot | null {
  const d = r.dig!;
  const h = veinHeartAt(d, cell);
  if (!h || h.kind !== kind) return null;
  const crumbled = h.vein.filter((c) => c !== cell && d.kinds[c] === kind);
  d.hearts = d.hearts!.filter((x) => x !== h);
  if (crumbled.length > 0) {
    const gone = new Set(crumbled);
    const whole = (cells: readonly number[]): boolean => !cells.some((c) => gone.has(c));
    d.kinds = d.kinds.map((k, i) => (gone.has(i) ? 'stone' : k));
    d.hits = Object.fromEntries(Object.entries(d.hits).filter(([c]) => !gone.has(Number(c))));
    if (d.lodes) d.lodes = d.lodes.filter(whole);
    if (d.tally) d.tally = { ...d.tally, veins: d.tally.veins.filter(whole) };
    if (d.seam && !whole(d.seam)) delete d.seam;
    for (const e of r.enemies) if (e.vein !== undefined && gone.has(e.vein)) delete e.vein; // a beetle on its way to it picks another
  }
  d.rev += 1;
  const item = getMineBlock(kind).drop!.item;
  r.events.push({ t: 'vein_heart', cell, kind, item, qty: VEIN_HEART_ORE, crumbled });
  return { item, qty: VEIN_HEART_ORE };
}
