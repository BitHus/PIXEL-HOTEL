// REALM TARGET (B1 S1; moved from the /voxel.html prototype target.ts + actions.ts): what a tap on a block face does (intentOf), the
// cell a place fills (placeCellOf), and THE ONE TARGET for the Action button (pickTarget, docs/PLAN-CONTROLS-MOBS.md A3): with the fist
// the nearest breakable block in reach in front of the avatar (a wall in front first, else the floor ahead); with a block tool the
// nearest free cell in reach in front that touches a block (the cell in front at the feet first).
import { getCell, inside, isSolid, breakable, R_AIR, R_LAVA, type RealmCell, type RealmGrid } from './grid.ts';
import { inRealmReach } from './reach.ts';
import { bodyCells, type RealmBody } from './walk.ts';
import { REALM_REACH } from '../config/realm.ts';

export type FaceNormal = readonly [number, number, number];

/** A block face: the block (x, y, z) and the face normal a ray entered through. */
export interface Face extends RealmCell {
  n: FaceNormal;
}

/** The fist, or anything that places (a block id, a palette index: only "not the fist" matters here). */
export type RealmTool = 'fist' | string | number;

export type RealmIntent = 'punch' | 'place' | 'walk';

export interface RealmTarget extends RealmCell {
  kind: 'punch' | 'place';
  /** Punch: the face toward the avatar. Place: from the block it rests on into the cell. */
  n: FaceNormal;
}

const FACES = [
  [0, 1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, -1, 0],
] as const;

/** Blocks behind the avatar (further back than this along its facing) are never the target. */
const BEHIND = -0.25;

const isFist = (tool: RealmTool): boolean => tool === 'fist';

export function feetCell(b: RealmBody): RealmCell {
  return { x: Math.floor(b.x), y: b.y, z: Math.floor(b.z) };
}

/**
 * Fist: a block in reach is punched, EXCEPT the floor you walk on more than one cell away (a top face at your feet level): that walks,
 * so short walks still work. A block tool: a face in reach builds on it. Anything else walks.
 */
export function intentOf(feet: RealmCell, face: Face, tool: RealmTool, bonus = 0): RealmIntent {
  if (!inRealmReach(feet, face, bonus)) return 'walk';
  if (!isFist(tool)) return 'place';
  const floor = face.n[1] === 1 && face.y === feet.y - 1;
  if (floor && Math.max(Math.abs(face.x - feet.x), Math.abs(face.z - feet.z)) > 1) return 'walk';
  return 'punch';
}

/** The cell a block placed on this face fills. */
export function placeCellOf(face: Face): RealmCell {
  return { x: face.x + face.n[0], y: face.y + face.n[1], z: face.z + face.n[2] };
}

/** Why a block cannot go into `c` (null = it can): off the realm, not empty (lava may be filled), or where the avatar stands. */
export function openCellProblem(g: RealmGrid, c: RealmCell, body: readonly RealmCell[]): 'outside' | 'taken' | 'avatar' | null {
  if (!inside(g, c.x, c.y, c.z)) return 'outside';
  const id = getCell(g, c.x, c.y, c.z);
  if (id !== R_AIR && id !== R_LAVA) return 'taken';
  for (const b of body) if (b.x === c.x && b.z === c.z && (c.y === b.y || c.y === b.y + 1)) return 'avatar';
  return null;
}

/** A cell a block can go into (open, clear of the body, next to a block): the support face, or null. */
export function placeable(g: RealmGrid, c: RealmCell, b: RealmBody): FaceNormal | null {
  if (openCellProblem(g, c, bodyCells(b)) !== null) return null;
  for (const [nx, ny, nz] of FACES) if (isSolid(g, c.x - nx, c.y - ny, c.z - nz)) return [nx, ny, nz];
  return null;
}

/** The open face of block c that looks most toward (vx, vy, vz); null when the block is buried (no open face). */
function towardBody(g: RealmGrid, c: RealmCell, vx: number, vy: number, vz: number): FaceNormal | null {
  let best: FaceNormal | null = null;
  let bestD = -Infinity;
  for (const f of FACES) {
    if (isSolid(g, c.x + f[0], c.y + f[1], c.z + f[2])) continue;
    const d = f[0] * vx + f[1] * vy + f[2] * vz;
    if (d > bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

/** The ONE target for this tool, or null. `face` = the facing on the ground (need not be unit length). */
export function pickTarget(g: RealmGrid, b: RealmBody, face: { x: number; z: number }, tool: RealmTool, bonus = 0): RealmTarget | null {
  const feet = feetCell(b);
  const fist = isFist(tool);
  const fl = Math.hypot(face.x, face.z) || 1;
  const fx = face.x / fl;
  const fz = face.z / fl;
  // The aim point (relative to the feet): a punch aims a bit ahead at knee height, a place at the cell right in front.
  const ax = fist ? fx * 0.9 : fx;
  const az = fist ? fz * 0.9 : fz;
  const ay = fist ? 0.6 : 0.5;
  const side = REALM_REACH.side + bonus;
  let best: RealmTarget | null = null;
  let bestS = Infinity;
  for (let dy = -REALM_REACH.down; dy <= REALM_REACH.up; dy++)
    for (let dz = -side; dz <= side; dz++)
      for (let dx = -side; dx <= side; dx++) {
        const c = { x: feet.x + dx, y: feet.y + dy, z: feet.z + dz };
        const rx = c.x + 0.5 - b.x;
        const rz = c.z + 0.5 - b.z;
        const ry = c.y + 0.5 - b.y;
        if (rx * fx + rz * fz < BEHIND) continue;
        let n: FaceNormal | null;
        if (fist) {
          if (!breakable(g, c.x, c.y, c.z)) continue;
          n = towardBody(g, c, -rx, 0.9 - ry, -rz);
        } else n = placeable(g, c, b);
        if (!n) continue;
        const s = Math.hypot(rx - ax, ry - ay, rz - az);
        if (s < bestS) {
          bestS = s;
          best = { ...c, kind: fist ? 'punch' : 'place', n };
        }
      }
  return best;
}

/** Is this (punch or place) target still in reach and valid? (A tapped target stays until it is not.) */
export function stillValid(g: RealmGrid, b: RealmBody, t: RealmTarget, bonus = 0): boolean {
  if (!inRealmReach(feetCell(b), t, bonus)) return false;
  return t.kind === 'punch' ? breakable(g, t.x, t.y, t.z) : placeable(g, t, b) !== null;
}
