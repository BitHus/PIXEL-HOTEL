// THE SQUARE'S TODAY BOARD in 3D (docs/PLAN-NEXT-8DEC.md 3 job 9): a small oak board strapped to the plaza lamp post south-east of the
// fountain, facing the arch (you see it on the way in). It lives in the lamp's own blocked cell, so it blocks no path and adds no nav
// piece; it is BAKED with the static town (no draw call of its own, under 100 triangles). An invisible tap box opens the Today panel
// (squareBoardPanel3d.ts) after a walk to the cell in front of it. The lines themselves are shared squareBoardToday.ts. No rules here.
import * as THREE from 'three';
import { BUILD_CELL, type Point } from '@pixel-hotel/shared';
import { box } from '../kit.ts';
import { plate } from './townPieces3d.ts';

/** The plaza lamp the board hangs on (a square_lamp of the square data; squareBoard3d.test.ts checks it is there). */
export const TODAY_BOARD_LAMP: Readonly<{ col: number; row: number }> = { col: 25, row: 25 };

/** The pole's ground point (world units): the middle of the lamp's cell. */
const POLE = { x: TODAY_BOARD_LAMP.col + 0.5, z: TODAY_BOARD_LAMP.row + 0.5 };
/** The board: width, bottom, height, and how far in front of the pole (south) it hangs. Its top stays under the lamp banner (1.1). */
const B = { w: 0.84, y: 0.44, h: 0.58, out: 0.1 };

/** The board's model, added to the static town template (baked with it). Snow puts a white cap on its top. */
export function bakeTodayBoard(t: THREE.Object3D, snowy = false): void {
  const z = POLE.z + B.out;
  // Two iron straps round the pole.
  for (const y of [B.y + 0.1, B.y + B.h - 0.16]) box(t, 0.2, 0.05, 0.2, 'dusk', POLE.x, y, POLE.z + 0.02, 0);
  // The frame and the board.
  box(t, B.w, B.h, 0.06, 'walnut', POLE.x, B.y, z, 0);
  plate(t, B.w - 0.1, B.h - 0.18, 'oak', POLE.x, B.y + 0.05, z + 0.031);
  // A crimson head strip with a gold sun: "today".
  plate(t, B.w - 0.1, 0.1, 'crimson', POLE.x, B.y + B.h - 0.13, z + 0.031);
  plate(t, 0.07, 0.07, 'gold', POLE.x, B.y + B.h - 0.115, z + 0.033);
  // Three notes pinned up.
  const notes: [number, number, number, number, 'cream' | 'butter' | 'white'][] = [[-0.22, 0.13, 0.24, 0.24, 'cream'], [0.05, 0.16, 0.2, 0.2, 'butter'], [0.26, 0.1, 0.18, 0.26, 'white']];
  for (const [dx, dy, w, h, c] of notes) {
    plate(t, w, h, c, POLE.x + dx, B.y + dy, z + 0.033);
    plate(t, 0.035, 0.035, 'red', POLE.x + dx, B.y + dy + h - 0.06, z + 0.035);
  }
  if (snowy) box(t, B.w + 0.04, 0.05, 0.1, 'white', POLE.x, B.y + B.h, z, 0);
}

/** Where you stand to read it: the middle of the cell in front of the lamp (world px), facing up. */
export function todayBoardFront(): Point {
  return { x: POLE.x * BUILD_CELL, y: (TODAY_BOARD_LAMP.row + 1.5) * BUILD_CELL };
}

/** The board's middle (world units), for a screen point (e2e) or a guide pointer. */
export const todayBoardMid = (): THREE.Vector3 => new THREE.Vector3(POLE.x, B.y + B.h / 2, POLE.z + B.out);

export interface TodayBoardHit {
  pick(ray: THREE.Raycaster): boolean;
  dispose(): void;
}

/** The invisible tap box (a little bigger than the board, as tap forgiveness). */
export function todayBoardHit(parent: THREE.Object3D): TodayBoardHit {
  const geo = new THREE.BoxGeometry(1, 1.1, 0.7);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(POLE.x, B.y + 0.35, POLE.z + B.out);
  m.updateMatrixWorld();
  parent.add(m);
  return {
    pick: (ray) => ray.intersectObject(m, false).length > 0,
    dispose() {
      m.removeFromParent();
      geo.dispose();
      (m.material as THREE.Material).dispose();
    },
  };
}
