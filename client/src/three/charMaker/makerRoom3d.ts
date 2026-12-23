// MAKER ROOM (artist 23 Dec, owner: the start looks phone sized on a PC): on a wide screen the character maker's plank stage stands in a
// quiet corner of a tavern (plaster and oak wall, two night windows, a shelf with mugs, barrels, a board floor) instead of an empty dark
// page. Dim on purpose: the doll stays the brightest thing. Two meshes, no lights. Phones never build it. Freed with the preview.
import * as THREE from 'three';
import { hex } from '../kit.ts';
import { createBaker } from '../title/introBake.ts';

const WALL_Z = -2.5;
const FLOOR_Y = -0.18;

export function makerRoom(scene: THREE.Scene): { setVisible(on: boolean): void; dispose(): void } {
  const solid = createBaker();
  const glass = createBaker();
  const box = (w: number, h: number, d: number): THREE.BoxGeometry => new THREE.BoxGeometry(w, h, d);
  const BEAM = '#33262a';
  // Floor: boards toward the player, three close tones.
  const board = ['#4b403f', '#463b3b', '#514442'];
  for (let i = -22; i <= 22; i++) solid.put(box(0.44, 0.06, 9), board[(i + 66) % 3]!, i * 0.45, FLOOR_Y - 0.03, 1.2);
  // Wall: plaster over a plank skirting, with rails and posts.
  solid.put(box(21, 3.6, 0.1), '#6d6263', 0, 1.6, WALL_Z);
  solid.put(box(21, 0.62, 0.16), '#4a3a39', 0, FLOOR_Y + 0.31, WALL_Z + 0.04);
  solid.put(box(21, 0.1, 0.24), BEAM, 0, FLOOR_Y + 0.66, WALL_Z + 0.07);
  for (let i = -5; i <= 5; i++) solid.put(box(0.17, 3.6, 0.2), BEAM, i * 1.72 + 0.86, 1.6, WALL_Z + 0.07);
  // Windows left and right of the doll, and again far out for very wide screens.
  for (const x of [-1.72, 1.72, -5.16, 5.16, 8.6]) {
    solid.put(box(0.86, 0.86, 0.14), BEAM, x, 1.24, WALL_Z + 0.06);
    glass.put(box(0.7, 0.7, 0.06), '#27325c', x, 1.24, WALL_Z + 0.13);
    // A strip of snowy light at the foot of the glass, so it reads as outside.
    glass.put(box(0.7, 0.13, 0.02), '#56659a', x, 0.955, WALL_Z + 0.17);
    solid.put(box(0.05, 0.7, 0.06), BEAM, x, 1.24, WALL_Z + 0.18);
    solid.put(box(0.7, 0.05, 0.06), BEAM, x, 1.24, WALL_Z + 0.18);
    solid.put(box(1, 0.08, 0.24), '#5b4744', x, 0.78, WALL_Z + 0.14);
  }
  // A shelf with mugs left, barrels in both corners.
  for (const x of [-3.44, 3.44]) {
    solid.put(box(1.2, 0.07, 0.32), '#6b5048', x, 1.12, WALL_Z + 0.2);
    for (const s of [-0.45, 0.45]) solid.put(box(0.07, 0.2, 0.2), BEAM, x + s, 1, WALL_Z + 0.14);
    for (let i = 0; i < 4; i++) {
      solid.put(new THREE.CylinderGeometry(0.09, 0.1, 0.2, 10), i % 2 ? '#8a5038' : '#7a7f92', x - 0.42 + i * 0.28, 1.255, WALL_Z + 0.22);
      solid.put(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 10), BEAM, x - 0.42 + i * 0.28, 1.22, WALL_Z + 0.22);
    }
  }
  for (const [x, z, s] of [[-1.95, -1.95, 1], [-2.62, -1.8, 0.85], [2.05, -1.9, 0.92], [6.3, -1.8, 1]] as const) {
    solid.put(new THREE.CylinderGeometry(0.31 * s, 0.31 * s, 0.36 * s, 14), '#7a4632', x, FLOOR_Y + 0.42 * s, z);
    for (const [y, up] of [[0.12, 1], [0.72, 0]] as const) solid.put(new THREE.CylinderGeometry((up ? 0.31 : 0.25) * s, (up ? 0.25 : 0.31) * s, 0.24 * s, 14), '#6b3c2e', x, FLOOR_Y + y * s, z);
    for (const y of [0.25, 0.59]) solid.put(new THREE.CylinderGeometry(0.325 * s, 0.325 * s, 0.06 * s, 14), hex('slate'), x, FLOOR_Y + y * s, z);
  }
  const g = new THREE.Group();
  const parts = [solid.mesh(new THREE.MeshLambertMaterial({ vertexColors: true })), glass.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }))];
  g.add(...parts);
  scene.add(g);
  return {
    setVisible: (on) => void (g.visible = on),
    dispose() {
      g.removeFromParent();
      for (const m of parts) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
