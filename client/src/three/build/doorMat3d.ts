// TESTER 7 DEC MED-1 (the floor part): a floor piece whose ghost sits on the door mat (the door zone, where nothing can ever go) says
// so: the whole mat lights up with red keep-clear stripes and a tag over the ghost names the reason. A red ghost alone, often under
// the avatar's feet on arrival, did not read as "refused here". Drawing only; the shared placing rules decide what fits.
import * as THREE from 'three';
import { doorZoneRect, footprintRect, rectsOverlap, type FurnitureType, type Placement, type Room } from '@pixel-hotel/shared';
import { U } from '../kit.ts';

export const DOOR_MAT_TAG = 'Keep the door mat free';

/** True when the planned ghost is refused AND stands on the door mat (floor pieces only: wall pieces and surface tops are not on it). */
export function ghostOnDoorMat(room: Room, type: FurnitureType, plan: Placement | null): boolean {
  if (!plan || plan.ok || type.wall || plan.onItemUid !== null) return false;
  return rectsOverlap(footprintRect(plan, type), doorZoneRect(room));
}

/** Above the floor, the build grid and the door mat rug; under the ghost's own models. */
const MAT_Y = 0.045;

/** Diagonal keep-clear stripes in a bold frame (one canvas, 64 px = the 2 x 2 cells of the mat). */
function stripes(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(58,13,18,0.62)';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(228,59,68,0.95)';
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x += 2) if ((x + y) % 16 < 6) g.fillRect(x, y, 2, 1);
  g.fillStyle = '#ff9aa0';
  for (const [x, y, w, h] of [[0, 0, 64, 3], [0, 61, 64, 3], [0, 0, 3, 64], [61, 0, 3, 64]] as const) g.fillRect(x, y, w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class DoorMat3d {
  private readonly mesh: THREE.Mesh;

  constructor(scene: THREE.Object3D) {
    const mat = new THREE.MeshBasicMaterial({ map: stripes(), transparent: true, depthWrite: false, fog: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat);
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Lights the mat of this room (null = off). */
  set(room: Room | null): void {
    this.mesh.visible = room !== null;
    if (!room) return;
    const z = doorZoneRect(room);
    this.mesh.scale.set(z.w / U, 1, z.h / U);
    this.mesh.position.set((z.x + z.w / 2) / U, MAT_Y, (z.y + z.h / 2) / U);
  }
}
