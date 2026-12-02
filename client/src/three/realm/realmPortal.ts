// ONE WORLD trial (owner Q88): the door back to the tavern, standing in the realm a few cells from the spawn. Pure helpers (tested): where
// the door stands and when walking into it fires. The mesh and the wiring are in realm3d.ts.
import { isSolid, standable, topSolid, type RealmCell, type RealmGrid } from '@pixel-hotel/shared';

/** The door stands this far (cells, Chebyshev) from the spawn, so the avatar arrives in front of it and not inside it. */
export const PORTAL_DIST = 2;
/** Walking within this many cells of the door uses it. */
export const PORTAL_USE_R = 0.9;

/** A stand cell PORTAL_DIST (else 3, 4) from the spawn with open air for a 2-high door; null when nothing fits (no door then). */
export function portalCell(g: RealmGrid, spawn: RealmCell): RealmCell | null {
  for (let d = PORTAL_DIST; d <= PORTAL_DIST + 2; d++)
    for (const [dx, dz] of [[0, -1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]] as const) {
      const x = spawn.x + dx * d;
      const z = spawn.z + dz * d;
      const t = topSolid(g, x, z);
      if (t >= 0 && standable(g, x, t + 1, z) && !isSolid(g, x, t + 3, z)) return { x, y: t + 1, z };
    }
  return null;
}

/** One step of the door's trigger: it fires when the avatar (feet x, z in cells, y the level) is next to it, then stays disarmed until the avatar has left. */
export function portalStep(armed: boolean, feet: { x: number; y: number; z: number }, portal: RealmCell): { armed: boolean; fire: boolean } {
  const near = Math.hypot(feet.x - (portal.x + 0.5), feet.z - (portal.z + 0.5)) <= PORTAL_USE_R && Math.abs(feet.y - portal.y) < 1.2;
  if (armed && near) return { armed: false, fire: true };
  if (!armed && !near) return { armed: true, fire: false };
  return { armed, fire: false };
}
