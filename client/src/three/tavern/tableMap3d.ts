// D15: a tiny chart of the road from a blue inlet to a red cross. One pooled prop per tavern.
import { paletteColor, type PaletteName } from '@pixel-hotel/shared';
import * as THREE from 'three';

/** Bottom centre at the origin. The caller moves the same map between occupied tables. */
export function createTableMap3d(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const positions: number[] = [];
  const colors: number[] = [];
  // Coordinates in hundredths of a cell. Keep ink on its own panel so it follows the creases.
  const height = (x: number): number => x < -8 ? (x + 25) * 5 / 17 : x < 8 ? (8 - x) * 5 / 16 : (x - 8) * 3 / 17;
  function quad(color: PaletteName, lift: number, x0: number, z0: number, x1: number, z1: number, x2: number, z2: number, x3: number, z3: number): void {
    const ink = new THREE.Color(paletteColor(color));
    function vertex(x: number, z: number): void {
      positions.push(x / 100, (height(x) + lift) / 100, z / 100);
      colors.push(ink.r, ink.g, ink.b);
    }
    vertex(x0, z0); vertex(x1, z1); vertex(x2, z2);
    vertex(x0, z0); vertex(x2, z2); vertex(x3, z3);
  }

  for (const [left, right, shade] of [[-25, -8, 'cream'], [-8, 8, 'sand'], [8, 25, 'cream']] as const) {
    quad('oak', 0, left, -18, left, 18, right, 18, right, -18);
    const a = Math.max(left, -23);
    const b = Math.min(right, 23);
    quad(shade, 0.6, a, -16, a, 16, b, 16, b, -16);
  }
  quad('sky', 1, -23, 1, -23, 16, -12, 16, -16, 8);
  for (const [x, z] of [[-15, -3], [-5, -8], [4, -5], [12, 2]] as const) {
    quad('walnut', 1, x, z - 2, x - 2, z, x, z + 2, x + 2, z);
  }
  quad('crimson', 1, 11, 5, 20, 14, 23, 11, 14, 2);
  quad('crimson', 1, 11, 11, 14, 14, 23, 5, 20, 2);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const map = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
  map.name = 'table-map';
  map.visible = false;
  map.raycast = () => {};
  return map;
}
