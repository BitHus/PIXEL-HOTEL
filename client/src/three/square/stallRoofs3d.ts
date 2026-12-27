// WHAT A STALL'S ROOF TELLS THE REST: where its emblem badges and its snow go. The eleven real roofs are in
// stallModels3d.ts (24 Dec, from the owner's stall sheets); here is the plain cloth awning of a stall that is setting up and of the festival's stall.
import type * as THREE from 'three';
import { STALL_W, type PaletteName } from '@pixel-hotel/shared';
import { AWNING_EDGE, AWNING_FRONT, awning, awningBackY, awningSnow, type AwningCloth, type AwningShape } from './stallAwning3d.ts';

type T = THREE.Object3D;

export interface RoofLook {
  /** The middle of the emblem badge on the back; on the front only a stall that is setting up has one (an open stall's hanging sign says it). */
  front?: { y: number; z: number };
  back: { y: number; z: number };
  build(t: T, color: PaletteName): void;
  /** Midwinter: a narrow rim of snow on the ridge, never more than a third of the roof. */
  snow(t: T): void;
}

/** The plain awning; its badges hang on its aprons. */
export function roofLook(shape: AwningShape, cloth: AwningCloth = 'stripe'): RoofLook {
  return {
    front: { y: AWNING_FRONT - 0.2, z: AWNING_EDGE + 0.14 },
    back: { y: awningBackY(shape) - 0.16, z: -0.17 },
    build: (t, c) => awning(t, STALL_W, shape, cloth, c),
    snow: (t) => awningSnow(t, STALL_W, shape),
  };
}
