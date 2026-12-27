// BIG-MINE-1 THE LANTERN HOLLOW (docs/ROADMAP.md BIG-MINE-1, NOTES BIG-MINE-1). A cave visit started with MINE_HOLLOW_ENABLED has ONE
// floor past the last depth (DIG_DEPTH_MAX): an old miners' rest. A round chamber in the bedrock, no mobs, no cave-ins, no ore; a ring of
// cold lanterns (MINE_HOLLOW_LANTERNS, one count per visit) round the miners' chest, and the ladder home under a clod at the north edge.
// THE PUZZLE (lights-out on a ring): a tap on a lantern flips it AND its two ring neighbours. A ring whose size is not a multiple of 3 can
// always be solved; the start is made by flipping from all-lit, so it is never already solved. When every lantern burns the chest opens
// (MINE_HOLLOW_CHEST_HITS hits) and pays MINE_HOLLOW_CHEST: sure, items only, never gems or gold. Pure: the seed is passed in.

import { CAVE_COLS, CAVE_ROWS, DIG_DEPTH_MAX, MINE_HOLLOW_CHEST, MINE_HOLLOW_LANTERNS, MINE_HOLLOW_RADIUS, MINE_POCKET_CHEST } from '../config.ts';
import { blockCenter } from './grid.ts';
import { floorRng } from './layoutCommon.ts';
import type { MineBlockId } from './mineBlocks.ts';
import type { CavePlan } from './caveGen.ts';
import type { DigState, DungeonBlock, DungeonMap } from './run.ts';

export interface MineHollow {
  /** The lantern cells in ring order (a tap flips a lantern and the ones before and after it, wrapping round). */
  lanterns: number[];
  /** The chest's cell (the middle of the chamber). */
  chest: number;
  /** Which miners' note greets the player (client words; 0 .. HOLLOW_NOTES - 1). */
  note: number;
  /** Every lantern burned once: the chest is open (it stays open). */
  open?: true;
  /** RT5 PUZZLE POCKET (minePocket.ts): this ring is a small nook on an ordinary cave depth, not the hollow floor (its own chest). */
  pocket?: true;
  /** RT5: a lantern of this ring was tapped (the pocket's HUD count shows only from then on). */
  touched?: true;
}

/** How many flavour notes the client has (the seed picks one). */
export const HOLLOW_NOTES = 4;

/** True for the floor past the last depth. */
export const isHollowDepth = (depth: number): boolean => depth > DIG_DEPTH_MAX;

/** Flips lantern i and its two ring neighbours (a new list). */
export function ringFlip(lit: readonly boolean[], i: number): boolean[] {
  const n = lit.length;
  const out = lit.slice();
  for (const k of [i - 1, i, i + 1]) {
    const j = ((k % n) + n) % n;
    out[j] = !out[j];
  }
  return out;
}

/** The fewest taps that light every lantern (ring indexes), or null when none does (a ring of 3k). Brute force: n <= 12. */
export function ringSolve(lit: readonly boolean[]): number[] | null {
  const n = lit.length;
  let best: number[] | null = null;
  for (let mask = 0; mask < 1 << n; mask++) {
    let s = lit.slice();
    const taps: number[] = [];
    for (let i = 0; i < n; i++) {
      if (!(mask & (1 << i))) continue;
      s = ringFlip(s, i);
      taps.push(i);
    }
    if (s.every(Boolean) && (best === null || taps.length < best.length)) best = taps;
  }
  return best;
}

/** A ring's start (n lanterns, n not a multiple of 3): from all-lit, flip max(2, n / 2) different lanterns; never already solved. */
export function ringStart(n: number, rng: () => number): boolean[] {
  let lit: boolean[] = Array.from({ length: n }, () => true);
  const flips = Math.max(2, Math.floor(n / 2));
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  for (let i = 0; i < flips; i++) lit = ringFlip(lit, order[i]!);
  if (lit.every(Boolean)) lit = ringFlip(lit, order[0]!);
  return lit;
}

/** The lit state of the ring now (from the cell kinds). */
export function hollowLit(dig: Pick<DigState, 'kinds' | 'hollow'>): boolean[] {
  return (dig.hollow?.lanterns ?? []).map((cell) => dig.kinds[cell] === 'lantern_lit');
}

/** The lantern count line for the HUD: 'lanterns 3/5' ('dig the chest' once solved; null = not the hollow). */
export function hollowLabel(dig: Pick<DigState, 'kinds' | 'hollow'> | undefined): string | null {
  if (!dig?.hollow) return null;
  // RT5: a pocket stays a surprise until a lantern is tapped, and gives the HUD back (the tally) once its chest is taken.
  if (dig.hollow.pocket && (!dig.hollow.touched || dig.kinds[dig.hollow.chest] === '')) return null;
  if (dig.hollow.open) return dig.kinds[dig.hollow.chest] === '' ? 'chest empty' : 'dig the chest';
  const lit = hollowLit(dig);
  return `lanterns ${lit.filter(Boolean).length}/${lit.length}`;
}

/** A tap on a hollow lantern: the new kinds (flipped ring), lit count, and whether the chest opened now. Null = not a lantern. */
export function hollowTap(dig: Pick<DigState, 'kinds' | 'hollow'>, cell: number): { kinds: (MineBlockId | '')[]; hollow: MineHollow; lit: number; total: number; opened: boolean } | null {
  const h = dig.hollow;
  if (!h) return null;
  const i = h.lanterns.indexOf(cell);
  if (i < 0) return null;
  const lit = ringFlip(hollowLit(dig), i);
  const kinds = dig.kinds.slice();
  h.lanterns.forEach((c, k) => {
    kinds[c] = lit[k] ? 'lantern_lit' : 'lantern_dark';
  });
  const all = lit.every(Boolean);
  const opened = all && !h.open;
  const touched = h.pocket ? { touched: true as const } : {};
  return { kinds, hollow: all || h.open ? { ...h, ...touched, open: true } : { ...h, ...touched }, lit: lit.filter(Boolean).length, total: lit.length, opened };
}

/** The sure contents of the hollow's chest, or of a puzzle pocket's chest (a copy). */
export const hollowChest = (pocket = false): { item: string; qty: number }[] => (pocket ? MINE_POCKET_CHEST : MINE_HOLLOW_CHEST).map((l) => ({ item: l.item, qty: l.qty }));

/** The hollow floor of a seed (same seed = same hollow): a disc of floor in bedrock, the ring, the chest, the ladder clod. */
export function generateHollow(seed: number, depth: number = DIG_DEPTH_MAX + 1): CavePlan {
  const cols = CAVE_COLS;
  const rows = CAVE_ROWS;
  const rng = floorRng(seed, 7000 + depth);
  const cx = Math.floor(cols / 2);
  const cz = Math.floor(rows / 2);
  const R = MINE_HOLLOW_RADIUS;
  const at = (c: number, r: number): number => r * cols + c;
  const kinds: (MineBlockId | '')[] = Array.from({ length: cols * rows }, () => 'bedrock' as MineBlockId);
  const cells: number[] = [];
  for (let r = cz - R; r <= cz + R; r++) {
    for (let c = cx - R; c <= cx + R; c++) {
      const dx = c - cx;
      const dz = r - cz;
      if (dx * dx + dz * dz > R * R + R) continue; // a round disc (the + R softens the flat edges)
      kinds[at(c, r)] = '';
      cells.push(at(c, r));
    }
  }
  // The ring: evenly round the chest at 3.5 blocks, a random turn; every lantern its own cell.
  const n = MINE_HOLLOW_LANTERNS[Math.floor(rng() * MINE_HOLLOW_LANTERNS.length)]!;
  const turn = rng() * Math.PI * 2;
  const lanterns: number[] = [];
  for (let k = 0; lanterns.length < n && k < n * 4; k++) {
    const a = turn + (lanterns.length / n) * Math.PI * 2 + Math.floor(k / n) * 0.2;
    const cell = at(cx + Math.round(Math.cos(a) * 3.5), cz + Math.round(Math.sin(a) * 3.5));
    if (!lanterns.includes(cell)) lanterns.push(cell);
  }
  const chest = at(cx, cz);
  const lit = ringStart(lanterns.length, rng);
  lanterns.forEach((c, i) => {
    kinds[c] = lit[i] ? 'lantern_lit' : 'lantern_dark';
  });
  kinds[chest] = 'hollow_chest';
  // The spawn at the south edge, the ladder clod at the north edge (the way home).
  const spawn = at(cx, cz + R - 1);
  const ladder = at(cx, cz - R + 1);
  kinds[ladder] = 'dirt';
  const blocks: DungeonBlock[] = kinds.map((k) => (k === '' ? 'floor' : 'wall'));
  const rect = { x: cx - R, y: cz - R, w: 2 * R + 1, h: 2 * R + 1 };
  const map: DungeonMap = {
    seed,
    n: depth,
    round: 1,
    cols,
    rows,
    blocks,
    rooms: [rect],
    caveTypes: ['entry'],
    spawn: blockCenter(spawn % cols, Math.floor(spawn / cols)),
    exit: { c: ladder % cols, r: Math.floor(ladder / cols) },
    dig: true,
    cave: true,
  };
  const hollow: MineHollow = { lanterns, chest, note: Math.floor(rng() * HOLLOW_NOTES) };
  const nodes = kinds.flatMap((k, cell) => (k !== '' && k !== 'bedrock' ? [cell] : []));
  return {
    map,
    enemies: [],
    chests: [],
    rocks: [],
    dig: { depth, kinds, hits: {}, hazards: [], rare: [], rev: 0, cave: true, ladder, broken: 0, mobs: 0, lodes: [], hollow },
    route: [spawn, ladder],
    pockets: [rect],
    caves: [{ type: 'entry', rect, cells }],
    plugs: [],
    tunnels: [],
    nodes,
    ladder,
    lodes: [],
  };
}
