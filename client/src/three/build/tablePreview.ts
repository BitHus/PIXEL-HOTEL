// F-TR5. Preview only the place settings on the surface under a decoration. Seat comfort stays on the floor.
import * as THREE from 'three';
import { getFurnitureType, isWorkingPiece, kitchenZone, tavernSeats, type FurnitureItem, type Room } from '@pixel-hotel/shared';
import { surfaceY } from '../room/roomView.ts';
import { servedPose } from '../tavern/livingTables3d.ts';

export class TablePreview3d {
  private mesh?: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();

  constructor(private readonly scene: THREE.Scene) {}

  set(room: Room, items: readonly FurnitureItem[], ghost: FurnitureItem | null, exceptUid: number | null): void {
    if (this.mesh) this.mesh.visible = false;
    if (room.kind !== 'shop' || !ghost || ghost.roomId !== room.id || ghost.onItemUid === null) return;
    const type = getFurnitureType(ghost.typeId);
    if (!type.onSurface || isWorkingPiece(type)) return;
    const table = items.find(i => i.uid === ghost.onItemUid && i.roomId === room.id && i.uid !== exceptUid);
    if (!table) return;

    // A small decoration cannot be a chair or table. Reuse the cached seating plan during a drag.
    const seats = tavernSeats(items, room.id, kitchenZone(room)).filter(s => s.tableUid === table.uid && s.uid !== exceptUid);
    if (!seats.length) return;
    if (!this.mesh || this.mesh.instanceMatrix.count < seats.length) {
      const old = this.mesh;
      old?.removeFromParent();
      old?.dispose();
      // Same outer radius as the cream dinner plate. All rims share one draw call.
      this.mesh = new THREE.InstancedMesh(
        old?.geometry ?? new THREE.RingGeometry(0.145, 0.2, 20).rotateX(-Math.PI / 2),
        old?.material ?? new THREE.MeshBasicMaterial({ color: 0xfff1cc, transparent: true, opacity: 0.94, depthWrite: false }),
        Math.max(8, seats.length),
      );
      this.mesh.name = 'table-preview';
      this.mesh.raycast = () => {};
      this.mesh.renderOrder = 2;
      this.scene.add(this.mesh);
    }
    const mesh = this.mesh;
    // Above the ghost footprint at +0.02, including surfaces higher than the standard table.
    const y = surfaceY(table.typeId) + 0.03;
    mesh.count = seats.length;
    for (const [i, seat] of seats.entries()) {
      const { x, z } = servedPose(seat, false);
      mesh.setMatrixAt(i, this.matrix.makeTranslation(x, y, z));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.visible = true;
  }
}
