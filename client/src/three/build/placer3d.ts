// Placing in 3D (like client/src/build/placer.ts for 2D): one ghost of one item, green when it fits and red when not, with a plate on
// its footprint. The session and every check are the shared placing rules (startNewPlacing, startMovePlacing, planGhost, rotateGhost);
// nothing in the room changes until place() asks the GameAPI (hooks.commit). A moved item and what stands on it are hidden meanwhile,
// and what stands on it moves along in the ghost. D21 E14: a ghost that does not fit slides to the nearest spot that does (shared slideGhost), with a short
// gold floor line from the aim; E3: startAt starts the next bag copy at a ready spot (shared nextCopySpot).
import * as THREE from 'three';
import {
  getFurnitureType, moveGhost, moveItem, nextInventoryUid, planGhost, ridersOf, rotateGhost, slideGhost, startMovePlacing, startNewPlacing,
  footprintRect, wallItemRect, PLACE_FREE_FOOT, type FurnitureItem, type Placement, type PlacingSession, type Point, type Room, type SideWall, type SnapMode,
} from '@pixel-hotel/shared';
import { dropFlames, U } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { YAW } from '../core/facing.ts';
import { freeYaw, itemPose3d, WALL_YAW } from '../room/itemPose.ts';
import { surfaceY } from '../room/roomView.ts';
import { staffFacingYaw } from '../room/staffFacing.ts';

export interface Placer3dHooks {
  room(): Room;
  /** All items (placed and in the bag), as the GameAPI last returned them. */
  items(): readonly FurnitureItem[];
  commit(s: PlacingSession, snap: SnapMode): Promise<boolean>;
  /** FP1: true while the build bar's Snap to grid is on (small decor goes to cell middles and turns by quarters). */
  gridSnap?(): boolean;
  /** The session started, ended, moved or turned. */
  changed(): void;
}

const OK = new THREE.MeshStandardMaterial({ color: 0x63c74d, emissive: 0x2a6a20, emissiveIntensity: 0.6, transparent: true, opacity: 0.62, depthWrite: false });
const BAD = new THREE.MeshStandardMaterial({ color: 0xe43b44, emissive: 0x7a1820, emissiveIntensity: 0.6, transparent: true, opacity: 0.62, depthWrite: false });
const PLATE_OK = new THREE.MeshBasicMaterial({ color: 0x63c74d, transparent: true, opacity: 0.35, depthWrite: false });
const PLATE_BAD = new THREE.MeshBasicMaterial({ color: 0xe43b44, transparent: true, opacity: 0.35, depthWrite: false });
/** E14: the short line from where the ghost was aimed to the spot it slid to (candle gold, on the floor). */
const SLIDE_LINE = new THREE.LineBasicMaterial({ color: 0xfeae34, transparent: true, opacity: 0.9, depthTest: false });
/** TESTER 19 DEC H2 (live: the bought candle stand's ghost was too small to find): small decor gets a bright ring and a pointer over it. */
const SMALL_OK = new THREE.MeshBasicMaterial({ color: 0x63c74d, transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide });
const SMALL_BAD = new THREE.MeshBasicMaterial({ color: 0xe43b44, transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide });
/** Ring radius (world units) and the pointer's height over the piece's foot. */
const SMALL_RING = 0.55;
const SMALL_POINTER_Y = 1.2;

/** A model as a ghost: one see-through material, no lights (adding or removing lights recompiles every shader). */
function ghostOf(typeId: string): THREE.Group {
  const t = getFurnitureType(typeId);
  const g = furnitureModel(typeId, t.w, t.d);
  const lights: THREE.Object3D[] = [];
  g.traverse((o) => {
    if (o instanceof THREE.Light) lights.push(o);
    if (o instanceof THREE.Mesh) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
  for (const l of lights) l.parent?.remove(l);
  // A ghost has no flames: without this every rebuilt ghost (riders: every move) grew kit.flames for good.
  for (const f of dropFlames(g)) f.mesh.removeFromParent();
  return g;
}

function paint(g: THREE.Object3D, m: THREE.Material): void {
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = m;
  });
}

export class Placer3d {
  private session: PlacingSession | null = null;
  private plan: Placement | null = null;
  private shift = false;
  private busy = false;
  readonly group = new THREE.Group();
  /** What you see and grab: the piece, its plate and what rides on it. The ring and the pointer of small decor join only while they show:
   *  unused they stay at the world's origin, and the grab box (which counts hidden meshes) ran from there to the ghost and ate the floor taps. */
  private readonly body = new THREE.Group();
  private ghost: THREE.Group | null = null;
  private ghostType = '';
  private readonly plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), PLATE_OK);
  private readonly riders = new THREE.Group();
  /** E14: the centre the plan came from (the aim, or the slid spot) and whether it slid. */
  private planCenter: Point | null = null;
  private slidNow = false;
  /** H2: the ring round a small piece's foot and the pointer over it (only for placeFree decor). */
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(SMALL_RING - 0.07, SMALL_RING, 32), SMALL_OK);
  private readonly pointer = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 4), SMALL_OK);
  private readonly slideLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), SLIDE_LINE);

  constructor(scene: THREE.Scene, private readonly h: Placer3dHooks) {
    this.plate.rotation.x = -Math.PI / 2;
    this.plate.renderOrder = 3;
    this.slideLine.renderOrder = 4;
    this.slideLine.visible = false;
    this.slideLine.frustumCulled = false;
    this.ring.renderOrder = 5;
    this.pointer.renderOrder = 5;
    this.pointer.rotation.x = Math.PI; // tip down
    this.body.add(this.plate, this.riders);
    this.group.add(this.body, this.slideLine);
    this.group.visible = false;
    scene.add(this.group);
    window.addEventListener('keydown', (e) => this.setShift(e.shiftKey));
    window.addEventListener('keyup', (e) => this.setShift(e.shiftKey));
  }

  get active(): boolean {
    return this.session !== null;
  }
  get valid(): boolean {
    return this.plan?.ok === true;
  }
  /** The planned spot of the ghost (valid or not), or null. */
  get planned(): Placement | null {
    return this.session ? this.plan : null;
  }
  get typeId(): string | null {
    return this.session?.typeId ?? null;
  }
  get uid(): number | null {
    return this.session?.uid ?? null;
  }
  get moving(): boolean {
    return (this.session?.origin ?? null) !== null;
  }
  /** E14: true while the ghost did not fit where it was aimed and shows at the nearest spot that does (placing puts it there). */
  get slid(): boolean {
    return this.session !== null && this.slidNow;
  }
  /** The ghost's centre (world px) as the session aims it. */
  get center(): Point | null {
    return this.session?.center ?? null;
  }
  /** FP1: how the ghost snaps now: whole px with Shift, cell middles with Snap to grid, else the fine 4 px. */
  get snap(): SnapMode {
    return this.shift ? false : this.h.gridSnap?.() ? 'grid' : true;
  }
  /** FP1: the wall side the ghost of a wall piece aims at (null = a back wall). */
  get side(): SideWall | null {
    return this.session?.side ?? null;
  }
  /** FP1: true while the ghost is small decor (placed free). */
  get free(): boolean {
    return this.session ? getFurnitureType(this.session.typeId).placeFree === true : false;
  }
  /** The ghost as a placed item (for rules that read the room with it, e.g. seat comfort), or null when none or it does not fit. */
  ghostItem(): FurnitureItem | null {
    const s = this.session;
    const p = this.plan;
    if (!s || !p?.ok) return null;
    return { uid: -1, typeId: s.typeId, ownerId: 0, roomId: this.h.room().id, x: p.x, y: p.y, facing: p.facing, onItemUid: p.onItemUid, ...(p.wallSide ? { wallSide: p.wallSide, z: p.z ?? 0 } : {}) };
  }
  /** The visible placement point, including a slide or a tabletop. A wall piece aims at the centre of its plate. */
  get dragAnchor(): THREE.Vector3 | null {
    if (!this.session || !this.ghost) return null;
    return getFurnitureType(this.session.typeId).wall ? this.plate.position : this.ghost.position;
  }

  /** The ghost (for its screen rectangle), or null. */
  get object(): THREE.Object3D | null {
    return this.session ? this.body : null;
  }

  /** Items not drawn in the room now: a moved item and what stands on it. */
  hiddenUids(): Set<number> {
    const s = this.session;
    if (!s?.origin || s.uid === null) return new Set();
    return new Set([s.uid, ...ridersOf(this.h.items(), s.uid).map((r) => r.uid)]);
  }

  startNew(typeId: string, center: Point): boolean {
    const uid = nextInventoryUid(this.h.items(), typeId);
    if (uid === null) return false;
    this.session = startNewPlacing(typeId, center, uid);
    this.changed();
    return true;
  }

  /**
   * E3 'Another one': a ghost of the next bag copy of this type at a ready spot (shared nextCopySpot: same facing, turn and wall).
   * False when the bag has none left.
   */
  startAt(at: Omit<PlacingSession, 'uid' | 'origin'>): boolean {
    const uid = nextInventoryUid(this.h.items(), at.typeId);
    if (uid === null) return false;
    this.session = { ...at, uid, origin: null };
    this.changed();
    return true;
  }

  startMove(uid: number): boolean {
    const item = this.h.items().find((i) => i.uid === uid && i.roomId === this.h.room().id);
    if (!item) return false;
    this.session = startMovePlacing(item);
    this.changed();
    return true;
  }

  /** Aims the ghost. FP1: `wall` = the side or front wall a wall piece aims at with the height of its middle (px); absent = the floor, a top or a back wall. */
  moveTo(center: Point, wall?: { side: SideWall; mid: number }): void {
    if (!this.session) return;
    const { side: _side, mid: _mid, ...rest } = moveGhost(this.session, center);
    this.session = wall ? { ...rest, side: wall.side, mid: wall.mid } : rest;
    this.changed();
  }

  rotate(): void {
    if (!this.session) return;
    this.session = rotateGhost(this.session, undefined, this.h.gridSnap?.() === true);
    this.changed();
  }

  /** FP1: the snap mode changed (the Snap to grid toggle): the ghost is planned again. */
  replan(): void {
    if (this.session) this.changed();
  }

  setShift(on: boolean): void {
    if (on === this.shift) return;
    this.shift = on;
    if (this.session) this.changed();
  }

  /** Places the ghost (nothing while it is red). True when it was placed. */
  async place(): Promise<boolean> {
    const s = this.session;
    if (!s || this.busy || !this.valid) return false;
    this.busy = true;
    // E14: a slid ghost goes down where it shows (the spot that fits), not where it was aimed.
    const at = this.slidNow && this.planCenter ? { ...s, center: this.planCenter } : s;
    const ok = await this.h.commit(at, this.snap).finally(() => (this.busy = false));
    if (!ok || this.session !== s) return false;
    this.session = null;
    this.changed();
    return true;
  }

  /** Stops placing: a moved item stays where it was, a bag item stays in the bag. */
  cancel(): void {
    if (!this.session) return;
    this.session = null;
    this.changed();
  }

  private changed(): void {
    this.update();
    this.h.changed();
  }

  private update(): void {
    const s = this.session;
    if (!s) {
      this.plan = null;
      this.planCenter = null;
      this.slidNow = false;
      this.group.visible = false;
      return;
    }
    const room = this.h.room();
    const items = this.h.items();
    // E14 (shared placeNearest.ts): a ghost that does not fit slides to the nearest spot that does (2 cells at most); none near = red as before.
    // Small decor follows the pointer freely and side-wall pieces have their own wall rule: they never slide.
    const t0 = getFurnitureType(s.typeId);
    const slide = slideGhost(room, items, s, this.snap, (t0.placeFree === true && !t0.wall) || s.side ? 0 : undefined);
    const plan = slide?.plan ?? planGhost(room, items, s, this.snap);
    const planCenter = slide?.center ?? s.center;
    this.plan = plan;
    this.planCenter = planCenter;
    this.slidNow = slide?.slid === true;
    const type = getFurnitureType(s.typeId);
    if (this.ghostType !== s.typeId) {
      if (this.ghost) this.body.remove(this.ghost);
      this.ghost = ghostOf(s.typeId);
      this.ghostType = s.typeId;
      this.body.add(this.ghost);
    }
    const ghost = this.ghost!;
    const mat = plan.ok ? OK : BAD;
    paint(ghost, mat);
    const under = plan.onItemUid !== null ? items.find((i) => i.uid === plan.onItemUid) : undefined;
    const lift = under ? surfaceY(under.typeId) : null;
    const p = itemPose3d(room, plan, type, lift);
    ghost.position.set(p.x, p.y, p.z);
    ghost.rotation.y = type.wall ? WALL_YAW[plan.wallSide ?? 'back'] : freeYaw(staffFacingYaw(s.typeId, under) ?? YAW[plan.facing], plan.rot);
    // The plate: the footprint on the floor or surface, or the part of the wall it covers.
    this.plate.material = plan.ok ? PLATE_OK : PLATE_BAD;
    if (type.wall && plan.wallSide) {
      // FP1: a side or front wall: the plate lies on that wall's face, behind the piece.
      const r = wallItemRect(plan, type);
      const back = type.d / U / 2 - 0.005;
      this.plate.rotation.set(0, WALL_YAW[plan.wallSide], 0);
      this.plate.scale.set(r.w / U, r.h / U, 1);
      this.plate.position.set(p.x - (plan.wallSide === 'left' ? back : plan.wallSide === 'right' ? -back : 0), p.y + r.h / U / 2, p.z + (plan.wallSide === 'front' ? back : 0));
    } else if (type.wall) {
      const r = wallItemRect(plan, type);
      this.plate.rotation.set(0, 0, 0);
      this.plate.scale.set(r.w / U, r.h / U, 1);
      this.plate.position.set(p.x, p.y + r.h / U / 2, p.z - type.d / U / 2 + 0.005);
    } else if (type.placeFree) {
      // FP1 small decor: a small plate under its middle (it takes no cell), on the floor or on the top it stands on.
      const size = (PLACE_FREE_FOOT * 2) / U;
      this.plate.rotation.set(-Math.PI / 2, 0, -freeYaw(0, plan.rot));
      this.plate.scale.set(size, size, 1);
      this.plate.position.set(p.x, (lift ?? 0) + 0.02, p.z);
    } else {
      const r = footprintRect(plan, type);
      this.plate.rotation.set(-Math.PI / 2, 0, 0);
      this.plate.scale.set(r.w / U, r.h / U, 1);
      this.plate.position.set((r.x + r.w / 2) / U, (lift ?? 0) + 0.02, (r.y + r.h / 2) / U);
    }
    // H2: small decor (not on a wall) shows a ring round its foot and a pointer over it, drawn over everything, so it is easy to find.
    const small = type.placeFree === true && !type.wall;
    if (!small) this.body.remove(this.ring, this.pointer);
    else {
      this.body.add(this.ring, this.pointer);
      const m = plan.ok ? SMALL_OK : SMALL_BAD;
      this.ring.material = this.pointer.material = m;
      this.ring.rotation.set(-Math.PI / 2, 0, 0);
      this.ring.position.set(p.x, (lift ?? 0) + 0.03, p.z);
      this.pointer.position.set(p.x, (lift ?? 0) + Math.max(SMALL_POINTER_Y, type.height / U + 0.5), p.z);
    }
    // E14: a short gold line on the floor from the aim to the slid spot.
    // (A wall piece slides along its wall: the ghost itself shows it, no floor line.)
    this.slideLine.visible = this.slidNow && !type.wall;
    if (this.slideLine.visible) {
      const ly = (lift ?? 0) + 0.04;
      const pos = this.slideLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      pos.setXYZ(0, s.center.x / U, ly, s.center.y / U);
      pos.setXYZ(1, planCenter.x / U, ly, planCenter.y / U);
      pos.needsUpdate = true;
    }
    // What stands on a moved item moves along.
    this.riders.clear();
    if (s.origin && s.uid !== null && ridersOf(items, s.uid).length > 0) {
      const to = { x: plan.x, y: plan.y, facing: plan.facing, onItemUid: plan.onItemUid, roomId: room.id };
      const top = surfaceY(s.typeId) + (lift ?? 0);
      for (const r of ridersOf(moveItem(items, s.uid, to), s.uid)) {
        const rt = getFurnitureType(r.typeId);
        const g = ghostOf(r.typeId);
        paint(g, mat);
        const rp = itemPose3d(room, r, rt, top);
        g.position.set(rp.x, rp.y, rp.z);
        g.rotation.y = freeYaw(YAW[r.facing], r.rot);
        this.riders.add(g);
      }
    }
    this.group.visible = true;
  }
}
