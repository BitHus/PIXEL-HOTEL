// D25 LITTLE SECRETS on the castle square (ROADMAP D25; the pure parts and numbers are secrets.ts): never advertised, no toast, no reward,
// nothing in the save. Wired in square3d.ts (tap / update / enter / leave).
//  - THE LANTERN: a tap on a lamp post sets its lantern head rocking. The posts are baked into the town mesh, so a loose copy of the head
//    (glass + cap + knob, 3 small meshes, about 30 triangles, drawn ONLY while it rocks) sits over the baked one, a touch bigger, and rocks
//    on its seat. Reduced motion: nothing moves (the tap just does what a ground tap did).
//  - THE CRUMB: a tap on a pigeon from 3 to 9 cells away tosses it a crumb (no item, nothing spent); the pigeons near it waddle up and peck
//    (townCritters3d.ts crumb hook). One tiny mesh while it lies there.
//  - GOOD MORNING: on the first square visit of the local day the first seller you pass waves and says a morning / day / evening line
//    (the day is remembered on THIS DEVICE only, localStorage ph3d:squareMorning; never the save).
import * as THREE from 'three';
import { BUILD_CELL, type Point, type SquareScene, type StallId } from '@pixel-hotel/shared';
import { prefersReducedMotion } from '../core/drawer3d.ts';
import { mat } from '../kit.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import {
  CRUMB_FLY_S, CRUMB_LIFE_S, CRUMB_TAP_CELLS, crumbArc, crumbSpot, firstVisitToday, LAMP_PIVOT_Y, LAMP_REACH_CELLS, LAMP_SWING_S, LAMP_TAP_RADIUS,
  LAMP_TOP_Y, lampSwing, localDayKey, morningLine, MORNING_GREET_PX, nearestSeller,
} from './secrets.ts';
import { cone, tube } from './townPieces3d.ts';

const MORNING_KEY = 'ph3d:squareMorning';
/** The loose lantern head is drawn this much bigger than the baked one, so the baked one hides under it. */
const HEAD_SCALE = 1.12;

export interface SquareSecretsLife {
  crumb(at: { x: number; z: number } | null): void;
  pigeonNear(p: { x: number; z: number }, r: number): { x: number; z: number } | null;
  sellerSay(id: StallId, text: string): void;
}

export interface SquareSecretsHooks {
  me: OwnAvatar3d;
  /** Where the loose pieces are drawn (the square's scene). */
  parent(): THREE.Object3D;
  walkThen(to: Point, then: () => void): void;
  /** The square's life (null while it is being rebuilt). */
  life(): SquareSecretsLife | null;
  /** The stall sellers (stalls3d sellers()). */
  sellers(): readonly { id: StallId; at: Point }[];
}

const deviceStore = (): Pick<Storage, 'getItem' | 'setItem'> | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export function createSquareSecrets(h: SquareSecretsHooks) {
  let lamps: { x: number; z: number }[] = [];
  // THE LANTERN: one loose head, made on the first tap.
  let head: THREE.Group | null = null;
  let swingAge = -1;
  const axis = new THREE.Vector3(1, 0, 0);
  // THE CRUMB.
  let crumb: { mesh: THREE.Mesh; from: THREE.Vector3; to: { x: number; z: number }; age: number; landed: boolean } | null = null;
  // GOOD MORNING.
  let morning: { day: number } | null = null;

  const reduced = (): boolean => prefersReducedMotion();
  const meCells = (): { x: number; z: number } => ({ x: h.me.pos.x / BUILD_CELL, z: h.me.pos.y / BUILD_CELL });
  const faceTo = (x: number, z: number): void => {
    if (!h.me.c.seated) h.me.c.face(Math.atan2(x * BUILD_CELL - h.me.pos.x, z * BUILD_CELL - h.me.pos.y));
  };

  function buildHead(): THREE.Group {
    const g = new THREE.Group();
    g.name = 'secret-lantern';
    // The same pieces as squareWorld3d lampPost's head, relative to the pivot (where the head sits on the post).
    tube(g, 0.12, 0.1, 0.27, mat('gold', 1.6), 0, 2.13 - LAMP_PIVOT_Y, 0, 4);
    cone(g, 0.22, 0.2, 'dusk', 0, 2.4 - LAMP_PIVOT_Y, 0, 4);
    cone(g, 0.05, 0.1, 'dusk', 0, 2.58 - LAMP_PIVOT_Y, 0, 4);
    g.scale.setScalar(HEAD_SCALE);
    g.traverse((o) => {
      o.castShadow = false;
    });
    return g;
  }

  function stopSwing(): void {
    swingAge = -1;
    head?.removeFromParent();
  }

  function stopCrumb(): void {
    if (!crumb) return;
    crumb.mesh.removeFromParent();
    crumb.mesh.geometry.dispose();
    crumb = null;
    h.life()?.crumb(null);
  }

  /** The lamp post a ray points at (nearest along the ray), or null. */
  function lampUnder(ray: THREE.Raycaster): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bestT = Infinity;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const onRay = new THREE.Vector3();
    for (const l of lamps) {
      a.set(l.x, 0, l.z);
      b.set(l.x, LAMP_TOP_Y, l.z);
      if (ray.ray.distanceSqToSegment(a, b, onRay) > LAMP_TAP_RADIUS ** 2) continue;
      const t = onRay.distanceTo(ray.ray.origin);
      if (t < bestT) {
        bestT = t;
        best = l;
      }
    }
    return best;
  }

  function rock(l: { x: number; z: number }): void {
    if (reduced()) return;
    head ??= buildHead();
    const me = meCells();
    const dx = l.x - me.x;
    const dz = l.z - me.z;
    const d = Math.hypot(dx, dz) || 1;
    axis.set(dz / d, 0, -dx / d); // it rocks away from you first
    head.position.set(l.x, LAMP_PIVOT_Y, l.z);
    head.quaternion.identity();
    h.parent().add(head);
    swingAge = 0;
    faceTo(l.x, l.z);
  }

  function toss(spot: { x: number; z: number }): void {
    stopCrumb();
    const p = h.me.c.root.position;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.06), mat('tan'));
    mesh.name = 'secret-crumb';
    mesh.position.set(p.x, p.y + 1, p.z);
    h.parent().add(mesh);
    crumb = { mesh, from: new THREE.Vector3(p.x, p.y + 1, p.z), to: spot, age: reduced() ? CRUMB_FLY_S : 0, landed: false };
    faceTo(spot.x, spot.z);
  }

  return {
    /** Onto the square: the lamps of this scene, and the morning greeting armed on the first visit of the local day. */
    enter(scene: SquareScene, nowMs: number): void {
      lamps = scene.items.filter((it) => it.typeId === 'square_lamp').map((it) => ({ x: it.x / BUILD_CELL, z: (it.y - BUILD_CELL / 2) / BUILD_CELL }));
      const day = localDayKey(nowMs, -new Date(nowMs).getTimezoneOffset());
      morning = firstVisitToday(deviceStore()?.getItem(MORNING_KEY) ?? null, day) ? { day } : null;
    },
    /** True when the ray is on a lamp post (for the place's claims). */
    claims(ray: THREE.Raycaster): boolean {
      return !reduced() && lampUnder(ray) !== null;
    },
    /** A tap ray on a lamp post: rock its lantern (walking up first when far). False = not a lamp (or reduced motion). */
    tapLamp(ray: THREE.Raycaster): boolean {
      if (reduced()) return false;
      const l = lampUnder(ray);
      if (!l) return false;
      const me = meCells();
      const d = Math.hypot(l.x - me.x, l.z - me.z);
      if (d <= LAMP_REACH_CELLS) rock(l);
      else {
        const k = (d - LAMP_REACH_CELLS + 1) / d;
        h.walkThen({ x: (me.x + (l.x - me.x) * k) * BUILD_CELL, y: (me.z + (l.z - me.z) * k) * BUILD_CELL }, () => rock(l));
      }
      return true;
    },
    /** A ground tap (px) on a pigeon 3 to 9 cells away: toss it a crumb. False = not a pigeon (the tap walks as before). */
    tapGround(ground: Point): boolean {
      const life = h.life();
      if (!life) return false;
      const pig = life.pigeonNear({ x: ground.x / BUILD_CELL, z: ground.y / BUILD_CELL }, CRUMB_TAP_CELLS);
      const spot = pig ? crumbSpot(meCells(), pig) : null;
      if (!spot) return false;
      toss(spot);
      return true;
    },
    update(dt: number, nowMs: number): void {
      if (swingAge >= 0 && head) {
        swingAge += dt;
        if (swingAge >= LAMP_SWING_S) stopSwing();
        else head.quaternion.setFromAxisAngle(axis, lampSwing(swingAge, reduced()));
      }
      if (crumb) {
        crumb.age += dt;
        const k = Math.min(1, crumb.age / CRUMB_FLY_S);
        const arc = crumbArc(k);
        crumb.mesh.position.set(
          crumb.from.x + (crumb.to.x - crumb.from.x) * arc.along,
          k < 1 ? crumb.from.y + (0.03 - crumb.from.y) * arc.along + arc.up : 0.03,
          crumb.from.z + (crumb.to.z - crumb.from.z) * arc.along,
        );
        if (k >= 1 && !crumb.landed) {
          crumb.landed = true;
          h.life()?.crumb(crumb.to);
        }
        if (crumb.age >= CRUMB_LIFE_S) stopCrumb();
      }
      if (morning) {
        const life = h.life();
        const s = life ? nearestSeller(h.sellers(), h.me.pos, MORNING_GREET_PX) : null;
        if (life && s) {
          life.sellerSay(s.id, morningLine(new Date(nowMs).getHours(), morning.day));
          try {
            deviceStore()?.setItem(MORNING_KEY, String(morning.day));
          } catch {
            // a full or blocked store: the greeting may come again on the next visit
          }
          morning = null;
        }
      }
    },
    leave(): void {
      stopSwing();
      stopCrumb();
      morning = null;
      lamps = [];
    },
    /** e2e / debug: what is going on now. */
    get state(): { rocking: boolean; crumb: boolean; morningArmed: boolean } {
      return { rocking: swingAge >= 0, crumb: crumb !== null, morningArmed: morning !== null };
    },
  };
}

export type SquareSecrets3d = ReturnType<typeof createSquareSecrets>;
