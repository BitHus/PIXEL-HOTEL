// Pure layout helpers of the 3D dig mine (no three.js, tested): which seen cells hold which kind, which walls in front of the avatar
// are cut low so it never hides behind them, and the cell under a world point. 1 block = 1 world unit (DUNGEON_BLOCK px).
import { DUNGEON_BLOCK, type DungeonRun, type MineBlockId } from '@pixel-hotel/shared';

/** Height of a mine wall block (world units) and of a wall cut low in front of the avatar. */
export const WALL_H = 0.9;
export const CUT_H = 0.18;

/** The seen solid cells grouped by kind, and the seen open cells (the floor tiles). */
export function seenCells(run: DungeonRun, seen: ReadonlySet<number>): { solid: Map<MineBlockId, number[]>; open: number[] } {
  const solid = new Map<MineBlockId, number[]>();
  const open: number[] = [];
  const kinds = run.dig?.kinds ?? [];
  for (const cell of seen) {
    const k = kinds[cell];
    if (k) {
      let list = solid.get(k);
      if (!list) solid.set(k, (list = []));
      list.push(cell);
    } else if (run.map.blocks[cell] === 'floor') open.push(cell);
  }
  return { solid, open };
}

/** How many cells of each kind the floor starts with (the instanced meshes' sizes: kinds only ever turn into open floor). */
export function kindCounts(run: DungeonRun): Map<MineBlockId, number> {
  const out = new Map<MineBlockId, number>();
  for (const k of run.dig?.kinds ?? []) if (k) out.set(k, (out.get(k) ?? 0) + 1);
  return out;
}

/**
 * True when the wall at cell (c, r) stands between the avatar (world units) and the camera, close enough to hide it: such walls are
 * drawn low. g = the camera direction on the ground (from the view's target toward the camera, unit length).
 */
export function cutsView(c: number, r: number, ax: number, az: number, g: { x: number; z: number }): boolean {
  const dx = c + 0.5 - ax;
  const dz = r + 0.5 - az;
  const ahead = dx * g.x + dz * g.z;
  const side = Math.abs(dx * g.z - dz * g.x);
  return ahead > 0.3 && ahead < 3.2 && side < 1.7 - ahead * 0.15;
}

/** The cell index under a world point in px (or null off the map). */
export function cellAtPx(run: DungeonRun, x: number, y: number): number | null {
  const c = Math.floor(x / DUNGEON_BLOCK);
  const r = Math.floor(y / DUNGEON_BLOCK);
  if (c < 0 || r < 0 || c >= run.map.cols || r >= run.map.rows) return null;
  return r * run.map.cols + c;
}

/** A diggable block for a tap: a solid, seen cell that is not bedrock (null = not one). */
export function diggableCell(run: DungeonRun, cell: number | null, seen: ReadonlySet<number>): number | null {
  if (cell === null || !seen.has(cell)) return null;
  const k = run.dig?.kinds[cell];
  return k && k !== 'bedrock' ? cell : null;
}

// ---------- MINE CAVES (slice 2): cave floors draw low rims, rock nodes and the ladder; all pure ----------

/** Height of a cave rim (the bedrock lip round the floor, world units) and the chunk size (cells) the rims are merged in. */
export const RIM_H = 0.3;
export const RIM_CHUNK = 8;

/** True for a cave floor (caveGen.ts): rims, nodes on open floor, a ladder instead of the portal. */
export function isCaveRun(run: DungeonRun): boolean {
  return run.dig?.cave === true;
}

/** A small stable hash of a cell (0 .. 1), salted: the yaw, scale and height of a node never change while it stands. */
export function cellHash(cell: number, salt = 0): number {
  let h = (Math.imul(cell + 1, 2654435761) ^ Math.imul(salt + 1, 1597334677)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The look of one node: hashed yaw (rad), scale (0.9..1.1) and rock height (world units, 0.45..0.6). */
export function nodeLook(cell: number): { yaw: number; scale: number; h: number } {
  return { yaw: cellHash(cell, 1) * Math.PI * 2, scale: 0.9 + cellHash(cell, 2) * 0.2, h: 0.45 + cellHash(cell, 3) * 0.15 };
}

/** The seen bedrock cells that touch (8 neighbours) a cave cell, floor or node: the rim lips. Cells are in seen order. */
export function rimCells(run: DungeonRun, seen: ReadonlySet<number>): number[] {
  const kinds = run.dig?.kinds ?? [];
  const { cols, rows } = run.map;
  const out: number[] = [];
  for (const cell of seen) {
    if (kinds[cell] !== 'bedrock') continue;
    const c = cell % cols;
    const r = Math.floor(cell / cols);
    let touches = false;
    for (let dr = -1; dr <= 1 && !touches; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const cc = c + dc;
        const rr = r + dr;
        if ((dc === 0 && dr === 0) || cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
        if (kinds[rr * cols + cc] !== 'bedrock') {
          touches = true;
          break;
        }
      }
    }
    if (touches) out.push(cell);
  }
  return out;
}

/** The seen NODE cells of a cave floor by kind (rocks and ore standing on floor; never bedrock). */
export function nodeCells(run: DungeonRun, seen: ReadonlySet<number>): Map<MineBlockId, number[]> {
  const out = new Map<MineBlockId, number[]>();
  const kinds = run.dig?.kinds ?? [];
  for (const cell of seen) {
    const k = kinds[cell];
    if (!k || k === 'bedrock') continue;
    let list = out.get(k);
    if (!list) out.set(k, (list = []));
    list.push(cell);
  }
  return out;
}

/** The seen cells that get a floor tile on a cave floor: open floor and the floor under a node (everything but bedrock). */
export function caveFloorCells(run: DungeonRun, seen: ReadonlySet<number>): number[] {
  const kinds = run.dig?.kinds ?? [];
  const out: number[] = [];
  for (const cell of seen) if (kinds[cell] !== 'bedrock' && cell >= 0 && cell < kinds.length) out.push(cell);
  return out;
}

/** How many nodes of each kind a cave floor starts with (the instanced meshes' sizes; bedrock is the rim, not a node). */
export function nodeCounts(run: DungeonRun): Map<MineBlockId, number> {
  const out = kindCounts(run);
  out.delete('bedrock');
  return out;
}

/** The merge chunk (RIM_CHUNK x RIM_CHUNK cells) a cell lies in, as one integer key. */
export function rimChunkOf(cell: number, cols: number): number {
  return Math.floor(Math.floor(cell / cols) / RIM_CHUNK) * 1000 + Math.floor((cell % cols) / RIM_CHUNK);
}

/** True when the ladder of a cave floor is open (its rock is broken): the ladder shows. */
export function ladderOpen(run: DungeonRun): boolean {
  const d = run.dig;
  return !!d?.cave && d.ladder != null && !d.kinds[d.ladder];
}

// ---------- WALLS 17 DEC: the cave rims become chunky rock walls with timber (look only) ----------

/** Rock wall height behind and beside the avatar, the low height of a FRONT rock (its far side, seen from the camera, is cave) and of a
 *  rock cut away between the avatar and the camera (world units). */
export const ROCK_H = 1.15;
export const ROCK_FRONT_H = 0.42;
export const ROCK_CUT_H = 0.24;

/** True when the cell at (c, r) is cave (floor or node), never bedrock and never off the map. */
function caveAt(run: DungeonRun, c: number, r: number): boolean {
  const { cols, rows } = run.map;
  if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
  return (run.dig?.kinds ?? [])[r * cols + c] !== 'bedrock';
}

/**
 * The drawn height of a rim rock (cell index): cut low between the avatar and the camera (cutsView), low as a FRONT rock when the
 * cell one step away from the camera is cave (it would hide that floor), else full with a little hashed variety. g = ground direction
 * from the view's target toward the camera (unit length).
 */
export function rockHeight(run: DungeonRun, cell: number, ax: number, az: number, g: { x: number; z: number }): number {
  const cols = run.map.cols;
  const c = cell % cols;
  const r = Math.floor(cell / cols);
  if (cutsView(c, r, ax, az, g)) return ROCK_CUT_H;
  const sx = Math.abs(g.x) > 0.2 ? Math.sign(g.x) : 0;
  const sz = Math.abs(g.z) > 0.2 ? Math.sign(g.z) : 0;
  if ((sx !== 0 && caveAt(run, c - sx, r)) || (sz !== 0 && caveAt(run, c, r - sz)) || (sx !== 0 && sz !== 0 && caveAt(run, c - sx, r - sz))) return ROCK_FRONT_H;
  return ROCK_H * (0.86 + cellHash(cell, 21) * 0.28);
}

/** The side of a rim rock that faces cave (0 north r-1, 1 south r+1, 2 west c-1, 3 east c+1), the first found; -1 = none (a corner). */
export function rockFace(run: DungeonRun, cell: number): number {
  const cols = run.map.cols;
  const c = cell % cols;
  const r = Math.floor(cell / cols);
  const sides: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  return sides.findIndex(([dc, dr]) => caveAt(run, c + dc, r + dr));
}

/** True when a rim rock carries a timber shoring frame on its cave face (about one rock in six, hashed, stable). */
export function rockTimber(cell: number): boolean {
  return cellHash(cell, 33) < 0.17;
}
