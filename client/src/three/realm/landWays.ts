// The ways in and out of the land as a tap sees them (gardenGate3d.ts, wayDown3d.ts): boxes round what is drawn, each with the cell to walk
// to. Plain boxes, so a small thing is easy to hit and the drawn geometry is never ray tested.
import * as THREE from 'three';
import type { RealmCell } from '@pixel-hotel/shared';

export interface WayPick {
  box: THREE.Box3;
  /** Walk here; the way fires on arrival. */
  cell: RealmCell;
}

const hit = new THREE.Vector3();

/** The nearest way along the tap ray, or null. */
export function pickWay(ray: THREE.Ray, picks: readonly WayPick[]): { cell: RealmCell; dist: number } | null {
  let best: { cell: RealmCell; dist: number } | null = null;
  for (const p of picks) {
    if (!ray.intersectBox(p.box, hit)) continue;
    const dist = hit.distanceTo(ray.origin);
    if (!best || dist < best.dist) best = { cell: p.cell, dist };
  }
  return best;
}
