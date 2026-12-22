// M3 WALL VEINS (22 Dec, vault 'Mijn opnieuw', package M3; owner: a real choice in the mine). A vein runs from the cave INTO the rock wall:
// only its first ore shows; break it and it becomes floor and the next one comes free. After WALL_TRUNK cells the vein FORKS and the player
// picks a side, because the rock settles after the first blow: the other side shuts for good.
//   firm = WALL_FIRM more cells of the vein's own ore, a safe roof.
//   rich = WALL_RICH cells of a better ore (wallRichKind) under a LOOSE ROOF: every cell broken there is a cave-in tile (the mine's own
//          tell, WALL_LOOSE_TELL_MS longer): step in, step back, let it fall, go on. Its last cell is the HEART: WALL_HEART_ORE extra ore.
// The cells ahead stay 'bedrock' in dig.kinds until they come free, so nothing draws, digs or walks there (and a client that does not know
// this field just sees a one-cell vein). The ore comes OUT OF the floor's budget: WALL_BUDGET ordinary ore nodes per vein turn to stone.
// Laid after the floor and its pocket with its own rng (salt 10000 + depth): nothing else on the floor moves. Pure: seed and rng passed in.

import {
  CAVE_FIRST_ORE_RADIUS, WALL_BUDGET, WALL_FIRM, WALL_HEART_ORE, WALL_LOOSE_KEEP, WALL_NEAR_PICK, WALL_RICH, WALL_RICH_KINDS, WALL_SPAWN_CLEAR, WALL_TRUNK, WALL_VEIN_GAP,
  WALL_VEINS_ENABLED, WALL_VEINS_PER_FLOOR,
} from '../config.ts';
import type { Rng } from '../types.ts';
import { blockAt } from './grid.ts';
import { floorRng } from './layoutCommon.ts';
import type { Loot } from './loot.ts';
import { getMineBlock, veinWeights, type MineBlockId } from './mineBlocks.ts';
import type { DigState, DungeonBlock, DungeonMap, DungeonRun } from './run.ts';

type Kind = MineBlockId | '';

export interface WallBranch {
  kind: MineBlockId;
  /** From the fork inward. */
  cells: number[];
  /** Rich side: the roof over every cell of it is loose, and its last cell is the heart. */
  loose?: true;
}

/** One vein in the wall (plain JSON: a saved run keeps it). */
export interface WallVein {
  kind: MineBlockId;
  /** From the cave inward; [0] is the ore that shows in the wall. */
  trunk: number[];
  /** [firm, rich]. */
  fork: [WallBranch, WallBranch];
  /** The side the player took (0 firm, 1 rich); the other is shut. */
  took?: 0 | 1;
}

/** Wall veins on a floor of this depth. */
export const wallVeinCount = (depth: number): number => WALL_VEINS_PER_FLOOR.reduce((n, row) => (depth >= row.from ? row.n : n), 0);

/** The better ore of the rich side at a depth. */
export const wallRichKind = (depth: number): MineBlockId => WALL_RICH_KINDS.reduce<MineBlockId>((k, row) => (depth >= row.from ? row.kind : k), WALL_RICH_KINDS[0]!.kind);

function pick<T extends { weight: number }>(rng: Rng, list: readonly T[]): T {
  let left = rng() * list.reduce((a, x) => a + x.weight, 0);
  for (const x of list) {
    left -= x.weight;
    if (left < 0) return x;
  }
  return list[list.length - 1]!;
}

interface Spot {
  trunk: number[];
  sides: [number[], number[]];
  steps: number;
  /** The mouth faces the way the camera starts, so the ore shows on the far wall. */
  faces: boolean;
}

/** Every place a forked vein fits: a notch in solid rock with one open side, and rock all round the cells behind it. */
function spots(kinds: readonly Kind[], cols: number, rows: number, spawn: number, closed: ReadonlySet<number>): Spot[] {
  const at = (c: number, r: number): number => (c < 1 || r < 1 || c >= cols - 1 || r >= rows - 1 ? -1 : r * cols + c);
  const rock = (i: number): boolean => i >= 0 && kinds[i] === 'bedrock' && !closed.has(i);
  const sc = spawn % cols;
  const sr = Math.floor(spawn / cols);
  const long = Math.max(WALL_FIRM, WALL_RICH);
  const out: Spot[] = [];
  for (let i = 0; i < kinds.length; i++) {
    if (!rock(i)) continue;
    const c = i % cols;
    const r = Math.floor(i / cols);
    const steps = Math.abs(c - sc) + Math.abs(r - sr);
    if (steps < WALL_SPAWN_CLEAR) continue;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const front = at(c - dc, r - dr);
      if (front < 0 || kinds[front] !== '' || closed.has(front)) continue;
      // `in` cells into the rock, `side` cells along the wall.
      const cell = (into: number, side: number): number => at(c + dc * into - dr * side, r + dr * into + dc * side);
      const last = WALL_TRUNK - 1;
      let ok = true;
      for (let into = 0; into <= last + 1 && ok; into++) {
        const wide = into >= last - 1 ? long + (into === last ? 1 : 0) : 1;
        for (let side = -wide; side <= wide && ok; side++) ok = rock(cell(into, side));
      }
      if (!ok) continue;
      const row = (sign: 1 | -1): number[] => Array.from({ length: long }, (_, k) => cell(last, sign * (k + 1)));
      out.push({ trunk: Array.from({ length: WALL_TRUNK }, (_, k) => cell(k, 0)), sides: [row(1), row(-1)], steps, faces: dc < 0 || dr < 0 });
    }
  }
  return out;
}

const vein4 = (v: WallVein): number[] => [...v.trunk, ...v.fork[0].cells, ...v.fork[1].cells];
/** Every cell of a vein, dug, showing or still hidden. */
export const wallVeinCells = vein4;

/** Where the floor's wall veins go. The first lies near the spawn (one of the WALL_NEAR_PICK nearest), so a player meets it at once. */
export function planWallVeins(seed: number, depth: number, map: Pick<DungeonMap, 'cols' | 'rows' | 'spawn'>, dig: Pick<DigState, 'kinds' | 'finds' | 'hollow' | 'hazards'>, on: boolean = WALL_VEINS_ENABLED): WallVein[] {
  const want = on ? wallVeinCount(depth) : 0;
  if (want === 0) return [];
  const rng = floorRng(seed, 10000 + depth);
  const { cols, rows } = map;
  const s = blockAt(map.spawn);
  // Never beside a vault's cells or a lantern ring.
  const closed = new Set<number>(Object.values(dig.finds ?? {}).flatMap((f) => f.cells ?? []));
  for (const cell of [...(dig.hollow ? [dig.hollow.chest, ...dig.hollow.lanterns] : []), ...closed]) {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) closed.add(cell + dr * cols + dc);
  }
  for (const h of dig.hazards) closed.add(h.r * cols + h.c);
  const all = spots(dig.kinds, cols, rows, s.r * cols + s.c, closed);
  const rich = wallRichKind(depth);
  const own = veinWeights(depth).filter((v) => v.id !== rich && !getMineBlock(v.id).hard);
  const out: WallVein[] = [];
  while (out.length < want) {
    const taken = out.map((v) => v.trunk[0]!);
    const free = all.filter((p) => taken.every((t) => Math.abs((t % cols) - (p.trunk[0]! % cols)) + Math.abs(Math.floor(t / cols) - Math.floor(p.trunk[0]! / cols)) >= WALL_VEIN_GAP));
    if (free.length === 0) break;
    let pool = free;
    if (out.length === 0) {
      const facing = free.filter((p) => p.faces);
      pool = (facing.length > 0 ? facing : free).sort((a, b) => a.steps - b.steps || a.trunk[0]! - b.trunk[0]!).slice(0, WALL_NEAR_PICK);
    }
    const p = pool[Math.floor(rng() * pool.length)]!;
    const kind = pick(rng, own).id;
    const [a, b] = rng() < 0.5 ? p.sides : [p.sides[1], p.sides[0]];
    out.push({ kind, trunk: p.trunk, fork: [{ kind, cells: a.slice(0, WALL_FIRM) }, { kind: rich, cells: b.slice(0, WALL_RICH), loose: true }] });
  }
  return out;
}

/** A cave floor with its wall veins laid in (the same plan back when there are none). */
export function withWallVeins<P extends { map: DungeonMap; dig: DigState }>(plan: P, seed: number, depth: number, on: boolean = WALL_VEINS_ENABLED): P {
  if (!plan.dig.cave) return plan;
  const walls = planWallVeins(seed, depth, plan.map, plan.dig, on);
  if (walls.length === 0) return plan;
  const { cols } = plan.map;
  const kinds: Kind[] = plan.dig.kinds.slice();
  const blocks: DungeonBlock[] = plan.map.blocks.slice();
  // The ore budget: ordinary loose ore (never a lode, the seam or the first ore by the spawn) turns to plain stone.
  const rng = floorRng(seed, 10500 + depth);
  const keep = new Set([...(plan.dig.lodes ?? []).flat(), ...(plan.dig.seam ?? [])]);
  const s = blockAt(plan.map.spawn);
  const pool = kinds.flatMap((k, i) => {
    if (k === '' || keep.has(i) || plan.dig.finds?.[i]) return [];
    const b = getMineBlock(k);
    if (b.filler || b.rare || b.hard || b.unbreakable || !b.drop) return [];
    return Math.abs((i % cols) - s.c) + Math.abs(Math.floor(i / cols) - s.r) <= CAVE_FIRST_ORE_RADIUS ? [] : [i];
  });
  for (let n = walls.length * WALL_BUDGET; n > 0 && pool.length > WALL_LOOSE_KEEP; n--) kinds[pool.splice(Math.floor(rng() * pool.length), 1)[0]!] = 'stone';
  for (const v of walls) kinds[v.trunk[0]!] = v.kind; // the hidden cells stay bedrock ('wall' in the map) until they come free
  return { ...plan, map: { ...plan.map, blocks }, dig: { ...plan.dig, kinds, walls } };
}

/** The part of a wall vein a cell is: its branch (null = trunk) and place in it. Null = not a wall-vein cell. */
export function wallCell(walls: readonly WallVein[] | undefined, cell: number): { vein: WallVein; at: number; branch: 0 | 1 | null; index: number } | null {
  for (const [at, vein] of (walls ?? []).entries()) {
    const t = vein.trunk.indexOf(cell);
    if (t >= 0) return { vein, at, branch: null, index: t };
    for (const branch of [0, 1] as const) {
      const index = vein.fork[branch].cells.indexOf(cell);
      if (index >= 0) return { vein, at, branch, index };
    }
  }
  return null;
}

/** True for the last cell of a rich side. */
export function isWallHeart(walls: readonly WallVein[] | undefined, cell: number): boolean {
  const w = wallCell(walls, cell);
  return w !== null && w.branch !== null && w.vein.fork[w.branch].loose === true && w.index === w.vein.fork[w.branch].cells.length - 1;
}

/** The two ores a player may choose between now (the fork is open and no side is taken), per vein. */
export function openForks(dig: Pick<DigState, 'kinds' | 'walls'> | undefined): { vein: WallVein; firm: number; rich: number }[] {
  return (dig?.walls ?? []).flatMap((vein) => {
    const firm = vein.fork[0].cells[0]!;
    const rich = vein.fork[1].cells[0]!;
    return vein.took === undefined && dig!.kinds[vein.trunk[vein.trunk.length - 1]!] === '' && dig!.kinds[firm] !== '' && dig!.kinds[rich] !== '' ? [{ vein, firm, rich }] : [];
  });
}

/** A node broke (its cell is floor already): the vein's next cell comes free, the fork opens or shuts, the roof turns loose. Returns the
 *  heart's extra ore (null = none). Writes new arrays, the old ones stay as they were. */
export function wallVeinOnBreak(r: DungeonRun, cell: number): Loot | null {
  const d = r.dig!;
  const w = wallCell(d.walls, cell);
  if (!w) return null;
  const { vein, branch, index } = w;
  const kinds = d.kinds.slice();
  const show = (c: number | undefined, kind: MineBlockId): void => {
    if (c !== undefined) kinds[c] = kind;
  };
  let heart: Loot | null = null;
  if (branch === null) {
    if (index + 1 < vein.trunk.length) show(vein.trunk[index + 1], vein.kind);
    else {
      for (const b of vein.fork) show(b.cells[0], b.kind);
      r.events.push({ t: 'wall_fork', firm: vein.fork[0].cells[0]!, rich: vein.fork[1].cells[0]! });
    }
  } else {
    const b = vein.fork[branch];
    if (index === 0) {
      const shut = vein.fork[branch === 0 ? 1 : 0].cells[0]!;
      kinds[shut] = 'bedrock';
      delete d.hits[shut];
      d.walls = d.walls!.map((v, i) => (i === w.at ? { ...v, took: branch } : v));
      r.events.push({ t: 'wall_shut', cell: shut });
    }
    show(b.cells[index + 1], b.kind);
    if (b.loose) {
      const { cols } = r.map;
      d.hazards = [...d.hazards, { c: cell % cols, r: Math.floor(cell / cols), kind: 'cavein', state: 'armed', crackMs: 0, loose: true }];
      if (index === b.cells.length - 1) {
        const drop = getMineBlock(b.kind).drop!;
        heart = { item: drop.item, qty: WALL_HEART_ORE };
        r.events.push({ t: 'wall_heart', cell, item: drop.item, qty: WALL_HEART_ORE });
      }
    }
  }
  d.kinds = kinds;
  d.rev += 1;
  return heart;
}
