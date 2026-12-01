// Placing in 3D (like client/src/build/placer.ts for 2D): one ghost of one item, green when it fits and red when not, with a plate on
// its footprint. The session and every check are the shared placing rules (startNewPlacing, startMovePlacing, planGhost, rotateGhost);
// nothing in the room changes until place() asks the GameAPI (hooks.commit). A moved item and what stands on it are hidden meanwhile,
// and what stands on it moves along in the ghost.
import * as THREE from 'three';
import {
  getFurnitureType, moveGhost, moveItem, nextInventoryUid, planGhost, ridersOf, rotateGhost, startMovePlacing, startNewPlacing,
  footprintRect, wallItemRect, type FurnitureItem, type Placement, type PlacingSession, type Point, type Room,
} from '@pixel-hotel/shared';
import { dropFlames, U } from '../kit.ts';
import { furnitureModel } from '../models.ts';
import { YAW } from '../core/facing.ts';
import { itemPose3d } from '../room/itemPose.ts';
import { surfaceY } from '../room/roomView.ts';

export interface Placer3dHooks {
  room(): Room;
  /** All items (placed and in the bag), as the GameAPI last returned them. */
  items(): readonly FurnitureItem[];
  commit(s: PlacingSession, snap: boolean): Promise<boolean>;
  /** The session started, ended, moved or turned. */
  changed(): void;
}

const OK = new THREE.MeshStandardMaterial({ color: 0x63c74d, emissive: 0x2a6a20, emissiveIntensity: 0.6, transparent: true, opacity: 0.62, depthWrite: false });
const BAD = new THREE.MeshStandardMaterial({ color: 0xe43b44, emissive: 0x7a1820, emissiveIntensity: 0.6, transparent: true, opacity: 0.62, depthWrite: false });
const PLATE_OK = new THREE.MeshBasicMaterial({ color: 0x63c74d, transparent: true, opacity: 0.35, depthWrite: false });
const PLATE_BAD = new THREE.MeshBasicMaterial({ color: 0xe43b44, transparent: true, opacity: 0.35, depthWrite: false });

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
  private ghost: THREE.Group | null = null;
  private ghostType = '';
  private readonly plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), PLATE_OK);
  private readonly riders = new THREE.Group();

  constructor(scene: THREE.Scene, private readonly h: Placer3dHooks) {
    this.plate.rotation.x = -Math.PI / 2;
    this.plate.renderOrder = 3;
    this.group.add(this.plate, this.riders);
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
  /** The ghost's centre (world px) as the session aims it. */
  get center(): Point | null {
    return this.session?.center ?? null;
  }
  /** The ghost as a placed item (for rules that read the room with it, e.g. seat comfort), or null when none or it does not fit. */
  ghostItem(): FurnitureItem | null {
    const s = this.session;
    const p = this.plan;
    if (!s || !p?.ok) return null;
    return { uid: -1, typeId: s.typeId, ownerId: 0, roomId: this.h.room().id, x: p.x, y: p.y, facing: p.facing, onItemUid: p.onItemUid };
  }
  /** The ghost (for its screen rectangle), or null. */
  get object(): THREE.Object3D | null {
    return this.session ? this.group : null;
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

  startMove(uid: number): boolean {
    const item = this.h.items().find((i) => i.uid === uid && i.roomId === this.h.room().id);
    if (!item) return false;
    this.session = startMovePlacing(item);
    this.changed();
    return true;
  }

  moveTo(center: Point): void {
    if (!this.session) return;
    this.session = moveGhost(this.session, center);
    this.changed();
  }

  rotate(): void {
    if (!this.session) return;
    this.session = rotateGhost(this.session);
    this.changed();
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
    const ok = await this.h.commit(s, !this.shift).finally(() => (this.busy = false));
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
      this.group.visible = false;
      return;
    }
    const room = this.h.room();
    const items = this.h.items();
    const plan = planGhost(room, items, s, !this.shift);
    this.plan = plan;
    const type = getFurnitureType(s.typeId);
    if (this.ghostType !== s.typeId) {
      if (this.ghost) this.group.remove(this.ghost);
      this.ghost = ghostOf(s.typeId);
      this.ghostType = s.typeId;
      this.group.add(this.ghost);
    }
    const ghost = this.ghost!;
    const mat = plan.ok ? OK : BAD;
    paint(ghost, mat);
    const under = plan.onItemUid !== null ? items.find((i) => i.uid === plan.onItemUid) : undefined;
    const lift = under ? surfaceY(under.typeId) : null;
    const p = itemPose3d(room, plan, type, lift);
    ghost.position.set(p.x, p.y, p.z);
    ghost.rotation.y = type.wall ? 0 : YAW[plan.facing];
    // The plate: the footprint on the floor or surface, or the part of the wall it covers.
    this.plate.material = plan.ok ? PLATE_OK : PLATE_BAD;
    if (type.wall) {
      const r = wallItemRect(plan, type);
      this.plate.rotation.set(0, 0, 0);
      this.plate.scale.set(r.w / U, r.h / U, 1);
      this.plate.position.set(p.x, p.y + r.h / U / 2, p.z - type.d / U / 2 + 0.005);
    } else {
      const r = footprintRect(plan, type);
      this.plate.rotation.set(-Math.PI / 2, 0, 0);
      this.plate.scale.set(r.w / U, r.h / U, 1);
      this.plate.position.set((r.x + r.w / 2) / U, (lift ?? 0) + 0.02, (r.y + r.h / 2) / U);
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
        g.rotation.y = YAW[r.facing];
        this.riders.add(g);
      }
    }
    this.group.visible = true;
  }
}
