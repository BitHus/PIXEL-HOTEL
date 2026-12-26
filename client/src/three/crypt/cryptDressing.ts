// LF18 CRYPT LOOK (PURE, no three.js): where the cheap mood dressing goes and how warm a wall top glows. Hanging chains and candle
// sconces hang on wall faces that show to the first view (a wall with floor south of it, like the torches, never on a torch, a banner
// wall or above a chest), cobwebs sit in the top corner of a floor cell walled on the north and one side. Lit wall tops: every
// floor-facing top edge of a drawn wall gets a thin warm rim whose strength falls off with distance from the avatar's torch and the
// wall fires, so the room's shape reads at the edge of the light. Look only: no rule, no rng (cellHash per cell).
import { torchAllowed, type DungeonMap } from '@pixel-hotel/shared';
import { cellHash, isPit, SIDES, type Cell } from './cryptLayout.ts';

const isFloor = (m: DungeonMap, c: number, r: number): boolean => c >= 0 && r >= 0 && c < m.cols && r < m.rows && m.blocks[r * m.cols + c] === 'floor';

/** Caps per floor (instance counts, fixed: one draw call each). */
export const CHAIN_CAP = 40;
export const SCONCE_CAP = 32;
export const WEB_CAP = 40;

/** BIG-CRYPT-1 19 Dec: how often each piece hangs (1 in N spots; 0 = none), from the floor's mood (shared moodDressing). */
export interface DressingEvery {
  chainEvery: number;
  sconceEvery: number;
  webEvery: number;
}
/** LF18's own density (the Old Crypt). */
export const LF18_EVERY: Readonly<DressingEvery> = { chainEvery: 9, sconceEvery: 11, webEvery: 3 };

export interface Dressing {
  /** Wall blocks (row-major cell) with a hanging chain on their south face. */
  chains: Cell[];
  /** Wall blocks with an iron candle sconce on their south face. */
  sconces: Cell[];
  /** Floor cells with a cobweb in their north-west (side -1) or north-east (side 1) top corner. */
  webs: (Cell & { side: -1 | 1 })[];
}

/**
 * The floor's dressing. `skip` = wall blocks that already carry something (torches, wall banners). About 1 in 9 free south faces
 * gets a chain, 1 in 11 a sconce, never two dressed walls side by side; about 1 in 3 north corners gets a web.
 */
export function dressingCells(m: DungeonMap, skip: ReadonlySet<number>, every: DressingEvery = LF18_EVERY): Dressing {
  const { chainEvery: ce, sconceEvery: se, webEvery: we } = every;
  const chains: Cell[] = [];
  const sconces: Cell[] = [];
  const webs: (Cell & { side: -1 | 1 })[] = [];
  const dressed = new Set<number>();
  for (let r = 0; r < m.rows; r++) {
    for (let c = 0; c < m.cols; c++) {
      const k = r * m.cols + c;
      if (isFloor(m, c, r)) {
        if (!isFloor(m, c, r - 1) && !isPit(m, c, r - 1) && webs.length < WEB_CAP) {
          const west = !isFloor(m, c - 1, r) && !isPit(m, c - 1, r);
          const east = !isFloor(m, c + 1, r) && !isPit(m, c + 1, r);
          const h = cellHash(c, r, 21);
          if ((west || east) && we > 0 && h % we === 0) webs.push({ c, r, side: west && east ? (h % 2 ? -1 : 1) : west ? -1 : 1 });
        }
        continue;
      }
      if (!isFloor(m, c, r + 1) || isPit(m, c, r) || skip.has(k) || dressed.has(k - 1)) continue;
      if (m.chestBlocks && !torchAllowed({ c, r: r + 1 }, m.chestBlocks)) continue;
      const h = cellHash(c, r, 17);
      if (ce > 0 && h % ce === 2 % ce && chains.length < CHAIN_CAP) {
        chains.push({ c, r });
        dressed.add(k);
      } else if (se > 0 && h % se === 6 % se && sconces.length < SCONCE_CAP) {
        sconces.push({ c, r });
        dressed.add(k);
      }
    }
  }
  return { chains, sconces, webs };
}

/** One floor-facing top edge of a drawn wall: the wall cell, the side (SIDES index) and the wall height. */
export interface RimEdge {
  c: number;
  r: number;
  side: number;
  h: number;
}

/** Every top edge of a drawn wall (heights: row-major cell -> height) that looks onto a floor (or a solid prop's) cell. */
export function rimEdges(m: DungeonMap, heights: ReadonlyMap<number, number>, solid: ReadonlySet<number>): RimEdge[] {
  const out: RimEdge[] = [];
  for (const [k, h] of heights) {
    const c = k % m.cols;
    const r = (k - c) / m.cols;
    SIDES.forEach(([dc, dr], side) => {
      const nc = c + dc;
      const nr = r + dr;
      if (isFloor(m, nc, nr) || (nc >= 0 && nr >= 0 && nc < m.cols && nr < m.rows && solid.has(nr * m.cols + nc))) out.push({ c, r, side, h });
    });
  }
  return out;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The rim reaches this far past the torch's own light, so the room shape shows where the light gives out. */
export const RIM_REACH = 1.3;

/**
 * How warm a rim at ground distance `d` (units) from the avatar glows, 0..1: full inside half the torch reach, gone at RIM_REACH x the
 * reach. A wall fire at `fd` adds its own smaller glow (0.7 at the fire, gone at 4 units). The brighter one wins.
 */
export function rimWarmth(d: number, reach: number, fd = Infinity): number {
  const own = 1 - smooth(reach * 0.5, reach * RIM_REACH, d);
  const fire = 0.7 * (1 - smooth(0.5, 4, fd));
  return Math.max(own, fire);
}
