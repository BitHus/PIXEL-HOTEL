// THE SQUARE'S POSTING BARREL in 3D (MARKET M1, 22 Dec, vault 'Markt opnieuw' 4; it took the place of the small Today board that hung at
// knee height on a lamp post): a tall narrow BARREL on a stone step, iron hoops, a crimson head band with gold suns ("today"), bills
// pinned all the way round its belly, a shingle cone roof and a lantern in its top. It is ROUND: no back, the same from every side, and
// taller than a doll. It stands in the cell of the plaza lamp south-east of the fountain (that lamp post is not drawn; its cell was
// blocked already, so no new nav piece) and is BAKED with the static town (no draw call of its own, about 260 triangles). An invisible
// tap box opens the Today panel (squareBoardPanel3d.ts) after a walk to the cell in front of it. The lines are shared squareBoardToday.ts.
import * as THREE from 'three';
import { BUILD_CELL, type PaletteName, type Point } from '@pixel-hotel/shared';
import { box, cyl, mat } from '../kit.ts';
import { cone, plate, tube } from './townPieces3d.ts';

/** The plaza lamp whose cell the barrel stands in (a square_lamp of the square data; squareBoard3d.test.ts checks it is there). */
export const TODAY_BOARD_LAMP: Readonly<{ col: number; row: number }> = { col: 25, row: 25 };

/** The barrel's ground point (world units): the middle of the lamp's cell. */
const POLE = { x: TODAY_BOARD_LAMP.col + 0.5, z: TODAY_BOARD_LAMP.row + 0.5 };
/** The barrel: the step's height, the belly's radius, the staves' height, and the whole height with roof and lantern. */
const B = { step: 0.14, r: 0.42, staves: 1.72, h: 2.62 };
/** Eight staves' faces: one bill on each. */
const SIDES = 8;

/** The barrel's model, added to the static town template (baked with it). Snow puts a white cap on its roof. */
export function bakeTodayBoard(t: THREE.Object3D, snowy = false): void {
  const { x, z } = POLE;
  cyl(t, 0.47, 0.5, B.step, 'steel', x, 0, z, 8);
  // The staves: a foot, a belly and a shoulder (open tubes), three iron hoops.
  const y0 = B.step;
  tube(t, B.r, B.r - 0.07, 0.56, 'tan', x, y0, z, SIDES);
  tube(t, B.r, B.r, 0.6, 'tan', x, y0 + 0.56, z, SIDES);
  tube(t, B.r - 0.07, B.r, 0.56, 'tan', x, y0 + 1.16, z, SIDES);
  for (const [y, r] of [[0.22, B.r - 0.035], [0.53, B.r + 0.012], [1.13, B.r + 0.012]] as const) tube(t, r, r, 0.07, 'dusk', x, y0 + y, z, SIDES);
  // The crimson head band with four gold suns: "today".
  tube(t, B.r - 0.045, B.r - 0.005, 0.26, 'crimson', x, y0 + 1.34, z, SIDES);
  const round = (w: number, h: number, c: PaletteName, a: number, y: number, r: number): void => {
    const m = plate(t, w, h, c, x + Math.sin(a) * r, y, z + Math.cos(a) * r);
    m.rotation.y = a;
  };
  // A face's middle looks along FACE0 + k eighths of a turn (the tube's first corner is at a quarter); its flat is r * cos(22.5 degrees) out.
  const FACE0 = (Math.PI * 3) / 8;
  const flat = Math.cos(Math.PI / 8);
  for (let k = 0; k < 4; k++) round(0.15, 0.15, 'gold', FACE0 + (k * Math.PI) / 2, y0 + 1.4, (B.r - 0.025) * flat + 0.012);
  // Eight bills pinned round the belly, staggered, each with a red pin.
  const bills: [number, number, number, PaletteName][] = [[0.28, 0.34, 0.6, 'cream'], [0.26, 0.28, 0.82, 'butter'], [0.28, 0.36, 0.56, 'white'], [0.28, 0.3, 0.78, 'cream'], [0.26, 0.34, 0.62, 'butter'], [0.28, 0.28, 0.84, 'cream'], [0.28, 0.32, 0.58, 'white'], [0.26, 0.3, 0.8, 'butter']];
  bills.forEach(([w, h, y, c], k) => {
    const a = FACE0 + (k * Math.PI) / 4;
    round(w, h, c, a, y0 + y, B.r * flat + 0.012);
    round(0.055, 0.055, 'red', a, y0 + y + h - 0.08, B.r * flat + 0.018);
  });
  // The shingle roof, and the lantern in its top (a glow part of the town bake).
  const roofY = y0 + B.staves;
  cone(t, 0.5, 0.42, 'walnut', x, roofY, z, SIDES);
  box(t, 0.14, 0.06, 0.14, 'dusk', x, roofY + 0.36, z, 0);
  tube(t, 0.085, 0.085, 0.2, mat('gold', 1.6), x, roofY + 0.42, z, 4);
  cone(t, 0.16, 0.14, 'dusk', x, roofY + 0.62, z, 4);
  if (snowy) cone(t, 0.34, 0.3, 'white', x, roofY + 0.15, z, SIDES);
}

/** Where you stand to read it: the middle of the cell in front of the lamp (world px), facing up. */
export function todayBoardFront(): Point {
  return { x: POLE.x * BUILD_CELL, y: (TODAY_BOARD_LAMP.row + 1.5) * BUILD_CELL };
}

/** The barrel's middle (world units), for a screen point (e2e) or a guide pointer. */
export const todayBoardMid = (): THREE.Vector3 => new THREE.Vector3(POLE.x, 1.1, POLE.z);

export interface TodayBoardHit {
  pick(ray: THREE.Raycaster): boolean;
  dispose(): void;
}

/** The invisible tap box (a little bigger than the barrel, as tap forgiveness). */
export function todayBoardHit(parent: THREE.Object3D): TodayBoardHit {
  const geo = new THREE.BoxGeometry(1, B.h + 0.1, 1);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(POLE.x, (B.h + 0.1) / 2, POLE.z);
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
