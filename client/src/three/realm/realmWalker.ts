// REALM WALKER (B1 S3; the /voxel.html prototype avatar.ts driving the game's OWN avatar): moves a Character (OwnAvatar3d.c) over the
// realm. Free movement (stick, keys: the body from shared moveStep) or a path of stand cells (tap-walk: shared findRealmPath through
// GameAPI.realmWalk), one cell at a time, so a new path starts from the cell it is heading to. A change of level is a little HOP (up a
// block it jumps a bit before the edge, down it steps off and drops). W-B3: in the air (a real jump or a fall, shared stepMotion) the
// height is the motion's own (setAir), no eased hop. Draws only.
import { BANK_AROUND, bankAt } from './landBank.ts';
import { groundOf } from './realmLooks.ts';
import { roofProfile } from './realmMeshCore.ts';
import { getCell, HOTEL_WALK_SPEED, isHalfKind, isRoofKind, kindOf, R_WATER, REALM_POND_WATER_TOP, type RealmGrid, type RealmBody, type RealmCell } from '@pixel-hotel/shared';
import type { Character } from '../character.ts';
import { U } from '../kit.ts';

const HOP_MS = 260;
/** Extra height of the hop arc (world units) on top of the level change. */
const HOP_ARC = 0.42;

/** The lowest the boots go on a bank: just under the water's surface. */
const BOOTS_WET = 0.7;

/** The walk grid stays integral. Only lower the drawn boots to the actual roof surface. */
export function roofStandY(g: RealmGrid, body: RealmBody): number {
  const x = Math.floor(body.x);
  const z = Math.floor(body.z);
  const y = body.y - 1;
  // LAND BANK 25 DEC: the rules let a body lean over the water's edge; the boots then follow the drawn slope instead of hanging in the air
  if (getCell(g, x, y, z) === R_WATER) {
    const land = BANK_AROUND.map(([dx, dz]) => groundOf(kindOf(g, x + dx, y, z + dz)) > 0);
    return land.some(Boolean) ? y + Math.max(BOOTS_WET, bankAt(land, x, z, body.x - x, body.z - z, REALM_POND_WATER_TOP).h) : body.y;
  }
  const kind = kindOf(g, x, y, z);
  if (isHalfKind(kind)) return y + 0.5; // SPLICE TREE S4: on a grown slab the boots sit on its half-high top
  if (!isRoofKind(kind)) return body.y;
  const roof = roofProfile(Number(kind.slice(-1)), (a, b) => {
    const n = kindOf(g, x + a, y, z + b);
    return isRoofKind(n) ? Number(n.slice(-1)) : -1;
  });
  return y + roof.height(body.x - x, body.z - z);
}

export class RealmWalker {
  private path: RealmCell[] = [];
  private i = 0;
  private from: RealmCell;
  private y: number;
  private shownY: number;
  private hop: { a: number; b: number; t0: number; arc: number; ms: number } | null = null;
  private now = 0;
  private arrive: (() => void) | null = null;
  /** W-B3: the feet height while airborne (shared stepMotion), null on the ground. */
  private air: number | null = null;

  constructor(
    readonly c: Character,
    at: RealmCell,
  ) {
    this.from = { ...at };
    this.y = at.y;
    this.shownY = at.y;
    this.place(at);
  }

  /** Stands on this cell at once (entering the realm). */
  place(at: RealmCell): void {
    this.path = [];
    this.i = 0;
    this.arrive = null;
    this.hop = null;
    this.air = null;
    this.from = { ...at };
    this.y = this.shownY = at.y;
    this.c.stop();
    this.c.speed = HOTEL_WALK_SPEED;
    this.c.pos = { x: (at.x + 0.5) * U, y: (at.z + 0.5) * U };
    this.c.groundY = at.y;
  }

  /** The stand cell it is in (or stepping onto). */
  get cell(): RealmCell {
    const t = this.path[this.i];
    if (!t || !this.c.walking) return this.from;
    return this.past(t) ? t : this.from;
  }

  /** The cell it will stand on next (a new path starts here). */
  get next(): RealmCell {
    return this.path[this.i] && this.c.walking ? this.path[this.i]! : this.from;
  }

  get walking(): boolean {
    return this.c.walking && this.path.length > 0;
  }

  /** The feet in world units (the eased height). */
  get feet(): { x: number; y: number; z: number } {
    return { x: this.c.pos.x / U, y: this.shownY, z: this.c.pos.y / U };
  }

  /** The free-moving body: the middle in blocks and the stand level. */
  get body(): RealmBody {
    return { x: this.c.pos.x / U, y: this.cell.y, z: this.c.pos.y / U };
  }

  /** The facing on the ground (unit x, z). */
  get facing(): { x: number; z: number } {
    const a = this.c.root.rotation.y;
    return { x: Math.sin(a), z: Math.cos(a) };
  }

  /** Free movement (stick, keys): stands at body b this frame, any path is dropped. `stand` = where a later tap-walk starts. */
  moveFree(b: RealmBody, stand: RealmCell): void {
    this.path = [];
    this.i = 0;
    this.arrive = null;
    this.from = stand;
    // One frame of walking straight to the new spot (the stride follows the distance, so the feet never slide).
    this.c.speed = 1e6;
    this.c.walk([this.c.pos, { x: b.x * U, y: b.z * U }]);
  }

  /** The same without a step: it stands still there (the stick pushes into a wall). */
  standFree(b: RealmBody, stand: RealmCell): void {
    this.moveFree(b, stand);
    this.c.stop();
    this.c.pos = { x: b.x * U, y: b.z * U };
  }

  /** Walks this path of stand cells (it starts at `next`); `arrive` runs at the end. */
  follow(path: RealmCell[], arrive: (() => void) | null = null): void {
    this.c.speed = HOTEL_WALK_SPEED;
    this.path = path;
    this.arrive = arrive;
    this.i = path.length > 1 ? 1 : 0;
    if (path.length <= 1) {
      if (!this.c.walking) {
        this.arrive = null;
        this.path = [];
        arrive?.();
      }
      return;
    }
    if (!this.c.walking) this.from = path[0]!;
    else this.i = 0;
    this.go();
  }

  stop(): void {
    this.path = [];
    this.i = 0;
    this.arrive = null;
    this.c.stop();
  }

  /** Turns toward a world point (a punch, a place). */
  faceTo(x: number, z: number): void {
    const dx = x - this.c.pos.x / U;
    const dz = z - this.c.pos.y / U;
    if (Math.hypot(dx, dz) > 0.05) this.c.face(Math.atan2(dx, dz));
  }

  /**
   * W-B3: the feet height of the airborne motion (null = on the ground again). Call it AFTER moveFree / standFree of the same frame: on
   * landing the shown height takes the new stand level at once (no eased hop on top of the fall).
   */
  setAir(h: number | null): void {
    if (h === null) {
      if (this.air !== null) this.y = this.shownY = this.cell.y;
    } else this.hop = null;
    this.air = h;
  }

  /** In the air (a jump or a fall). */
  get airborne(): boolean {
    return this.air !== null;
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
  private past(t: RealmCell): boolean {
    const fx = (this.from.x + 0.5) * U;
    const fz = (this.from.z + 0.5) * U;
    const total = Math.hypot((t.x + 0.5) * U - fx, (t.z + 0.5) * U - fz);
    const done = Math.hypot(this.c.pos.x - fx, this.c.pos.y - fz);
    if (total < 0.01) return true;
    return done / total >= (t.y > this.from.y ? 0.22 : 0.5);
  }

  /** Per frame, BEFORE the character's own update (it places the root from groundY). */
  update(t: number, grid?: RealmGrid): void {
    this.now = t * 1000;
    if (this.air !== null) {
      this.shownY = this.air;
      this.y = this.cell.y;
      this.c.groundY = this.air;
      return;
    }
    const want = this.cell.y;
    if (want !== this.y && (!this.hop || this.hop.b !== want)) {
      const a = this.shownY;
      this.hop = { a, b: want, t0: this.now, arc: want > a ? HOP_ARC : HOP_ARC * 0.4, ms: HOP_MS };
      this.y = want;
    }
    if (this.hop) {
      const s = Math.min(1, (this.now - this.hop.t0) / this.hop.ms);
      const e = this.hop.b > this.hop.a ? 1 - (1 - s) ** 2 : this.hop.b < this.hop.a ? s * s : s;
      this.shownY = this.hop.a + (this.hop.b - this.hop.a) * e + 4 * this.hop.arc * s * (1 - s);
      if (s >= 1) {
        this.shownY = this.hop.b;
        this.hop = null;
      }
    }
    this.c.groundY = grid && !this.hop ? roofStandY(grid, this.body) : this.shownY;
  }
}
