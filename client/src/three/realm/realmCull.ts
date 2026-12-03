// G2-1 GEN 2 CHUNK CULLING (3 Dec): ONE view test per frame for everything the realm draws per column chunk (terrain, water, pieces,
// trees, plants, drops). A box is drawn when it is inside the camera's frustum AND nearer than the fog's far end (HAZE.far: beyond it a
// pixel is the sky colour, the same as the background, so nothing that far can show). A box that CASTS a shadow is also kept while its
// shadow can fall into the view: the box swept along the sun's direction down to the floor. Hidden objects (visible = false) skip the
// shadow pass too, which is where most of the island's triangles went. Pure on three.js maths (no scene, no renderer); tests next to it.
import * as THREE from 'three';

/** Where the realm's sun stands relative to the avatar (realm3d.ts frame(); the shadow direction for the sweep). */
export const REALM_SUN_OFFSET = { x: -2, y: 22, z: 14 } as const;
/** Extra view depth past the fog's far end before a box counts as gone (rounding, the water's wave). */
export const CULL_FAR_PAD = 1;
/** The lowest y a shadow can land on (the island's floor: the sea bed is above it). */
export const CULL_FLOOR_Y = 0;

const tmpBox = new THREE.Box3();
const tmpM = new THREE.Matrix4();

/** The smallest view depth (distance along the camera's forward axis from the camera) of any corner of `box`. */
export function minDepth(box: THREE.Box3, camPos: THREE.Vector3, fwd: THREE.Vector3): number {
  const x = fwd.x >= 0 ? box.min.x : box.max.x;
  const y = fwd.y >= 0 ? box.min.y : box.max.y;
  const z = fwd.z >= 0 ? box.min.z : box.max.z;
  return (x - camPos.x) * fwd.x + (y - camPos.y) * fwd.y + (z - camPos.z) * fwd.z;
}

/**
 * `box` grown to hold every point of its shadow: the box moved along `light` (the direction the light travels, y < 0) until its top
 * reaches `floorY`, joined with the box itself (the straight sweep between the two lies inside that AABB). Writes `out`.
 */
export function sweepBox(box: THREE.Box3, light: THREE.Vector3, floorY: number, out: THREE.Box3): THREE.Box3 {
  out.copy(box);
  if (light.y >= -1e-6 || box.max.y <= floorY) return out;
  const s = (box.max.y - floorY) / -light.y;
  out.min.x = Math.min(box.min.x, box.min.x + light.x * s);
  out.max.x = Math.max(box.max.x, box.max.x + light.x * s);
  out.min.z = Math.min(box.min.z, box.min.z + light.z * s);
  out.max.z = Math.max(box.max.z, box.max.z + light.z * s);
  out.min.y = Math.min(box.min.y, floorY);
  return out;
}

/** The world box of column chunk (cx, cz) (size cells a side), y from y0 to y1, grown by `pad` cells round the sides. */
export function chunkBox(cx: number, cz: number, size: number, y0: number, y1: number, pad: number, out: THREE.Box3): THREE.Box3 {
  out.min.set(cx * size - pad, y0, cz * size - pad);
  out.max.set((cx + 1) * size + pad, y1, (cz + 1) * size + pad);
  return out;
}

/** The test a culled part asks: is this world box needed this frame (casts = it throws a sun shadow)? */
export type BoxNeeded = (box: THREE.Box3, casts: boolean) => boolean;

export class RealmView {
  readonly frustum = new THREE.Frustum();
  readonly camPos = new THREE.Vector3();
  readonly fwd = new THREE.Vector3(0, 0, -1);
  /** The direction the sun's light travels (unit). */
  readonly light = new THREE.Vector3(-REALM_SUN_OFFSET.x, -REALM_SUN_OFFSET.y, -REALM_SUN_OFFSET.z).normalize();
  /** Boxes whose nearest corner lies deeper than this are gone (Infinity = no distance test). */
  far = Infinity;
  /** Off = every box is needed (the old look; ?cull=off). */
  enabled = true;
  /** Asked / kept since the last update (?stats). */
  asked = 0;
  kept = 0;

  /** Reads the camera (call once a frame after the camera moved, before the parts ask). `far` = the fog's far end. */
  update(camera: THREE.Camera, far: number): void {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(tmpM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.camPos.setFromMatrixPosition(camera.matrixWorld);
    camera.getWorldDirection(this.fwd);
    this.far = far + CULL_FAR_PAD;
    this.asked = 0;
    this.kept = 0;
  }

  /** In the frustum and not past the fog. */
  sees(box: THREE.Box3): boolean {
    return minDepth(box, this.camPos, this.fwd) <= this.far && this.frustum.intersectsBox(box);
  }

  /** Drawn this frame: seen, or (casts) its shadow can be. */
  needs: BoxNeeded = (box, casts) => {
    this.asked++;
    const ok = !this.enabled || this.sees(box) || (casts && this.sees(sweepBox(box, this.light, CULL_FLOOR_Y, tmpBox)));
    if (ok) this.kept++;
    return ok;
  };
}
