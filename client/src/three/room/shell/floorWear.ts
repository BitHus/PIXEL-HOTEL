import * as THREE from 'three';
import { BUILD_CELL, doorX, doorY, roomApart, startSpotsOf, type Room } from '@pixel-hotel/shared';

type FloorTile = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
const materials = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();

// Keep the cached plank texture and one batch. Other rooms still use the original material.
function wornPlanks(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let mat = materials.get(base);
  if (!mat) {
    mat = base.clone();
    mat.vertexColors = true;
    materials.set(base, mat);
  }
  return mat;
}

/** Years of traffic from the door to the old bar. Baked once into the existing plank tops. */
export function createFloorWear(room: Room) {
  if (room.kind !== 'shop' || room.floorStyle !== 'bare') return null;
  const back = roomApart(room);
  const first = back ? (back.zone.y + back.zone.h) / BUILD_CELL : 0;
  const width = room.w / BUILD_CELL;
  const entry = doorX(room) / BUILD_CELL;
  const front = doorY(room) / BUILD_CELL;
  const spots = startSpotsOf(room);
  const counter = spots?.bar && spots.bar_end ? (spots.bar.x + spots.bar_end.x) / (2 * BUILD_CELL) : entry;
  const aisle = spots?.bar ? spots.bar.y / BUILD_CELL + 2 : front * 0.4;

  return (tile: FloorTile, c: number, r: number, style: string): void => {
    if (style !== 'bare') return;
    tile.material = wornPlanks(tile.material);
    // mergeStatic supplies neutral white on uncoloured planks in the same batch.
    if (r < first || room.floorCells?.[c + ',' + r] !== undefined) return;

    const pos = tile.geometry.getAttribute('position');
    const normal = tile.geometry.getAttribute('normal');
    const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3);
    for (let i = 0; i < pos.count; i++) {
      if (normal.getY(i) < 0.99) continue;
      // World-space corner samples meet exactly across adjoining cells.
      const x = pos.getX(i), z = pos.getZ(i);
      const t = THREE.MathUtils.smoothstep(z, aisle, front);
      const dx = x - THREE.MathUtils.lerp(counter, entry, t);
      const dz = z - aisle;
      const lane = Math.exp(-0.45 * (dx * dx + Math.min(0, dz) ** 2));
      const bar = Math.exp(-0.055 * (x - counter) ** 2 - 0.6 * dz * dz);
      const wear = Math.max(lane, bar);
      const edge = Math.min(x, width - x, z - first, front - z);
      const rim = (1 - THREE.MathUtils.smoothstep(edge, 0, 1.8)) * (1 - wear);
      const grain = 0.055 * Math.sin(2.4 * x + 5.7 * z) * Math.cos(1.7 * z);
      const oak = 0.98 + grain * 0.5 - 0.2 * rim; // 24 Dec: the edges stay readable at night
      colors.setXYZ(i, oak + 0.26 * wear, oak + 0.28 * wear, oak + 0.28 * wear);
    }
    tile.geometry.setAttribute('color', colors);
  };
}
