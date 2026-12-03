// D-TR14 AISLE CHECK look: faint red cells where guests' routes are cut or pinched (shared aisleCheck decides; advice only, placing is never refused).
// aislePlan is pure (tested); AisleTint3d draws it with one pooled flat quad per cell and one shared material.
import * as THREE from 'three';
import { aisleCheck, type AisleCell, type FurnitureItem, type Room } from '@pixel-hotel/shared';
import { BUILD_CELL } from '@pixel-hotel/shared';
import { U } from '../kit.ts';

export interface AislePlan {
  cells: AisleCell[];
  line: string | null;
}

/** The report for the room as it is (plus the ghost, minus the item being moved). Outside the tavern: nothing. */
export function aislePlan(room: Room, items: readonly FurnitureItem[], ghost: FurnitureItem | null, exceptUid: number | null): AislePlan {
  if (room.kind !== 'shop') return { cells: [], line: null };
  const base = exceptUid === null ? items : items.filter((i) => i.uid !== exceptUid);
  const rep = aisleCheck(room, ghost ? [...base, ghost] : base);
  return { cells: rep.cells, line: rep.line };
}

const GEO = new THREE.PlaneGeometry(1, 1);

export class AisleTint3d {
  private readonly group = new THREE.Group();
  private readonly pool: THREE.Mesh[] = [];
  private readonly mat = new THREE.MeshBasicMaterial({ color: 0xe43b44, transparent: true, opacity: 0.28, depthWrite: false });

  constructor(scene: THREE.Scene) {
    this.group.visible = false;
    scene.add(this.group);
  }

  set(cells: readonly AisleCell[]): void {
    while (this.pool.length < cells.length) {
      const m = new THREE.Mesh(GEO, this.mat);
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 2;
      this.pool.push(m);
      this.group.add(m);
    }
    this.pool.forEach((m, i) => {
      const c = cells[i];
      m.visible = !!c;
      if (!c) return;
      const s = (BUILD_CELL / U) * 0.92;
      m.scale.set(s, s, 1);
      m.position.set(((c.c + 0.5) * BUILD_CELL) / U, 0.028, ((c.r + 0.5) * BUILD_CELL) / U);
    });
    this.group.visible = cells.length > 0;
  }
}
