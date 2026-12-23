// R21-CELLAR-1a CASK LABELS (vault 'Herberg, keuken en kelder opnieuw' 3, 'Rijpen: alleen het zien'): one small plate per filled cask slot on
// the front of its keg rack, in the metal of its stage: fresh = a bare chalk label, aged = bronze, vintage = silver, reserve = gold. No text,
// no time above the cask: the label alone says how old it is (the bag rim keeps saying how rare). One instanced mesh = one draw call, no
// shadow. Placeholder geometry: the artist's package 4 makes the seals and the fill ring.
import * as THREE from 'three';
import type { CaskTier, PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

/** The label colour per stage (the rank ladder bronze / silver / gold; fresh = chalk). */
export const CASK_LABEL_COLOR: Record<CaskTier, PaletteName> = { fresh: 'cream', aged: 'rust', vintage: 'silver', reserve: 'gold' };
/** The most labels drawn at once (racks in one room x slots). */
export const CASK_LABEL_MAX = 24;
/** Plate size (world units) and the gap between slots along the rack. */
const PLATE = { w: 0.16, h: 0.11, d: 0.02 };
const SLOT_GAP = 0.32;
const BEST = new THREE.Vector3(1.6, 1.6, 1.6);

export interface CaskLabelSpot {
  rackUid: number;
  /** Offset along the rack front from its middle (world units). */
  dx: number;
  color: PaletteName;
  /** As good as this rack makes it: a bigger seal, collect it. */
  best?: boolean;
}

/** One filled cask slot and its stage (casks3d.ts computes the stage with shared caskTier). */
export interface CaskLabelInput {
  rackUid: number;
  slot: number;
  tier: CaskTier;
  best?: boolean;
}

/** Pure: a label per filled slot of the racks in `rackUids`, spread along the rack (slot 0 left of `slots`), coloured by stage. */
export function caskLabelSpots(casks: readonly CaskLabelInput[], rackUids: ReadonlySet<number>, slots: number): CaskLabelSpot[] {
  return casks
    .filter((v) => rackUids.has(v.rackUid))
    .slice(0, CASK_LABEL_MAX)
    .map((v) => ({ rackUid: v.rackUid, dx: (v.slot - (Math.max(1, slots) - 1) / 2) * SLOT_GAP, color: CASK_LABEL_COLOR[v.tier], ...(v.best ? { best: true } : {}) }));
}

/** The labels of one room: `sync` places them from the cask views and each rack's top point (RoomView3d.topOf). */
export class CaskLabels3d {
  readonly mesh: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly c = new THREE.Color();

  constructor(parent: THREE.Object3D) {
    const geo = new THREE.BoxGeometry(PLATE.w, PLATE.h, PLATE.d);
    const material = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.35 });
    this.mesh = new THREE.InstancedMesh(geo, material, CASK_LABEL_MAX);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }

  sync(spots: readonly CaskLabelSpot[], topOf: (uid: number) => THREE.Vector3 | null): void {
    let n = 0;
    for (const s of spots) {
      const top = topOf(s.rackUid);
      if (!top) continue;
      // Hanging just under the rack's top edge, on its front (racks face the room).
      this.m.makeTranslation(top.x + s.dx, top.y - 0.28, top.z + 0.3);
      if (s.best) this.m.scale(BEST);
      this.mesh.setMatrixAt(n, this.m);
      this.mesh.setColorAt(n, this.c.set(hex(s.color)));
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
