// VOXEL PROTOTYPE: the game's chunky avatar (three/character.ts, START_LOOK) walking a path of stand cells (path.ts) one cell at a time,
// so a new path can start from the cell it is heading to (no turning back, no stop). A change of level is a little HOP: up a block it
// jumps a bit before the edge, down it steps off and drops.
import * as THREE from 'three';
import { HOTEL_WALK_SPEED, START_LOOK } from '@pixel-hotel/shared';
import { Character } from '../three/character.ts';
import { U } from '../three/kit.ts';
import { lookOf } from '../three/people/look3d.ts';
import type { Body } from './move.ts';
import type { Cell } from './path.ts';

const HOP_MS = 260;
/** Extra height of the hop arc (world units) on top of the level change. */
const HOP_ARC = 0.42;

export class VoxelAvatar {
  readonly holder = new THREE.Group();
  readonly c: Character;
  private path: Cell[] = [];
  private i = 0;
  private from: Cell;
  private y: number;
  private hop: { a: number; b: number; t0: number; arc: number } | null = null;
  private now = 0;
  private arrive: (() => void) | null = null;

  constructor(scene: THREE.Scene, at: Cell) {
    this.c = new Character(lookOf(START_LOOK), { x: (at.x + 0.5) * U, y: (at.z + 0.5) * U }, HOTEL_WALK_SPEED, 0);
    this.holder.add(this.c.root);
    scene.add(this.holder);
    this.from = { ...at };
    this.y = at.y;
    this.holder.position.y = at.y;
  }

  /** The stand cell it is in (or stepping onto). */
  get cell(): Cell {
    const t = this.path[this.i];
    if (!t || !this.c.walking) return this.from;
    return this.past(t) ? t : this.from;
  }

  /** The cell it will stand on next (a new path starts here). */
  get next(): Cell {
    return this.path[this.i] && this.c.walking ? this.path[this.i]! : this.from;
  }

  get walking(): boolean {
    return this.c.walking;
  }

  /** Feet position in world units (eased height). */
  get feet(): THREE.Vector3 {
    return new THREE.Vector3(this.c.pos.x / U, this.holder.position.y, this.c.pos.y / U);
  }

  /** The free-moving body (move.ts): the middle in blocks and the stand level. */
  get body(): Body {
    return { x: this.c.pos.x / U, y: this.cell.y, z: this.c.pos.y / U };
  }

  /** The facing on the ground (unit x, z). */
  get facing(): { x: number; z: number } {
    const a = this.c.root.rotation.y;
    return { x: Math.sin(a), z: Math.cos(a) };
  }

  /**
   * Free movement (stick, keys): stands at body b this frame, any path is dropped. A level change hops like a path step.
   * `stand` = the cell a later tap-walk starts from (move.ts standCell).
   */
  moveFree(b: Body, stand: Cell): void {
    this.path = [];
    this.i = 0;
    this.arrive = null;
    this.from = stand;
    // One frame of walking straight to the new spot (the stride follows the distance, so the feet never slide).
    this.c.speed = 1e6;
    this.c.walk([this.c.pos, { x: b.x * U, y: b.z * U }]);
  }

  /** The same without a step: it stands still there (the stick pushes into a wall). */
  standFree(b: Body, stand: Cell): void {
    this.moveFree(b, stand);
    this.c.stop();
    this.c.pos = { x: b.x * U, y: b.z * U };
  }

  /** Walks this path (it starts at `next`); `arrive` runs at the end. */
  follow(path: Cell[], arrive: (() => void) | null = null): void {
    this.c.speed = HOTEL_WALK_SPEED;
    this.path = path;
    this.arrive = arrive;
    this.i = path.length > 1 ? 1 : 0;
    if (path.length <= 1) {
      if (!this.c.walking) {
        this.arrive = null;
        arrive?.();
      }
      return;
    }
    if (!this.c.walking) this.from = path[0]!;
    else this.i = 0;
    this.go();
  }

  stop(): void {
    this.path = [this.next];
    this.i = 0;
    this.arrive = null;
  }

  /** Turns toward a world point (a punch, a place). */
  faceTo(x: number, z: number): void {
    const dx = x - this.c.pos.x / U;
    const dz = z - this.c.pos.y / U;
    if (Math.hypot(dx, dz) > 0.05) this.c.face(Math.atan2(dx, dz));
  }

  private go(): void {
    const t = this.path[this.i];
    if (!t) return;
    this.c.walk([this.c.pos, { x: (t.x + 0.5) * U, y: (t.z + 0.5) * U }], () => {
      this.from = t;
      this.i++;
      if (this.i < this.path.length) this.go();
      else {
        const done = this.arrive;
        this.arrive = null;
        this.path = [];
        this.i = 0;
        done?.();
      }
    });
  }

  /** True once it is far enough toward t to stand on t's level (up: early, a jump; level or down: past the middle). */
  private past(t: Cell): boolean {
    const fx = (this.from.x + 0.5) * U;
    const fz = (this.from.z + 0.5) * U;
    const total = Math.hypot((t.x + 0.5) * U - fx, (t.z + 0.5) * U - fz);
    const done = Math.hypot(this.c.pos.x - fx, this.c.pos.y - fz);
    if (total < 0.01) return true;
    return done / total >= (t.y > this.from.y ? 0.22 : 0.5);
  }

  update(dt: number, t: number): void {
    this.now = t * 1000;
    this.c.update(dt, t);
    const want = this.cell.y;
    if (want !== this.y && (!this.hop || this.hop.b !== want)) {
      const a = this.holder.position.y;
      this.hop = { a, b: want, t0: this.now, arc: want > a ? HOP_ARC : HOP_ARC * 0.4 };
      this.y = want;
    }
    if (this.hop) {
      const s = Math.min(1, (this.now - this.hop.t0) / HOP_MS);
      const e = this.hop.b > this.hop.a ? 1 - (1 - s) ** 2 : s * s;
      this.holder.position.y = this.hop.a + (this.hop.b - this.hop.a) * e + 4 * this.hop.arc * s * (1 - s);
      if (s >= 1) {
        this.holder.position.y = this.hop.b;
        this.hop = null;
      }
    }
  }
}
