// REALM DROPS (B1 S3/S4; game/roomDrops3d.ts for the realm): the realm's ground drops. About every SHOP_TICK_MS it asks the GameAPI to
// step them (realmDropsStep: the pop, the magnet, pickups into the bag within REALM_DROP_LEVELS, life end) and draws what comes back:
// the mine's drop model on a rank glow ring, lying on its level (RealmDrop.lvl), the pop arc, a bob at rest, and the FLY-IN to the
// avatar on pickup. Draws only.
import * as THREE from 'three';
import { popHeight, SHOP_TICK_MS, type GameAPI, type Rank, type RealmDrop, type RealmDropsView } from '@pixel-hotel/shared';
import type { GainPopups } from '../../ui/gainPopups.ts';
import type { Toast } from '../../ui/toast.ts';
import { U } from '../kit.ts';
import { disposeOwn } from '../core/disposeTree.ts';
import { itemColor } from '../core/itemColor.ts';
import { FLY_IN_S, flyCurve, followK, magnetLift } from '../fx/gemLook.ts';
import { GemLayer } from '../fx/gems3d.ts';
import { guideEvent } from '../game/guideEvents3d.ts';
import { dropModel } from '../mine/mineMobs3d.ts';

const GLOW: Partial<Record<Rank, number>> = { rare: 0xd8dee9, ultra_rare: 0xffc83d, legendary: 0xff4fd8 };
/** Realm drops draw a little bigger than the mine's (the realm is seen from farther away). */
const SCALE = 1.5;
const BAG_FULL_GAP_MS = 4000;

interface View {
  root: THREE.Group;
  glow: THREE.Mesh | null;
  rank: Rank;
  /** The pop colour on arrival. */
  color: string;
  x: number;
  y: number;
  z: number;
  fly: number;
}

export interface RealmDrops3dHooks {
  api: GameAPI;
  parent: THREE.Object3D;
  toast: Toast;
  popups: GainPopups;
  /** The avatar's feet (world units): the fly-in target. */
  avatar(): { x: number; y: number; z: number };
  /** Something went into the bag (hotbar counts). */
  bagChanged(): void;
}

function glowRing(rank: Rank): THREE.Mesh | null {
  const c = GLOW[rank];
  if (c === undefined) return null;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.3, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  ring.position.y = 0.025;
  return ring;
}

export function setupRealmDrops3d(h: RealmDrops3dHooks) {
  const group = new THREE.Group();
  group.name = 'realmDrops';
  h.parent.add(group);
  /** The collect pop (instanced, pooled particles; fx/gems3d.ts). */
  const fx = new GemLayer(group, 48);
  const views = new Map<number, View>();
  let drops: RealmDrop[] = [];
  let wait = 0;
  let busy = false;
  let lastFull = -Infinity;
  let lastStep = performance.now();
  /** How many drops flew into the bag (e2e). */
  let picked = 0;

  const take = (v: RealmDropsView): void => {
    drops = v.drops;
    for (const d of [...v.picked, ...v.banked]) {
      const view = views.get(d.id);
      if (view && view.fly < 0) view.fly = 0;
    }
    picked += v.picked.length;
    if (v.gains.length > 0) h.popups.show(v.gains);
    for (const g of v.gains) {
      if (g.itemId.endsWith('_seed')) guideEvent('seed_gained');
      if (g.itemId === 'stone_seed') guideEvent('stone_seed_gained');
    }
    if (v.picked.length > 0 || v.banked.length > 0) h.bagChanged();
    if (v.bagFull && performance.now() - lastFull > BAG_FULL_GAP_MS) {
      lastFull = performance.now();
      h.toast('Bag full: make room, then walk over it again.');
    }
  };

  const step = (): void => {
    if (busy) return;
    busy = true;
    const now = performance.now();
    const dt = now - lastStep;
    lastStep = now;
    void h.api
      .realmDropsStep(dt)
      .then(take)
      .catch(() => undefined)
      .finally(() => (busy = false));
  };

  return {
    update(dt: number, t: number): void {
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
          v = { root, glow, rank: d.rank, color: itemColor(d.item), x: d.x / U, y: d.lvl, z: d.y / U, fly: -1 };
          views.set(d.id, v);
          group.add(root);
        }
        if (v.fly >= 0) continue;
        v.x += (d.x / U - v.x) * k;
        v.z += (d.y / U - v.z) * k;
        v.y = d.lvl;
        const bob = d.state === 'rest' ? Math.sin(t * 3 + d.id) * 0.04 : 0;
        const arc = d.state === 'magnet' ? magnetLift(Math.hypot(d.x - me.x * U, d.y - me.z * U)) : 0;
        v.root.position.set(v.x, v.y + popHeight(d) / U + bob + arc, v.z);
        const chunk = v.root.getObjectByName('chunk');
        if (chunk) chunk.rotation.y = t * 2 + d.id;
      }
      for (const [id, v] of views) {
        if (v.glow) {
          const m = v.glow.material as THREE.MeshBasicMaterial;
          if (v.rank === 'legendary') m.color.setHSL((t * 0.4 + id * 0.13) % 1, 0.9, 0.6);
          m.opacity = 0.55 + Math.sin(t * 4 + id) * 0.2;
        }
        if (here.has(id) && v.fly < 0) continue;
        if (v.fly < 0) v.fly = 0;
        v.fly += dt / FLY_IN_S;
        const c = flyCurve(v.fly);
        v.root.position.set(v.x + (me.x - v.x) * c.p, v.y + (me.y + 0.9 - v.y) * c.p + c.lift, v.z + (me.z - v.z) * c.p);
        v.root.scale.setScalar(SCALE * Math.max(0.01, c.scale));
        if (v.fly >= 1) {
          fx.pop(me.x, me.y + 0.9, me.z, v.color);
          disposeOwn(v.root);
          views.delete(id);
        }
      }
      fx.end(dt);
    },
    /** Step on the next frame (entering, a break just popped drops). */
    poke(): void {
      wait = 0;
    },
    clear(): void {
      for (const v of views.values()) disposeOwn(v.root);
      views.clear();
      drops = [];
      lastStep = performance.now();
    },
    get drops(): readonly RealmDrop[] {
      return drops;
    },
    get picked(): number {
      return picked;
    },
  };
}

export type RealmDrops3d = ReturnType<typeof setupRealmDrops3d>;
