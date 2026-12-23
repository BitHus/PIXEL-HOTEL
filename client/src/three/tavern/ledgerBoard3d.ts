// THE CHALK ON THE CELLAR'S LEDGER BOARD (R22-KITCHEN-2): one round chalk mark per filled cask, in the metal of its stage (the same colours as
// the casks' own labels), a bigger one when it is ready; a dull ring stands for an empty place. The slate itself is part of the room
// (room/shell/cellarShell.ts); World.ledgerBoard() says where it hangs, or null while its wall is down. One instanced mesh.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { BOARD_H, BOARD_W } from '../room/shell/cellarShell.ts';
import { CASK_LABEL_COLOR } from './caskLabels3d.ts';
import type { LedgerRow } from '../../ui/ledgerText.ts';

const COLS = 4;
const ROWS = 2;
export const BOARD_MARKS = COLS * ROWS;

/** Pure: the marks from the board's middle (x right, y up, world units), ready casks first. */
export function boardMarks(rows: readonly Pick<LedgerRow, 'tier' | 'best'>[]): { x: number; y: number; r: number; color: PaletteName }[] {
  return Array.from({ length: BOARD_MARKS }, (_, i) => {
    const row = rows[i];
    return {
      x: ((i % COLS) - (COLS - 1) / 2) * (BOARD_W / (COLS + 0.6)),
      y: (Math.floor(i / COLS) === 0 ? 1 : -1) * BOARD_H * 0.2,
      r: !row ? 0.022 : row.best ? 0.078 : 0.058,
      color: row ? CASK_LABEL_COLOR[row.tier] : 'slate',
    };
  });
}

export class LedgerBoard3d {
  readonly mesh: THREE.InstancedMesh;
  private readonly box = new THREE.Box3();
  private readonly hit = new THREE.Vector3();
  private key = '';

  constructor(parent: THREE.Object3D) {
    this.mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.012, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial(), BOARD_MARKS);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
    this.mesh.userData.dynamic = true;
    parent.add(this.mesh);
  }

  sync(at: THREE.Vector3 | null, rows: readonly LedgerRow[]): void {
    this.mesh.visible = at !== null;
    if (!at) return;
    const marks = boardMarks(rows);
    const key = JSON.stringify([at.x, at.y, marks]);
    if (key === this.key) return;
    this.key = key;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    marks.forEach((k, i) => {
      this.mesh.setMatrixAt(i, m.makeScale(k.r, k.r, 1).setPosition(at.x + k.x, at.y + k.y, at.z));
      this.mesh.setColorAt(i, c.set(hex(k.color)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** True when the ray is on the board (a little room round it for a finger). */
  under(ray: THREE.Raycaster, at: THREE.Vector3 | null): boolean {
    if (!at) return false;
    this.box.setFromCenterAndSize(at, this.hit.set(BOARD_W + 0.2, BOARD_H + 0.24, 0.3));
    return ray.ray.intersectsBox(this.box);
  }
}
