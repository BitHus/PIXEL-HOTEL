// M5 ORE CART (art, 18 Dec): the small walnut ore cart that waits beside the ladder hole on a cart depth (cartBanksHere: 3, 6, 9), on
// a short stub of rail, heaped with dark ore rock, a little metal and one raw gem. ONE merged mesh with vertex colours (one draw call,
// about 300 triangles), original low-poly shape, palette colours only. It shows once the ladder is open and its cell is seen, and pops
// in with the ladder. When the bag rides up (event cart_banked, read on the NEW depth) the cart shows beside the arrival spot, rolls a
// little, then lifts up the shaft and shrinks away with a puff of dust and gold sparks. Draws only: the rule is shared/oreCart.ts.
import * as THREE from 'three';
import { cartBanksHere, type DungeonRun } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { merge, part } from './caveDress3d.ts';
import { ladderOpen } from './mineLayout.ts';

const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
/** A four-sided frustum (wider at the top), w x d at the top: the cart's tub. */
function tub(w: number, d: number, h: number, taper: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * taper, h, 4, 1).rotateY(Math.PI / 4).translate(0, h / 2, 0);
  return g.scale(w, 1, d);
}
const lump = (r: number): THREE.BufferGeometry => new THREE.DodecahedronGeometry(r, 0);

/** The cart model, long side along x, standing on y 0, centred on its footprint (about 0.72 x 0.5, 0.62 high with the ore). */
function cartGeometry(): THREE.BufferGeometry {
  const walnut = hex('walnut');
  const oak = hex('oak');
  const outline = hex('outline');
  const steel = hex('steel');
  const slate = hex('slate');
  const night = hex('night');
  const parts: THREE.BufferGeometry[] = [];
  // Rail stub: two steel rails on three dark sleepers.
  for (const x of [-0.36, 0, 0.36]) parts.push(part(box(0.09, 0.03, 0.5), outline, x, 0, 0));
  for (const z of [-0.15, 0.15]) parts.push(part(box(0.96, 0.03, 0.035), steel, 0, 0.03, z));
  // Wheels: dark iron discs with a lighter hub, axis along z.
  for (const x of [-0.2, 0.2]) {
    for (const z of [-0.19, 0.19]) {
      parts.push(part(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8).rotateX(Math.PI / 2), night, x, 0.12, z));
      parts.push(part(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 6).rotateX(Math.PI / 2), steel, x, 0.12, z));
    }
  }
  // Chassis beam and the walnut tub, wider at the top, with a dark rim and two iron bands round it.
  parts.push(part(box(0.56, 0.05, 0.3), outline, 0, 0.1, 0));
  parts.push(part(tub(0.72, 0.46, 0.3, 0.8), walnut, 0, 0.13, 0));
  parts.push(part(tub(0.76, 0.5, 0.045, 0.97), outline, 0, 0.42, 0));
  for (const x of [-0.2, 0.2]) parts.push(part(box(0.045, 0.28, 0.47), slate, x, 0.14, 0));
  // Lighter plank strips on the long faces (light from the top-left: the upper plank reads lighter).
  for (const z of [-0.205, 0.205]) parts.push(part(box(0.5, 0.05, 0.02), oak, 0, 0.33, z));
  // A push handle at the back.
  parts.push(part(box(0.04, 0.16, 0.04), outline, -0.4, 0.33, -0.12), part(box(0.04, 0.16, 0.04), outline, -0.4, 0.33, 0.12));
  parts.push(part(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6).rotateX(Math.PI / 2), oak, -0.42, 0.5, 0));
  // The heap (28 Dec: were round sweets): split dark rock, rust veins on it, and only here and there a bit of metal and one raw stone.
  const heap: [string, number, number, number, number, number, number][] = [
    ['#4d4a50', -0.19, 0.46, -0.06, 0.15, 0.4, 0.3], ['#5d5a60', 0.17, 0.46, 0.06, 0.15, 1.3, -0.4], ['#45424a', 0.02, 0.47, -0.1, 0.14, 2.2, 0.6],
    ['#56525a', -0.06, 0.48, 0.11, 0.13, 0.9, -0.2], ['#4d4a50', 0.21, 0.47, -0.11, 0.11, 2.8, 0.2], ['#625e64', -0.01, 0.55, 0.01, 0.15, 1.7, 0.5],
  ];
  for (const [c, x, y, z, r, turn, lean] of heap) parts.push(part(new THREE.IcosahedronGeometry(r, 0).scale(1.1, 0.72, 0.85).rotateY(turn), c, x, y, z, 0, lean));
  for (const [c, x, y, z, w, turn] of [['#8a4a30', -0.2, 0.545, -0.03, 0.13, 0.6], ['#8a4a30', 0.17, 0.545, 0.08, 0.12, -0.7], ['#97603c', 0.03, 0.645, 0.02, 0.12, 0.3]] as const) parts.push(part(box(w, 0.035, 0.04).rotateY(turn), c, x, y - 0.02, z));
  parts.push(part(lump(0.045), '#b98a3c', 0.1, 0.6, 0.08), part(lump(0.035), '#b98a3c', -0.13, 0.57, 0.08), part(new THREE.OctahedronGeometry(0.05), '#4f7c96', -0.08, 0.61, -0.05));
  return merge(parts);
}

/** Seconds: pop in (with the ladder), the departure roll, its lift. */
const POP_S = 0.45;
const ROLL_S = 0.7;
const LIFT_S = 0.55;
/** The departure waits for the descend veil (mine3d.css mine3d-descend: 1.8 s, 0.6 s reduced) to be mostly gone. */
const WAIT_S = 0.95;
const WAIT_REDUCED_S = 0.45;
/** The cart's size in the cave (the model is built at 1; a touch bigger so it reads next to the avatar). */
const SIZE = 1.15;

type Leave = { age: number; x: number; z: number; dx: number; dz: number; yaw: number };

export class OreCart3d {
  readonly mesh: THREE.Mesh;
  private shownCell = -1;
  private age: number | null = null;
  private leave: Leave | null = null;
  private base = { x: 0, z: 0, yaw: 0 };

  constructor(parent: THREE.Object3D) {
    this.mesh = new THREE.Mesh(cartGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 }));
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }

  /** A new floor: hidden until refresh finds the cart's spot (a departure in progress is dropped). */
  setFloor(): void {
    this.mesh.visible = false;
    this.shownCell = -1;
    this.age = null;
    this.leave = null;
  }

  /**
   * Shows the cart beside the open ladder on a cart depth, on a seen free cell next to it (4-neighbours first, then diagonals), not the
   * cell the avatar stands on when it first shows; once placed it stays put while its cell stays free.
   */
  refresh(run: DungeonRun, seen: ReadonlySet<number>, avatarCell = -1): void {
    if (this.leave) return;
    const on = cartBanksHere(run) && ladderOpen(run);
    const kept = on && this.shownCell >= 0 && !run.dig?.kinds[this.shownCell] && seen.has(this.shownCell);
    const cell = !on ? -1 : kept ? this.shownCell : spotBeside(run, run.map.exit.c, run.map.exit.r, seen, avatarCell);
    if (cell < 0) {
      this.mesh.visible = false;
      this.shownCell = -1;
      return;
    }
    if (cell !== this.shownCell) {
      const cols = run.map.cols;
      const cx = (cell % cols) + 0.5;
      const cz = Math.floor(cell / cols) + 0.5;
      // The rails point at the hole; the cart sits a little toward it so it reads as waiting by the ladder.
      const dx = run.map.exit.c + 0.5 - cx;
      const dz = run.map.exit.r + 0.5 - cz;
      const len = Math.hypot(dx, dz) || 1;
      this.base = { x: cx + (dx / len) * 0.12, z: cz + (dz / len) * 0.12, yaw: Math.atan2(-dz, dx) };
      if (this.shownCell < 0 && this.age === null) this.age = 0;
      this.shownCell = cell;
    }
    this.mesh.visible = true;
  }

  /**
   * Event cart_banked (the floor is already the new depth): once the descend veil has mostly lifted (WAIT_S), the cart shows beside the
   * arrival spot, rolls off along a free side and rides up out of sight. Reduced motion: a shorter wait, no roll, it only shrinks away.
   */
  depart(run: DungeonRun, x: number, z: number, reduced: boolean): void {
    const cols = run.map.cols;
    const cell = spotBeside(run, Math.floor(x), Math.floor(z), null, Math.floor(z) * cols + Math.floor(x));
    const cx = cell >= 0 ? (cell % cols) + 0.5 : x + 0.8;
    const cz = cell >= 0 ? Math.floor(cell / cols) + 0.5 : z;
    let dx = cx - x;
    let dz = cz - z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    this.leave = { age: -(reduced ? WAIT_REDUCED_S : WAIT_S), x: x + dx * 0.75, z: z + dz * 0.75, dx, dz, yaw: Math.atan2(-dz, dx) };
    this.mesh.visible = false;
  }

  /**
   * Per frame: the pop-in, or the departure (wait, roll, then lift and shrink). Returns 'roll' on the frame the departing cart shows
   * (the dust puff), 'gone' on the frame it vanishes (the sparks),, else null.
   */
  update(dt: number, reduced: boolean): 'roll' | 'gone' | null {
    const m = this.mesh;
    if (this.leave) {
      const l = this.leave;
      const was = l.age;
      l.age += dt;
      if (l.age < 0) return null;
      m.visible = true;
      const roll = reduced ? 0 : Math.min(1, l.age / ROLL_S);
      const lift = Math.max(0, Math.min(1, (l.age - ROLL_S) / LIFT_S));
      const ease = 1 - (1 - roll) * (1 - roll);
      const bump = roll < 1 && !reduced ? Math.abs(Math.sin(l.age * 22)) * 0.015 : 0;
      m.position.set(l.x + l.dx * 0.55 * ease, (reduced ? 0 : lift * lift * 1.6) + bump, l.z + l.dz * 0.55 * ease);
      m.rotation.set(0, l.yaw, roll < 1 && !reduced ? Math.sin(l.age * 22) * 0.03 : 0);
      m.scale.setScalar(SIZE * Math.max(0.001, 1 - lift));
      if (lift >= 1) {
        this.leave = null;
        m.visible = false;
        this.shownCell = -1;
        return 'gone';
      }
      return was < 0 ? 'roll' : null;
    }
    if (!m.visible) return null;
    m.position.set(this.base.x, 0, this.base.z);
    m.rotation.set(0, this.base.yaw, 0);
    if (this.age !== null) {
      this.age = Math.min(POP_S, this.age + dt);
      const k = reduced ? 1 : this.age / POP_S;
      const e = 1 - (1 - k) * (1 - k);
      m.scale.set(SIZE, SIZE * (0.3 + 0.7 * e), SIZE);
      if (this.age >= POP_S) this.age = null;
    } else m.scale.setScalar(SIZE);
    return null;
  }

  /** Draw calls of the cart now (perf check). */
  calls(): number {
    return this.mesh.visible ? 1 : 0;
  }
}

/** The steps round a cell, nearest first: the 4 sides, the corners, then the ring two cells out (sides before its corners). */
const STEPS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) if (Math.max(Math.abs(dc), Math.abs(dr)) === 2) STEPS.push([dc, dr]);
STEPS.splice(8, STEPS.length - 8, ...STEPS.slice(8).sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])));

/** A seen, open cave cell (no rock, no bedrock) near (c, r), nearest first (STEPS), `avoid` (the avatar's cell) only when nothing else
 *  is free; -1 when none is free yet. */
function spotBeside(run: DungeonRun, c: number, r: number, seen: ReadonlySet<number> | null, avoid = -1): number {
  const kinds = run.dig?.kinds ?? [];
  const { cols, rows } = run.map;
  let fallback = -1;
  for (const [dc, dr] of STEPS) {
    const cc = c + dc;
    const rr = r + dr;
    if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
    const cell = rr * cols + cc;
    if (kinds[cell] || (seen && !seen.has(cell))) continue;
    if (cell !== avoid) return cell;
    if (fallback < 0) fallback = cell;
  }
  return fallback;
}
