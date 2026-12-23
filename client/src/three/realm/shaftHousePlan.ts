// W7 SHAFT HOUSE, the PURE part (docs/PLAN-WORLD-BLEND.md W7): where the hut over the mine shaft stands on the shaft plot of the land, which
// face carries the mine door (the lit mine-cart doorway) and which side the crypt door, where their trigger cells are (walking into one = that
// run's entry), how high the hut's floor is and how far its stone footing must reach down. No three.js here: shaftHouse3d.ts draws and wires it.
import { levelLock } from '../game/lockText.ts';
import { MINE_UNLOCK_LEVEL, tavernPlot, inPlot, type RealmCell, type RealmGrid, type RealmPlot } from '@pixel-hotel/shared';
import { groundY } from './tavernFrontPlan.ts';

/** A face of the hut: its outward direction in cells and its yaw (atan2(dx, dz): south = +z = 0, east = +x = PI/2). */
export interface HutFace {
  dx: number;
  dz: number;
  yaw: number;
}

export const FACES = {
  south: { dx: 0, dz: 1, yaw: 0 },
  east: { dx: 1, dz: 0, yaw: Math.PI / 2 },
  west: { dx: -1, dz: 0, yaw: -Math.PI / 2 },
  north: { dx: 0, dz: -1, yaw: Math.PI },
} as const satisfies Record<string, HutFace>;
export type FaceName = keyof typeof FACES;

/** The mine door prefers the south face, the crypt door the east one: the start camera (yaw PI/4, from the south-east) sees both. */
const MINE_ORDER: readonly FaceName[] = ['south', 'east', 'west', 'north'];
const CRYPT_ORDER: readonly FaceName[] = ['east', 'west', 'south', 'north'];

export interface ShaftPlan {
  plot: RealmPlot;
  /** The hut's floor level = the ground at the mine door's trigger cell. */
  baseY: number;
  /** Lowest ground under the footprint (the footing reaches down to it). */
  minY: number;
  mineFace: FaceName;
  cryptFace: FaceName;
  /** The crypt door's side seen from the mine face: +1 = the hut's local +x (yaw + PI/2), -1 = local -x. */
  cryptSide: 1 | -1;
  /** Trigger cells (the footprint's edge cell in the middle of that face, y = the ground there). */
  mineDoor: RealmCell;
  cryptDoor: RealmCell;
}

/** The middle cell of the footprint's edge on this face. */
export function edgeCell(p: RealmPlot, f: FaceName): { x: number; z: number } {
  const F = FACES[f];
  const cx = p.x0 + Math.floor(p.w / 2);
  const cz = p.z0 + Math.floor(p.d / 2);
  return { x: cx + F.dx * Math.floor(p.w / 2), z: cz + F.dz * Math.floor(p.d / 2) };
}

/** A face can carry a door when the cell just outside it is land a body can stand on (ground within one step of the door cell) and no other plot. */
export function faceOpen(g: RealmGrid, p: RealmPlot, f: FaceName, others: readonly RealmPlot[]): boolean {
  const e = edgeCell(p, f);
  const ox = e.x + FACES[f].dx;
  const oz = e.z + FACES[f].dz;
  if (others.some((q) => inPlot(q, ox, oz))) return false;
  const out = groundY(g, ox, oz);
  const at = groundY(g, e.x, e.z);
  return out >= 0 && at >= 0 && Math.abs(out - at) <= 1;
}

/** The whole plan of the hut on this land: pure, from the grid. */
export function shaftPlan(g: RealmGrid): ShaftPlan {
  const t = tavernPlot(g);
  const p = t.shaft;
  const others = [t.tavern, t.pond];
  const mineFace = MINE_ORDER.find((f) => faceOpen(g, p, f, others)) ?? 'south';
  const perp = (f: FaceName): boolean => FACES[f].dx * FACES[mineFace].dx + FACES[f].dz * FACES[mineFace].dz === 0;
  const cryptFace = CRYPT_ORDER.find((f) => perp(f) && faceOpen(g, p, f, others)) ?? CRYPT_ORDER.find(perp)!;
  // local +x of a hut turned by yaw is the face at yaw + PI/2 (rotation about y: (x, z) -> (x cos + z sin, -x sin + z cos)).
  const plusX = { dx: Math.cos(FACES[mineFace].yaw), dz: -Math.sin(FACES[mineFace].yaw) };
  const cryptSide: 1 | -1 = Math.round(plusX.dx) === FACES[cryptFace].dx && Math.round(plusX.dz) === FACES[cryptFace].dz ? 1 : -1;
  const cell = (f: FaceName): RealmCell => {
    const e = edgeCell(p, f);
    return { x: e.x, y: Math.max(0, groundY(g, e.x, e.z)), z: e.z };
  };
  const mineDoor = cell(mineFace);
  let minY = Infinity;
  for (let z = p.z0; z < p.z0 + p.d; z++)
    for (let x = p.x0; x < p.x0 + p.w; x++) {
      const y = groundY(g, x, z);
      if (y >= 0) minY = Math.min(minY, y);
    }
  return { plot: p, baseY: mineDoor.y, minY: Number.isFinite(minY) ? Math.min(minY, mineDoor.y) : mineDoor.y, mineFace, cryptFace, cryptSide, mineDoor, cryptDoor: cell(cryptFace) };
}

/** The mine's lock reason, the same words as its Travel card (runs3d registerRun 'mine'); null = open. */
export function mineLockText(level: number): string | null {
  return level < MINE_UNLOCK_LEVEL ? levelLock(level, MINE_UNLOCK_LEVEL).locked : null;
}
