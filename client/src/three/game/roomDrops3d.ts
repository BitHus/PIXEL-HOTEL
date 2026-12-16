// ROOM DROPS in 3D (owner 30 Nov; shared/src/roomDrops.ts): the ground items of the room you are in. About every SHOP_TICK_MS it asks
// the GameAPI to step them (stepRoomDrops: the pop, the magnet, pickups into the bag, life end) and draws what comes back: the mine's
// OB-8 drop model (a chunk on a rank ring, three/mine/mineMobs3d.ts dropModel) plus a GLOW RING for ranked drops (rare silver, ultra rare
// gold, legendary rainbow), the pop arc from shared popHeight, a bob at rest, and the fly-in to the avatar on pickup. Draws only.
import * as THREE from 'three';
import { popHeight, SHOP_TICK_MS, type GameAPI, type Rank, type RoomDrop, type RoomDropsView } from '@pixel-hotel/shared';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { U } from '../kit.ts';
import { disposeOwn } from '../core/disposeTree.ts';
import { itemColor } from '../core/itemColor.ts';
import { FLY_IN_S, flyCurve, followK, HOP_S, hopLift, magnetLift } from '../fx/gemLook.ts';
import { GemLayer } from '../fx/gems3d.ts';
import { audio3d } from '../audio/audio3d.ts';
import { dropModel } from '../mine/mineMobs3d.ts';

/** The glow ring colour by rank (common has none); legendary cycles the rainbow in update(). */
const GLOW: Partial<Record<Rank, number>> = { rare: 0xd8dee9, ultra_rare: 0xffc83d, legendary: 0xff4fd8 };
/** Room drops draw bigger than the mine's (a room is seen from farther away). */
const SCALE = 1.6;
/** A "Bag full" toast at most this often (ms). */
const BAG_FULL_GAP_MS = 4000;

interface View {
  root: THREE.Group;
  glow: THREE.Mesh | null;
  rank: Rank;
  /** The pop colour on arrival. */
  color: string;
  x: number;
  z: number;
  /** Flying into the avatar after pickup: 0..1, or -1 while on the ground. */
  fly: number;
  /** The hop on its own spot before it comes to you: 0..1 of HOP_S, 1 = done (JOYS D5). */
  hop: number;
}

export interface RoomDrops3dHooks {
  api: GameAPI;
  parent: THREE.Object3D;
  toast: Toast;
  popups: GainPopups;
  /** The avatar's feet in scene units (the fly-in target). */
  avatar(): { x: number; z: number };
  /** Height of the staff boards at a drop's room position, in world units. */
  stepY(p: { x: number; y: number }): number;
  /** Something went into the bag (hotbar counts). */
  bagChanged(): void;
  /** False while another scene draws (mine, crypt): no steps then. */
  active(): boolean;
}

function glowRing(rank: Rank): THREE.Mesh | null {
  const c = GLOW[rank];
  if (c === undefined) return null;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.3, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  ring.position.y = 0.025;
  ring.name = 'glow';
  return ring;
}

export function setupRoomDrops3d(h: RoomDrops3dHooks) {
  const group = new THREE.Group();
  group.name = 'roomDrops';
  h.parent.add(group);
  /** The collect pop (instanced, pooled particles; fx/gems3d.ts). */
  const fx = new GemLayer(group, 48);
  const views = new Map<number, View>();
  const px = { x: 0, y: 0 };
  const stepY = (x: number, z: number): number => {
    px.x = x * U;
    px.y = z * U;
    return h.stepY(px);
  };
  let drops: RoomDrop[] = [];
  let roomId: number | null = null;
  let wait = 0;
  let busy = false;
  let lastFull = -Infinity;

  const clear = (): void => {
    for (const v of views.values()) disposeOwn(v.root);
    views.clear();
    drops = [];
  };

  const take = (v: RoomDropsView): void => {
    if (roomId !== v.roomId) {
      clear();
      roomId = v.roomId;
    }
    drops = v.drops;
    const gone = new Set([...v.picked, ...v.banked].map((d) => d.id));
    for (const id of gone) {
      const view = views.get(id);
      if (view && view.fly < 0) view.fly = 0;
    }
    if (v.gains.length > 0) h.popups.show(v.gains);
    if (v.picked.length > 0 || v.banked.length > 0) h.bagChanged();
    if (v.bagFull && performance.now() - lastFull > BAG_FULL_GAP_MS) {
      lastFull = performance.now();
      h.toast('Bag full: make room, then walk over it again.');
    }
  };

  const step = (): void => {
    if (busy) return;
    busy = true;
    void h.api
      .stepRoomDrops()
      .then(take)
      .catch(() => undefined)
      .finally(() => (busy = false));
  };

  return {
    /** Per frame: steps the rule about every SHOP_TICK_MS and draws the drops. */
    update(dt: number, t: number): void {
      if (!h.active()) return;
      wait -= dt * 1000;
      if (wait <= 0) {
        wait = SHOP_TICK_MS;
        step();
      }
      const here = new Set<number>();
      const me = h.avatar();
      const k = followK(dt);
      fx.begin();
      for (const d of drops) {
        here.add(d.id);
        let v = views.get(d.id);
        if (!v) {
          const root = dropModel(d.item, d.rank);
          const glow = glowRing(d.rank);
          if (glow) root.add(glow);
          root.scale.setScalar(SCALE);
          v = { root, glow, rank: d.rank, color: itemColor(d.item), x: d.x / U, z: d.y / U, fly: -1, hop: 0 };
          views.set(d.id, v);
          group.add(root);
        }
        if (v.fly >= 0) continue;
        if (d.state === 'magnet' && v.hop < 1) {
          // First a little jump where it lies, then it comes.
          v.hop += dt / HOP_S;
          v.root.position.set(v.x, stepY(v.x, v.z) + popHeight(d) / U + hopLift(v.hop), v.z);
          continue;
        }
        v.x += (d.x / U - v.x) * k;
        v.z += (d.y / U - v.z) * k;
        const bob = d.state === 'rest' ? Math.sin(t * 3 + d.id) * 0.04 : 0;
        const arc = d.state === 'magnet' ? magnetLift(Math.hypot(d.x - me.x * U, d.y - me.z * U)) : 0;
        v.root.position.set(v.x, stepY(v.x, v.z) + popHeight(d) / U + bob + arc, v.z);
        const chunk = v.root.getObjectByName('chunk');
        if (chunk) chunk.rotation.y = t * 2 + d.id;
      }
      for (const [id, v] of views) {
        if (v.glow) {
          const m = v.glow.material as THREE.MeshBasicMaterial;
          if (v.rank === 'legendary') m.color.setHSL((t * 0.4 + id * 0.13) % 1, 0.9, 0.6);
          m.opacity = 0.55 + Math.sin(t * 4 + id) * 0.2;
          v.glow.scale.setScalar(1 + Math.sin(t * 2.5 + id) * 0.08);
        }
        if (here.has(id) && v.fly < 0) continue;
        if (v.fly < 0) v.fly = 0;
        if (v.hop < 1) {
          // Picked up without a magnet pull: it still hops first.
          v.hop += dt / HOP_S;
          v.root.position.set(v.x, stepY(v.x, v.z) + hopLift(v.hop), v.z);
          continue;
        }
        v.fly += dt / FLY_IN_S;
        const c = flyCurve(v.fly);
        v.root.position.set(v.x + (me.x - v.x) * c.p, stepY(v.x, v.z) * (1 - c.p) + (0.9 + stepY(me.x, me.z)) * c.p + c.lift, v.z + (me.z - v.z) * c.p);
        v.root.scale.setScalar(SCALE * Math.max(0.01, c.scale));
        if (v.fly >= 1) {
          fx.pop(me.x, 0.9 + stepY(me.x, me.z), me.z, v.color);
          audio3d.pickup(v.rank); // D19 GS3: a clink per piece by rank, rising in a quick row
          disposeOwn(v.root);
          views.delete(id);
        }
      }
      fx.end(dt);
    },
    /** A room opened: forget the old room's drops at once and step the new one. */
    roomOpened(): void {
      clear();
      roomId = null;
      wait = 0;
    },
    /** Something changed now (a drop from the bag): step on the next frame. */
    poke(): void {
      wait = 0;
    },
    /** The drops drawn now (tests, e2e). */
    get drops(): readonly RoomDrop[] {
      return drops;
    },
  };
}

export type RoomDrops3d = ReturnType<typeof setupRoomDrops3d>;
