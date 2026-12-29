// THE WALL A PLAYER PICKS HAS DEPTH (29 Dec): a chosen wall runs from the floor to the plate (the room's own footing and panelling make way), and a
// few real parts stand on it: timbers on the lime, battens on the boards, stones that stick out, leaves on the ivy. The rest is painted
// (room/stylePaints.ts, laid in world size, so painted and real parts meet).
// Plain tones only: they fold into the room's one house batch, so a wall costs no draw call. Over the rail nothing stands more than 0.03 into the room
// (pictures and shelves hang there), and nothing crosses a window. The floor's border (edgeBands) lies flush under rugs.
import * as THREE from 'three';
import { PAT } from '../../nature/paint3d.ts';
import { box } from '../../kit.ts';
import { BEAM, BOARD, tone } from './tones.ts';

const PLATE = 2.14; // under the wall plate
const ASH = tone('#b7a489', PAT.planks);
const WALNUT = tone('#8a5442', PAT.planks);
const BLOCK = [tone('#9d9c99'), tone('#87898e'), tone('#a99d88')];
const BURNT = tone('#a65a48');
const LIMED = tone('#b3a592');
const GREEN = tone('#558670');
const GILT = metal('#c79a4a');
const SLAB = tone('#b3b2ba');
const OAK = tone('#7d5d47', PAT.planks);
const NAVY = tone('#567199', PAT.planks);
const SHELF = tone('#8a5f42', PAT.planks);
const BRICKRED = tone('#944c43');
const LEAF = [tone('#4d7f3b'), tone('#3b6832'), tone('#639548')];

function metal(c: string): THREE.MeshStandardMaterial {
  const m = tone(c);
  m.metalness = 0.4;
  m.roughness = 0.45;
  return m;
}

/** Real parts of a wall that is only being tried out (shots/wallTrials.ts); empty in the game. */
export type DressPart = (on: (c: THREE.Material, w: number, h: number, out: number, x: number, y: number) => THREE.Mesh, i: number, hasWindow: boolean, post: boolean) => void;
export const EXTRA_DRESS: Record<string, DressPart> = {};

/** The real parts of one wall piece (1 wide, local +z = into the room; the wall's face lies at z = -0.01). `i` = its number along the wall. */
export function dressWall(g: THREE.Group, dress: string, i: number, open: boolean, hasWindow: boolean, post: boolean): void {
  /** A flat part standing `out` proud of the face; y = its bottom. */
  const on = (c: THREE.Material, w: number, h: number, out: number, x: number, y: number): THREE.Mesh => {
    const m = box(g, w, h, out + 0.02, c, x, y, out / 2 - 0.02, 0);
    m.castShadow = false;
    return m;
  };
  if (open) return; // a doorway: the door's own frame stands here
  switch (dress) {
    case 'timber': {
      // Half-timbering: a cross in every bay under the rail, a stud on every joint.
      on(BEAM, 1.02, 0.12, 0.06, 0, 0);
      on(BEAM, 1.02, 0.12, 0.06, 0, 0.72);
      if (!post) on(BEAM, 0.13, PLATE - 0.8, 0.025, -0.5, 0.8);
      if (!post) on(BEAM, 0.13, 0.64, 0.05, -0.5, 0.1);
      const long = Math.hypot(0.9, 0.62);
      for (const s of [-1, 1]) {
        const b = on(BEAM, long, 0.1, s > 0 ? 0.04 : 0.032, 0, 0.36);
        b.rotation.z = s * Math.atan2(0.62, 0.9);
      }
      break;
    }
    case 'panels':
      on(WALNUT, 1.02, 0.1, 0.05, 0, 0);
      on(WALNUT, 1.02, 0.045, 0.045, 0, 0.92);
      break;
    case 'batten':
      on(BOARD, 1.02, 0.13, 0.045, 0, 0);
      if (!post) on(ASH, 0.075, PLATE - 0.13, 0.028, -0.5, 0.13);
      on(ASH, 0.075, (hasWindow ? 0.98 : PLATE) - 0.13, 0.028, 0, 0.13);
      break;
    case 'brick':
      // A plinth of two courses and a string course under the windows.
      on(BURNT, 1.02, 0.166, 0.045, 0, 0);
      on(BURNT, 1.02, 0.08, 0.035, 0, 0.835);
      break;
    case 'ivy': {
      on(LIMED, 1.02, 0.166, 0.045, 0, 0);
      // Leaves in the round: a few along the plate, a few climbing from the foot.
      for (let k = 0; k < 9; k++) {
        const r = (n: number): number => { const v = Math.sin(i * 12.9 + k * 78.2 + n * 37.7) * 43758.5; return v - Math.floor(v); };
        const up = k < 6;
        const y = up ? PLATE - 0.08 - r(1) * r(2) * 0.5 : 0.1 + r(1) * 0.36;
        const x = (k % 6) / 6 - 0.42 + r(3) * 0.12;
        if (hasWindow && up && y < 1.98) continue;
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.075 + r(4) * 0.03, 5), LEAF[k % 3]!);
        m.position.set(x, y, 0.012 + (k % 3) * 0.006);
        m.rotation.set(-0.2, r(5) * 0.4 - 0.2, r(6) * 6);
        m.receiveShadow = true;
        g.add(m);
      }
      break;
    }
    case 'castle': {
      // The foot steps out, and some blocks stand proud of the face.
      on(BLOCK[1]!, 1.02, 0.14, 0.05, 0, 0);
      const spots = [[-0.22, 0.3, 0.42, 0.24], [0.24, 0.52, 0.36, 0.2], [0.1, 0.22, 0.46, 0.22], [-0.24, 0.6, 0.3, 0.19]] as const;
      for (const k of [i % 4, (i * 3 + 1) % 4]) {
        const [x, y, w, h] = spots[k]!;
        on(BLOCK[(i + k) % 3]!, w, h, 0.022 + 0.006 * k, x, y);
      }
      if (!hasWindow) on(BLOCK[i % 3]!, 0.34, 0.2, 0.02, i % 2 ? 0.2 : -0.16, 1.1 + (i % 3) * 0.3);
      break;
    }
    case 'wainscot':
      on(GREEN, 1.02, 0.1, 0.05, 0, 0);
      on(GILT, 1.02, 0.03, 0.04, 0, 0.9);
      on(GREEN, 1.02, 0.05, 0.055, 0, 0.93);
      break;
    case 'nightsky':
      on(NAVY, 1.02, 0.12, 0.05, 0, 0);
      on(NAVY, 1.02, 0.06, 0.055, 0, 0.93);
      break;
    case 'bakery':
      on(BRICKRED, 1.02, 0.08, 0.045, 0, 0);
      on(SHELF, 1.02, 0.06, 0.06, 0, 0.94);
      break;
    case 'bone':
      // A stone foot, and a ledge that closes the stack.
      on(SLAB, 1.02, 0.07, 0.05, 0, 0);
      on(SLAB, 1.02, 0.08, 0.06, 0, 0.94);
      break;
    case 'bonedado':
      on(OAK, 1.02, 0.1, 0.05, 0, 0);
      on(OAK, 1.02, 0.08, 0.06, 0, 0.94);
      break;
    case 'niche':
      on(SLAB, 1.02, 0.07, 0.05, 0, 0);
      break;
    case 'reed':
      on(OAK, 1.02, 0.1, 0.05, 0, 0);
      break;
    default:
      EXTRA_DRESS[dress]?.(on, i, hasWindow, post);
  }
}
