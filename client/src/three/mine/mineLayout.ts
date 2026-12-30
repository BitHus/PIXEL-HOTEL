// Pure layout helpers of the 3D dig mine (no three.js, tested): which seen cells hold which kind, which walls in front of the avatar
// are cut low so it never hides behind them, and the cell under a world point. 1 block = 1 world unit (DUNGEON_BLOCK px).
import { DUNGEON_BLOCK, digHitProgress, type DungeonRun, type MineBlockId } from '@pixel-hotel/shared';
import { wallKindCounts } from './wallVeins.ts';
import { joinLow } from '../crypt/cryptLayout.ts';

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

/** The look of one node: its hashed yaw (rad) and scale (0.86..1.06, the same in every direction). 24 DEC: ore shows its front: into the cave out of
 *  a wall (`side`), else toward where the camera starts, give or take 40 degrees. Plain rock shows its
 *  front or its back there: those two sides carry the cracks. */
export function nodeLook(cell: number, ore = false, side?: { dc: number; dr: number }): { yaw: number; scale: number } {
  const turn = cellHash(cell, 1);
  const yaw = side ? Math.atan2(side.dc, side.dr) : Math.PI / 4 + (turn - 0.5) * 1.4 + (!ore && cellHash(cell, 6) < 0.5 ? Math.PI : 0);
  // ORE SIZES: ore varies a little less, so a small, a normal and a big one never look alike.
  return { yaw, scale: ore ? 0.92 + cellHash(cell, 2) * 0.12 : 0.86 + cellHash(cell, 2) * 0.2 };
}

/** Where a mark on a node floats (world units): about the middle height of the rocks. */
export const NODE_MARK_H = 0.6;

/** How a node looks after so many hits: 0 whole, 1 cracked, 2 nearly broken (one hit left, or past two thirds). */
export function nodeState(hits: number, total: number): 0 | 1 | 2 {
  if (hits <= 0) return 0;
  return digHitProgress(hits, total).stage === 3 || (total > 2 && total - hits <= 1) ? 2 : 1;
}

const wetSets = new WeakMap<readonly number[], ReadonlySet<number>>();
const DRY: ReadonlySet<number> = new Set();
/** The water of a floor (cavePlans.ts): 'bedrock' to the rules, but drawn as water. */
export function waterCells(run: DungeonRun): ReadonlySet<number> {
  const list = run.dig?.water;
  if (!list) return DRY;
  let set = wetSets.get(list);
  if (!set) wetSets.set(list, (set = new Set(list)));
  return set;
}
/** True for solid rock round the cave: bedrock that is no water. */
export const isRock = (run: DungeonRun, cell: number): boolean => run.dig?.kinds[cell] === 'bedrock' && !waterCells(run).has(cell);

/** The seen bedrock cells that touch (8 neighbours) a cave cell, floor or node: the rim lips. Cells are in seen order. */
export function rimCells(run: DungeonRun, seen: ReadonlySet<number>): number[] {
  const { cols, rows } = run.map;
  const out: number[] = [];
  for (const cell of seen) {
    if (!isRock(run, cell)) continue;
    const c = cell % cols;
    const r = Math.floor(cell / cols);
    let touches = false;
    for (let dr = -1; dr <= 1 && !touches; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const cc = c + dc;
        const rr = r + dr;
        if ((dc === 0 && dr === 0) || cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
        if (!isRock(run, rr * cols + cc)) {
          touches = true;
          break;
        }
      }
    }
    if (touches) out.push(cell);
  }
  return out;
}

/** The seen NODE cells of a cave floor by kind (rocks and ore standing on floor; never bedrock, never a cap). */
export function nodeCells(run: DungeonRun, seen: ReadonlySet<number>): Map<MineBlockId, number[]> {
  const out = new Map<MineBlockId, number[]>();
  const kinds = run.dig?.kinds ?? [];
  for (const cell of seen) {
    const k = kinds[cell];
    if (!k || k === 'bedrock' || run.dig?.finds?.[cell]?.kind === 'cap') continue; // M4: a cap is drawn as a mushroom (mineFinds3d.ts), not as dirt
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
  for (const [k, n] of wallKindCounts(run)) out.set(k, (out.get(k) ?? 0) + n); // M3: ore that comes free in the wall
  for (const h of run.dig?.hearts ?? []) out.set('stone', (out.get('stone') ?? 0) + h.vein.length - 1); // VEIN HEARTS: what may crumble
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
export const ROCK_H = 2;
export const ROCK_FRONT_H = 0.42;
export const ROCK_CUT_H = 0.24;

/** True when the cell at (c, r) is cave (floor, node or water), never bedrock and never off the map. */
function caveAt(run: DungeonRun, c: number, r: number): boolean {
  const { cols, rows } = run.map;
  if (c < 0 || r < 0 || c >= cols || r >= rows) return false;
  return !isRock(run, r * cols + c);
}

/**
 * M1 22 DEC: the highest a block at (c, r) may stand without hiding cave floor behind it (seen from the camera): the camera looks down 30
 * degrees, so a block hides 1.73 times its height. ROCK_FRONT_H right in front of cave, then up a step per cell, ROCK_H when nothing is near.
 */
export function clearHeight(isCave: (c: number, r: number) => boolean, c: number, r: number, g: { x: number; z: number }): number {
  const sx = Math.abs(g.x) > 0.2 ? Math.sign(g.x) : 0;
  const sz = Math.abs(g.z) > 0.2 ? Math.sign(g.z) : 0;
  if ((sx !== 0 && isCave(c - sx, r)) || (sz !== 0 && isCave(c, r - sz)) || (sx !== 0 && sz !== 0 && isCave(c - sx, r - sz))) return ROCK_FRONT_H;
  for (let d = 1.6; d <= 3.6; d += 0.5) {
    if (isCave(Math.floor(c + 0.5 - g.x * d), Math.floor(r + 0.5 - g.z * d))) return Math.max(ROCK_FRONT_H, (d - 0.5) / 1.73);
  }
  return ROCK_H;
}

/**
 * The drawn height of a rim rock (cell index): cut low between the avatar and the camera (cutsView), low as a FRONT rock when it would
 * hide cave floor (clearHeight), else two blocks tall with a ragged top. g = ground direction from the view's target toward the camera.
 */
export function rockHeight(run: DungeonRun, cell: number, ax: number, az: number, g: { x: number; z: number }): number {
  const cols = run.map.cols;
  const c = cell % cols;
  const r = Math.floor(cell / cols);
  if (cutsView(c, r, ax, az, g)) return ROCK_CUT_H;
  const h = Math.min(clearHeight((cc, rr) => caveAt(run, cc, rr), c, r, g), dollCeiling(c + 0.5, r + 0.5, 0.5, ax, az, g));
  return h < ROCK_H ? h : rockFull(cell);
}

/** What still stands of a cave wall that is out of the way (27 Dec: every rock stopped at its own height, so walls stood there half). */
export const ROCK_LOW_H = 0.42;

/** The cave wall rocks that must go down now: every one that cannot stand at full height without hiding cave or the avatar (rockHeight), joined into whole pieces. */
export function lowRocks(run: DungeonRun, rocks: ReadonlySet<number>, ax: number, az: number, g: { x: number; z: number }): Set<number> {
  const low = new Set<number>();
  for (const cell of rocks) if (rockHeight(run, cell, ax, az, g) < ROCK_H * 0.8) low.add(cell);
  joinLow(low, rocks, run.map.cols);
  return low;
}

/** The full height of a cave wall rock: a ragged top. */
export const rockFull = (cell: number): number => ROCK_H * (0.86 + cellHash(cell, 21) * 0.28);

/** The height of a stone right beside or before the avatar: below the knees. */
const DOLL_FOOT_H = 0.3;

/**
 * 25 DEC (owner's look round: a wall cut through the doll): the highest a rock at (x, z) with this radius may stand so the avatar stays
 * whole: a knee-high stone beside and just before it, a step higher the farther it lies toward the camera. Infinity = it cannot hide it.
 */
export function dollCeiling(x: number, z: number, radius: number, ax: number, az: number, g: { x: number; z: number }): number {
  const dx = x - ax;
  const dz = z - az;
  const ahead = dx * g.x + dz * g.z;
  const side = Math.abs(dx * g.z - dz * g.x);
  if (ahead <= -0.2 || side >= radius + 0.8 || ahead > radius + 3.6) return Infinity;
  return DOLL_FOOT_H + Math.max(0, ahead - radius - 0.3) * 0.5;
}

/** The height of the rock round the cave: under the cave wall, so the wall is the edge you see. */
export const MASS_H = 0.8;

export interface Boulder {
  /** World units: its middle, width and height; `id` is stable for hashing. */
  x: number;
  z: number;
  w: number;
  h: number;
  id: number;
}

/** The mass cells as boulders: one big one where a whole 2 x 2 block (fixed on the map) is free, else one small one per cell. */
export function boulders(cells: readonly { c: number; r: number; h: number }[], ax: number, az: number, g: { x: number; z: number }): Boulder[] {
  const key = (c: number, r: number): number => (r + 100) * 1000 + c + 100;
  const left = new Map(cells.map((m) => [key(m.c, m.r), m]));
  const out: Boulder[] = [];
  const put = (x: number, z: number, w: number, limit: number, id: number): void => {
    // THE CALM RING (owner 29 Dec): one low, even bed of rock; the cave is the busy part.
    const h = Math.min(limit, dollCeiling(x, z, w / 2, ax, az, g), MASS_H);
    out.push({ x, z, w: w * (0.96 + cellHash(id, 29) * 0.1), h: h * (0.9 + cellHash(id, 30) * 0.1), id });
  };
  for (const m of cells) {
    const c = m.c - (((m.c % 2) + 2) % 2);
    const r = m.r - (((m.r % 2) + 2) % 2);
    const four = [left.get(key(c, r)), left.get(key(c + 1, r)), left.get(key(c, r + 1)), left.get(key(c + 1, r + 1))];
    if (!left.has(key(m.c, m.r))) continue;
    const id = key(m.c, m.r);
    if (four.every((f) => f !== undefined) && cellHash(key(c, r), 33) > 0.14) {
      for (const f of four) left.delete(key(f!.c, f!.r));
      const j = key(c, r);
      put(c + 1 + (cellHash(j, 31) - 0.5) * 0.3, r + 1 + (cellHash(j, 32) - 0.5) * 0.3, 2.35, Math.min(...four.map((f) => f!.h)), j);
    } else {
      left.delete(id);
      put(m.c + 0.5 + (cellHash(id, 31) - 0.5) * 0.2, m.r + 0.5 + (cellHash(id, 32) - 0.5) * 0.2, 1.4, m.h, id);
    }
  }
  return out;
}

export type RockPropKind = 'spire' | 'beams' | 'cart' | 'lamp' | 'crystal';

/** How tall each thing on the rock stands (world units, at size 1). */
export const ROCK_PROP_H: Record<RockPropKind, number> = { spire: 1.6, beams: 1.4, cart: 0.7, lamp: 0.95, crystal: 0.95 };

export interface RockFeature {
  at: Boulder;
  kind: RockPropKind;
  /** Uniform size factor. */
  size: number;
  /** False = no room for it now (it would hide cave floor or the avatar): it sinks away. */
  fits: boolean;
}

/**
 * The things on the rock mass near the screen, spread evenly: at most one per 3 x 3 block of the map, on a big boulder. Every candidate is listed, the
 * chosen one with `fits`, so the drawing can let a thing sink away instead of blinking off.
 */
export function rockFeatures(rocks: readonly Boulder[], kinds: readonly RockPropKind[], isCave: (c: number, r: number) => boolean, ax: number, az: number, g: { x: number; z: number }): RockFeature[] {
  const blocks = new Map<number, Boulder[]>();
  for (const b of rocks) {
    // Only round what the screen can show, wide screens too (so the triangles go where they are seen).
    const along = (b.x - ax) * g.x + (b.z - az) * g.z;
    const across = (b.x - ax) * g.z - (b.z - az) * g.x;
    if (b.w < 1.8 || Math.hypot(across / 11, along / 17) > 1) continue;
    const k = (Math.floor(b.z / 3) + 60) * 200 + Math.floor(b.x / 3) + 60;
    const list = blocks.get(k);
    if (list) list.push(b);
    else blocks.set(k, [b]);
  }
  /** Nothing of the cave lies behind a thing this tall (the camera looks down 30 degrees: it hides 1.73 times its height). */
  const clear = (x: number, z: number, top: number): boolean => {
    for (let d = 0.5; d <= top * 1.73 + 0.5; d += 0.5) {
      for (const side of [-0.6, 0, 0.6]) if (isCave(Math.floor(x - g.x * d + g.z * side), Math.floor(z - g.z * d - g.x * side))) return false;
    }
    return true;
  };
  const out: RockFeature[] = [];
  for (const [k, list] of blocks) {
    if (cellHash(k, 50) < 0.86) continue; // here and there one thing, never a row of them
    const kind = kinds[Math.floor(cellHash(k, 51) * kinds.length)]!;
    list.sort((a, b) => cellHash(a.id, 52) - cellHash(b.id, 52));
    let taken = false;
    for (const b of list) {
      const size = 0.95 + cellHash(b.id, 44) * 0.35;
      const top = b.h + ROCK_PROP_H[kind] * size;
      const fits: boolean = !taken && dollCeiling(b.x, b.z, 0.6, ax, az, g) >= top && clear(b.x, b.z, top);
      taken ||= fits;
      out.push({ at: b, kind, size, fits });
    }
  }
  return out;
}

/** How far the view may lean from the avatar into the cave: across the screen and along the view (ground units). */
const LEAN_ACROSS = 0.9;
const LEAN_ALONG = 2.4;

/**
 * 25 DEC: where the camera looks: from the avatar toward the middle of the floor round it, so the screen holds cave instead of rock.
 * Near floor weighs more (no jumps as floor appears at the far edge); the lean is capped, so the avatar stays well on screen.
 */
export function caveFocus(floor: Iterable<number>, cols: number, ax: number, az: number, g: { x: number; z: number }): { x: number; z: number } {
  let sx = 0;
  let sz = 0;
  let sum = 0;
  for (const cell of floor) {
    const dx = (cell % cols) + 0.5 - ax;
    const dz = Math.floor(cell / cols) + 0.5 - az;
    const k = 1 - Math.hypot(dx, dz) / 7;
    if (k <= 0) continue;
    sx += dx * k;
    sz += dz * k;
    sum += k;
  }
  if (sum === 0) return { x: ax, z: az };
  const along = Math.min(LEAN_ALONG, Math.max(-LEAN_ALONG, (sx * g.x + sz * g.z) / sum));
  const across = Math.min(LEAN_ACROSS, Math.max(-LEAN_ACROSS, (sx * g.z - sz * g.x) / sum));
  return { x: ax + along * g.x + across * g.z, z: az + along * g.z - across * g.x };
}

// ---------- M1 22 DEC: the whole cave you stand in shows, and rock fills the rest of the screen ----------

/** How far (steps over the cave floor) the cave shows round the avatar, and how far on the way ahead is hinted (a dark flat patch). */
export const VIEW_STEPS = 11;
export const HINT_STEPS = 3;

/** Adds every cave cell within VIEW_STEPS of the avatar, with the bedrock round it, to `into`; returns the hinted cells past that. */
export function viewCells(run: DungeonRun, from: number, into: Set<number>): number[] {
  const { cols, rows } = run.map;
  const kinds = run.dig?.kinds ?? [];
  const hint: number[] = [];
  if (from < 0 || from >= kinds.length || kinds[from] === 'bedrock') return hint;
  const done = new Set([from]);
  let ring = [from];
  for (let step = 0; ring.length > 0 && step <= VIEW_STEPS + HINT_STEPS; step++) {
    const next: number[] = [];
    for (const cell of ring) {
      const c = cell % cols;
      const r = Math.floor(cell / cols);
      if (step > VIEW_STEPS) {
        // A hint opens a gap in the rocks for dim floor. Water has no surface until seen.
        if (!into.has(cell) && !waterCells(run).has(cell)) hint.push(cell);
      } else into.add(cell);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (c + dc < 0 || r + dr < 0 || c + dc >= cols || r + dr >= rows) continue;
          const n = (r + dr) * cols + c + dc;
          if (isRock(run, n)) {
            if (step <= VIEW_STEPS) into.add(n);
          } else if ((dr === 0 || dc === 0) && !done.has(n)) {
            done.add(n);
            next.push(n);
          }
        }
      }
    }
    ring = next;
  }
  return hint;
}

/** Half axes (world units) of the rock mass round the avatar: across the screen and along the view (foreshortened by half). */
export const MASS_ACROSS = 13;
export const MASS_ALONG = 23;

/**
 * The rock mass: every cell round the avatar that is not drawn as cave or rim, also off the map, with its height: big lumps of 3 x 3 cells
 * in three steps, never so tall that they hide shown floor. `taken(c, r)` = drawn already; `isCave` = shown cave.
 */
export function massCells(ax: number, az: number, g: { x: number; z: number }, taken: (c: number, r: number) => boolean, isCave: (c: number, r: number) => boolean): { c: number; r: number; h: number }[] {
  const out: { c: number; r: number; h: number }[] = [];
  const c0 = Math.floor(ax);
  const r0 = Math.floor(az);
  for (let r = r0 - MASS_ALONG; r <= r0 + MASS_ALONG; r++) {
    for (let c = c0 - MASS_ALONG; c <= c0 + MASS_ALONG; c++) {
      const dx = c - c0;
      const dz = r - r0;
      const along = (dx * g.x + dz * g.z) / MASS_ALONG;
      const across = (dx * g.z - dz * g.x) / MASS_ACROSS;
      if (along * along + across * across > 1 || taken(c, r)) continue;
      const lump = cellHash((Math.floor(r / 3) + 40) * 200 + Math.floor((c + Math.floor(r / 3)) / 3) + 40, 27);
      out.push({ c, r, h: Math.min(clearHeight(isCave, c, r, g), ROCK_H * (0.8 + Math.floor(lump * 3) * 0.11)) });
    }
  }
  return out;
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
