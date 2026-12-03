// W2 TAVERN FRONT, the PURE part (docs/PLAN-WORLD-BLEND.md): where the tavern front stands on its plot, which side faces the doorstep, how high
// its base is, what the footing must hide, where the lit door trigger and the doorstep are, and where the shaft / pond markers stand.
// No three.js here: tavernFront3d.ts draws it, realm3d.ts wires it.
import { topSolid, tavernPlot, type RealmCell, type RealmGrid, type RealmPlot } from '@pixel-hotel/shared';

/** The ground a body stands on in this column (top solid block + 1), or -1 when the column is empty. */
export function groundY(g: RealmGrid, x: number, z: number): number {
  const t = topSolid(g, x, z);
  return t < 0 ? -1 : t + 1;
}

export interface FrontPlan {
  plot: RealmPlot;
  /** The side the front (door) faces: 'south' = +z (the tavern lies north of the doorstep), 'north' = -z. */
  side: 'south' | 'north';
  /** The floor level of the front = the doorstep ground. */
  baseY: number;
  /** Lowest / highest ground under the footprint: the footing reaches down to the first, the walls start above the second's overhang. */
  minY: number;
  maxY: number;
  /** Where the avatar arrives (cell, standing level); it faces away from the front. */
  doorstep: RealmCell;
  /** The facing (radians, atan2(dx, dz) as the character uses it) that looks away from the front. */
  awayYaw: number;
  /** The lit door's trigger cell: the footprint's front row at the doorstep column (walking into it = back to the tavern). */
  door: RealmCell;
  /** The door's centre, local to the plot centre, along x (cells). */
  doorLocalX: number;
  shaft: { x: number; z: number; y: number };
  pond: { x: number; z: number; y: number };
}

/** The whole front plan of a land: pure, from the grid. */
export function frontPlan(g: RealmGrid): FrontPlan {
  const p = tavernPlot(g);
  const side = p.tavern.z0 >= p.door.z ? 'north' : 'south';
  let minY = Infinity;
  let maxY = -Infinity;
  for (let z = p.tavern.z0; z < p.tavern.z0 + p.tavern.d; z++)
    for (let x = p.tavern.x0; x < p.tavern.x0 + p.tavern.w; x++) {
      const y = groundY(g, x, z);
      if (y < 0) continue;
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  const baseY = Math.max(0, groundY(g, p.door.x, p.door.z));
  if (!Number.isFinite(minY)) minY = baseY;
  if (!Number.isFinite(maxY)) maxY = baseY;
  const frontZ = side === 'south' ? p.tavern.z0 + p.tavern.d - 1 : p.tavern.z0;
  const mid = (q: RealmPlot): { x: number; z: number; y: number } => {
    const x = q.x0 + Math.floor(q.w / 2);
    const z = q.z0 + Math.floor(q.d / 2);
    return { x, z, y: Math.max(0, groundY(g, x, z)) };
  };
  return {
    plot: p.tavern,
    side,
    baseY,
    minY,
    maxY,
    doorstep: { x: p.door.x, y: baseY, z: p.door.z },
    // The avatar arrives looking out, the way the front faces (south = +z = yaw 0).
    awayYaw: side === 'south' ? 0 : Math.PI,
    door: { x: p.door.x, y: baseY, z: frontZ },
    doorLocalX: p.door.x + 0.5 - (p.tavern.x0 + p.tavern.w / 2),
    shaft: mid(p.shaft),
    pond: mid(p.pond),
  };
}

/** How tall the stone footing must be so the front floats over no gap: from the lowest ground to just over the base (0 when the ground is level). */
export function footingHeight(plan: Pick<FrontPlan, 'minY' | 'baseY'>): number {
  return Math.max(0, plan.baseY - plan.minY);
}

/** The window panes' local x offsets (cells from the plot centre): two on each side of the door, only the ones that fit in the wall. */
export function windowOffsets(plotW: number, doorLocalX: number): number[] {
  const out: number[] = [];
  for (const o of [-2.6, 2.6, -4.2, 4.2]) {
    const x = doorLocalX + o;
    if (Math.abs(x) <= plotW / 2 - 0.9) out.push(x);
  }
  return out;
}

/** The roof is gone (0) while the avatar is within this many cells of the building's footprint, and fully back (1) beyond ROOF_FADE_FAR. */
export const ROOF_FADE_NEAR = 5;
export const ROOF_FADE_FAR = 8;
/** Behind the back wall the roof stays gone this deep and this far to each side of the footprint (cells). */
export const ROOF_BEHIND_DEPTH = 14;
export const ROOF_BEHIND_SIDE = 4;

/**
 * TESTER 3 DEC #2: the big roof covered 50 to 65% of the screen at the realm spawn. Its opacity for an avatar at `feet` (cells): 0 close to
 * the building (dollhouse cut), a smooth ramp to 1 beyond ROOF_FADE_FAR (distance to the plot rectangle, 0 inside it).
 */
export function roofOpacity(plot: RealmPlot, feet: { x: number; z: number }, side?: 'south' | 'north'): number {
  const dx = Math.max(plot.x0 - feet.x, 0, feet.x - (plot.x0 + plot.w));
  const dz = Math.max(plot.z0 - feet.z, 0, feet.z - (plot.z0 + plot.d));
  const d = Math.hypot(dx, dz);
  const t = Math.min(1, Math.max(0, (d - ROOF_FADE_NEAR) / (ROOF_FADE_FAR - ROOF_FADE_NEAR)));
  const near = t * t * (3 - 2 * t);
  if (!side) return near;
  // BEHIND THE BUILDING (tester 3 Dec B 7): the camera looks over the front, so an avatar on the bank behind the tavern stood under the
  // big roof (seen through a speckled dither hole). The roof stays gone while the avatar is behind the back wall within ROOF_BEHIND_DEPTH
  // cells and ROOF_BEHIND_SIDE cells either side of the footprint, then ramps back over ROOF_FADE_FAR - ROOF_FADE_NEAR cells.
  const behind = side === 'south' ? plot.z0 - feet.z : feet.z - (plot.z0 + plot.d);
  if (behind <= 0) return near;
  const out = Math.hypot(Math.max(dx - ROOF_BEHIND_SIDE, 0), Math.max(behind - ROOF_BEHIND_DEPTH, 0));
  const u = Math.min(1, out / (ROOF_FADE_FAR - ROOF_FADE_NEAR));
  return Math.min(near, u * u * (3 - 2 * u));
}
