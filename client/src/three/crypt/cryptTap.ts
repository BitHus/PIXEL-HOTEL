import type { Mesh, Object3D, Raycaster } from 'three';
import { DUNGEON_BLOCK, type DecorProp, type DungeonRun } from '@pixel-hotel/shared';

type Target = { kind: 'enemy' | 'chest' | 'smash'; id: number };

/** Test the visible models before using finger slack. Ignore labels and translucent ground effects. */
export function directCryptHit(ray: Raycaster, targets: (Target & { root: Object3D | null })[]): Target | null {
  let best: Target | null = null;
  let distance = Infinity;
  for (const { kind, id, root } of targets) {
    root?.traverseVisible((part) => {
      const mesh = part as Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material;
      if (!Array.isArray(mat) && (!mat.visible || mat.opacity < 1)) return;
      const hit = ray.intersectObject(mesh, false)[0];
      if (hit && hit.distance < distance) {
        distance = hit.distance;
        best = { kind, id };
      }
    });
  }
  return best;
}

/** Finger slack for a solid thing (CSS px): small, so the floor beside it stays easy to hit. */
const SOLID_TAP_PX = 22;
/** You stand beside it (px, to its middle). */
const SOLID_REACH_PX = DUNGEON_BLOCK * 1.6;

/** WHAT CAN I HIT (1 Jan): the solid thing beside you under a tap (a barrel, a shelf, a statue): it never breaks, and a tap on it says so.
 *  `skip` = the floor's landmark, which answers by itself. Farther off = null: the tap walks, as before. */
export function solidUnder(run: Pick<DungeonRun, 'map' | 'player'>, skip: DecorProp | null, screenOf: (d: DecorProp) => { x: number; y: number }, at: { x: number; y: number }): DecorProp | null {
  let best: DecorProp | null = null;
  let bestD = SOLID_TAP_PX;
  for (const d of run.map.decor ?? []) {
    if (!d.solid || (skip && d.c === skip.c && d.r === skip.r)) continue;
    if (Math.hypot((d.c + 0.5) * DUNGEON_BLOCK - run.player.x, (d.r + 0.5) * DUNGEON_BLOCK - run.player.y) > SOLID_REACH_PX) continue;
    const s = screenOf(d);
    const far = Math.hypot(s.x - at.x, s.y - at.y);
    if (far < bestD) {
      bestD = far;
      best = d;
    }
  }
  return best;
}
