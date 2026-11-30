// VOXEL PROTOTYPE: the ONE TARGET (pure; docs/PLAN-CONTROLS-MOBS.md A3). With the fist it is the nearest punchable block in reach in
// front of the avatar (a wall in front first, else the floor ahead); with a block tool it is the nearest free cell in reach in front that
// touches a block (the cell in front at the feet first). The Action button acts on it.
import { type Body, bodyCells } from './move.ts';
import { type Cell, inReach, REACH_DOWN, REACH_SIDE, REACH_UP } from './path.ts';
import { AIR, type BlockId, LAVA, type Realm, solid } from './world.ts';

export interface Target extends Cell {
  kind: 'punch' | 'place';
  /** Punch: the face toward the avatar. Place: from the block it rests on into the cell. */
  n: readonly [number, number, number];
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

export function feetCell(b: Body): Cell {
  return { x: Math.floor(b.x), y: b.y, z: Math.floor(b.z) };
}

/** A block the fist can punch: solid and not the bottom layer. */
export function punchable(r: Realm, c: Cell): boolean {
  return solid(r.get(c.x, c.y, c.z)) && c.y > 0;
}

/** A cell a block can go into: inside, empty (lava may be filled), clear of the body, next to a block. Returns the support face or null. */
export function placeable(r: Realm, c: Cell, b: Body): readonly [number, number, number] | null {
  if (!r.inside(c.x, c.y, c.z)) return null;
  const id = r.get(c.x, c.y, c.z);
  if (id !== AIR && id !== LAVA) return null;
  for (const k of bodyCells(b)) if (k.x === c.x && k.z === c.z && (c.y === k.y || c.y === k.y + 1)) return null;
  for (const [nx, ny, nz] of FACES) if (solid(r.get(c.x - nx, c.y - ny, c.z - nz))) return [nx, ny, nz];
  return null;
}

/** The ONE target for this tool, or null. `face` = the facing on the ground (need not be unit length). */
export function pickTarget(r: Realm, b: Body, face: { x: number; z: number }, tool: 'fist' | BlockId): Target | null {
  const feet = feetCell(b);
  const fl = Math.hypot(face.x, face.z) || 1;
  const fx = face.x / fl;
  const fz = face.z / fl;
  // The aim point (relative to the feet): a punch aims a bit ahead at knee height, a place at the cell right in front.
  const ax = fist(tool) ? fx * 0.9 : fx;
  const az = fist(tool) ? fz * 0.9 : fz;
  const ay = fist(tool) ? 0.6 : 0.5;
  let best: Target | null = null;
  let bestS = Infinity;
  for (let dy = -REACH_DOWN; dy <= REACH_UP; dy++)
    for (let dz = -REACH_SIDE; dz <= REACH_SIDE; dz++)
      for (let dx = -REACH_SIDE; dx <= REACH_SIDE; dx++) {
        const c = { x: feet.x + dx, y: feet.y + dy, z: feet.z + dz };
        const rx = c.x + 0.5 - b.x;
        const rz = c.z + 0.5 - b.z;
        const ry = c.y + 0.5 - b.y;
        if (rx * fx + rz * fz < BEHIND) continue;
        let n: readonly [number, number, number] | null;
        if (fist(tool)) {
          if (!punchable(r, c)) continue;
          n = towardBody(r, c, -rx, 0.9 - ry, -rz);
        } else n = placeable(r, c, b);
        if (!n) continue;
        const s = Math.hypot(rx - ax, ry - ay, rz - az);
        if (s < bestS) {
          bestS = s;
          best = { ...c, kind: fist(tool) ? 'punch' : 'place', n };
        }
      }
  return best;
}

/** Is this (punch or place) target still in reach and valid? (A tapped target stays until it is not.) */
export function stillValid(r: Realm, b: Body, t: Target): boolean {
  if (!inReach(feetCell(b), t)) return false;
  return t.kind === 'punch' ? punchable(r, t) : placeable(r, t, b) !== null;
}

function fist(tool: 'fist' | BlockId): tool is 'fist' {
  return tool === 'fist';
}

/** The open face of block c that looks most toward (vx, vy, vz); null when the block is buried (no open face). */
function towardBody(r: Realm, c: Cell, vx: number, vy: number, vz: number): readonly [number, number, number] | null {
  let best: readonly [number, number, number] | null = null;
  let bestD = -Infinity;
  for (const f of FACES) {
    if (solid(r.get(c.x + f[0], c.y + f[1], c.z + f[2]))) continue;
    const d = f[0] * vx + f[1] * vy + f[2] * vz;
    if (d > bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

/** A kept target (tapped, or while Action is held) is let go once the avatar walked this far (blocks): the one in front wins again. */
export const KEEP_MOVE = 0.5;

/** Which ONE target is highlighted: the one in front, except that a tapped or held one stays while it is valid and you stand still. */
export class Aim {
  target: Target | null = null;
  private kept: { x: number; z: number } | null = null;

  /** A tap on something in reach makes it THE target. */
  lock(t: Target, b: Body): void {
    this.target = t;
    this.kept = { x: b.x, z: b.z };
  }

  clear(): void {
    this.target = null;
    this.kept = null;
  }

  update(r: Realm, b: Body, face: { x: number; z: number }, tool: 'fist' | BlockId, held: boolean): Target | null {
    const t = this.target;
    const same = t !== null && (t.kind === 'punch') === fist(tool);
    if (t && same && this.kept && Math.hypot(b.x - this.kept.x, b.z - this.kept.z) < KEEP_MOVE && stillValid(r, b, t)) return t;
    this.target = pickTarget(r, b, face, tool);
    // While Action is held the new pick is kept too (a swinging avatar must not flicker between two blocks).
    this.kept = held && this.target ? { x: b.x, z: b.z } : null;
    return this.target;
  }
}
