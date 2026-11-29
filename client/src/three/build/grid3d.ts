// The build grid in 3D (BG1): faint lines on every floor cell edge while building or placing, and the kitchen annex tinted
// (staff only for guests; the owner may build there). Drawing only; the cells come from the shared room rules.
import * as THREE from 'three';
import { BUILD_CELL, rectInsideFloor, roomAnnex, type Room } from '@pixel-hotel/shared';

const Y = 0.012;

export class Grid3d {
  readonly group = new THREE.Group();
  private readonly lineMat = new THREE.LineBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0.22, depthWrite: false });
  private readonly tintMat = new THREE.MeshBasicMaterial({ color: 0x8fd3ff, transparent: true, opacity: 0.1, depthWrite: false });

  constructor(scene: THREE.Scene) {
    this.group.visible = false;
    this.group.renderOrder = 2;
    scene.add(this.group);
  }

  setRoom(room: Room): void {
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      if (c instanceof THREE.Mesh || c instanceof THREE.LineSegments) c.geometry.dispose();
    }
    const on = (c: number, r: number): boolean => rectInsideFloor(room, { x: c * BUILD_CELL, y: r * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL });
    const cols = Math.ceil(room.w / BUILD_CELL);
    const rows = Math.ceil(room.h / BUILD_CELL);
    const pts: number[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!on(c, r)) continue;
        // Each cell draws its top and left edge, plus the right / bottom edge where no floor cell follows.
        pts.push(c, Y, r, c + 1, Y, r, c, Y, r, c, Y, r + 1);
        if (!on(c + 1, r)) pts.push(c + 1, Y, r, c + 1, Y, r + 1);
        if (!on(c, r + 1)) pts.push(c, Y, r + 1, c + 1, Y, r + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.group.add(new THREE.LineSegments(geo, this.lineMat));
    const annex = roomAnnex(room);
    if (annex) {
      const tint = new THREE.Mesh(new THREE.PlaneGeometry(annex.w / BUILD_CELL, annex.h / BUILD_CELL), this.tintMat);
      tint.rotation.x = -Math.PI / 2;
      tint.position.set((annex.x + annex.w / 2) / BUILD_CELL, Y - 0.002, (annex.y + annex.h / 2) / BUILD_CELL);
      this.group.add(tint);
    }
  }

  set visible(v: boolean) {
    this.group.visible = v;
  }
}
