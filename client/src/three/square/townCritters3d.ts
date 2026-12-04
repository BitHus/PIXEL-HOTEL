// TN2 TOWN CRITTERS + CARRIED THINGS (owner 4 Dec: a few animals, crates carried, a sweeper): ONE instanced mesh of unit boxes (per-instance
// colour, about 230 triangles, one draw call) holds four pigeons that peck round the fountain and flutter off when you come close, a dog that
// trots between the stalls, a cat curled on a bench, the crates the townsfolk carry and the sweeper's broom. All poses are plain maths on
// the instance matrices (still under reduced motion). Looks only; no rules here.
import * as THREE from 'three';
import { BUILD_CELL, paletteColor, type PaletteName, type Point } from '@pixel-hotel/shared';

const CAP = 48;
export const PIGEONS = 4;
/** A pigeon flutters off when you come this close (cells) and lands this far from where it was. */
export const SCARE_CELLS = 2.4;
export const FLIGHT_S = 1.1;
const DOG_SPEED = 1.7;

type Part = { c: PaletteName; s: [number, number, number] };

export interface TownCritters {
  readonly mesh: THREE.InstancedMesh;
  /** A crate carried at (x, y) px at height h (units), turned yaw; slot 0..CARRY_SLOTS-1; null = hidden. */
  carry(slot: number, at: { x: number; y: number; h: number; yaw: number } | null): void;
  /** The sweeper's broom: base point (px), the way it faces, the sweep angle now. */
  broom(at: { x: number; y: number; yaw: number; sweep: number } | null): void;
  update(dt: number, t: number, me: Point | null, reduced: boolean): void;
  dispose(): void;
}
export const CARRY_SLOTS = 3;

export interface CrittersInput {
  /** Places pigeons may roost (cells, units) round the fountain. */
  roosts: { x: number; z: number }[];
  /** The dog's rounds: points in px and a path finder (null = none). */
  stops: Point[];
  path(a: Point, b: Point): Point[] | null;
  /** The cat's place: x, z in units, height of the seat, yaw. */
  cat: { x: number; y: number; z: number; yaw: number } | null;
}

const hash = (a: number, b: number): number => {
  let h = Math.imul(a + 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  return ((h ^ (h >>> 12)) >>> 0) / 4294967296;
};

interface Pigeon {
  at: { x: number; z: number };
  from: { x: number; z: number };
  to: { x: number; z: number };
  /** 0..1 flight progress; 1 = on the ground. */
  fly: number;
  yaw: number;
  peckAt: number;
  roost: number;
  first: number;
}
interface Dog {
  p: Point;
  path: Point[];
  wait: number;
  yaw: number;
  stop: number;
  n: number;
}

export function createTownCritters(inp: CrittersInput): TownCritters {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, CAP);
  mesh.name = 'town-critters';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.count = 0;
  const colours: PaletteName[] = [];
  const sizes: [number, number, number][] = [];
  const reg = (c: PaletteName, s: [number, number, number]): number => {
    colours.push(c);
    sizes.push(s);
    return colours.length - 1;
  };
  const pigeonParts = Array.from({ length: PIGEONS }, (_v, i) => ({ body: reg(i % 2 ? 'silver' : 'steel', [0.15, 0.11, 0.24]), head: reg(i % 2 ? 'steel' : 'slate', [0.085, 0.085, 0.085]) }));
  const dogParts = { body: reg('oak', [0.2, 0.2, 0.46]), head: reg('sand', [0.17, 0.17, 0.2]), tail: reg('walnut', [0.05, 0.05, 0.22]) };
  const catParts = inp.cat ? { body: reg('orange', [0.2, 0.14, 0.3]), head: reg('orange', [0.14, 0.13, 0.13]), tail: reg('rust', [0.05, 0.05, 0.3]) } : null;
  const crateParts = Array.from({ length: CARRY_SLOTS }, () => ({ box: reg('oak', [0.34, 0.24, 0.3]), top: reg('green', [0.26, 0.1, 0.22]) }));
  const broomParts = { handle: reg('walnut', [0.04, 0.95, 0.04]), head: reg('butter', [0.24, 0.05, 0.1]) };
  mesh.count = colours.length;
  const col = new THREE.Color();
  colours.forEach((c, i) => mesh.setColorAt(i, col.set(paletteColor(c))));
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, hidden);

  const tmp = new THREE.Object3D();
  /** Part i placed at root (x, y, z) turned yaw, offset (ox, oy, oz) in the root's frame, tilted rx / rz. */
  const put = (i: number, x: number, y: number, z: number, yaw: number, ox: number, oy: number, oz: number, rx = 0, rz = 0): void => {
    const s = sizes[i]!;
    tmp.position.set(x, y, z);
    tmp.rotation.set(0, yaw, 0);
    tmp.translateX(ox);
    tmp.translateY(oy);
    tmp.translateZ(oz);
    tmp.rotateX(rx);
    tmp.rotateZ(rz);
    tmp.scale.set(s[0], s[1], s[2]);
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
  };
  const hide = (i: number): void => {
    mesh.setMatrixAt(i, hidden);
  };

  // Pigeons: each on its own roost round the fountain.
  const roosts = inp.roosts;
  const pigeons: Pigeon[] = pigeonParts.map((_p, i) => {
    const r = roosts.length ? roosts[Math.floor(hash(i, 21) * roosts.length) % roosts.length]! : { x: 0, z: 0 };
    return { at: { ...r }, from: { ...r }, to: { ...r }, fly: 1, yaw: hash(i, 4) * 6.28, peckAt: hash(i, 8) * 3, roost: -1, first: i };
  });
  const dog: Dog = (() => {
    const s = inp.stops.length ? inp.stops[Math.floor(hash(1, 77) * inp.stops.length)]! : { x: 0, y: 0 };
    return { p: { ...s }, path: [], wait: 2 + hash(2, 5) * 4, yaw: 0, stop: -1, n: 0 };
  })();
  const carried: ({ x: number; y: number; h: number; yaw: number } | null)[] = Array.from({ length: CARRY_SLOTS }, () => null);
  let sweeper: { x: number; y: number; yaw: number; sweep: number } | null = null;

  function dogNext(): void {
    const stops = inp.stops;
    if (stops.length < 2) return;
    dog.n++;
    let s = Math.floor(hash(dog.n, 91) * stops.length);
    if (s === dog.stop) s = (s + 1) % stops.length;
    const path = inp.path(dog.p, stops[s]!);
    dog.stop = s;
    dog.wait = 3 + hash(dog.n, 33) * 6;
    if (path && path.length > 1) dog.path = path.slice(1);
  }

  return {
    mesh,
    carry(slot, at) {
      if (slot >= 0 && slot < CARRY_SLOTS) carried[slot] = at;
    },
    broom(at) {
      sweeper = at;
    },
    update(dt, t, me, reduced) {
      const meU = me ? { x: me.x / BUILD_CELL, z: me.y / BUILD_CELL } : null;
      // Pigeons.
      pigeons.forEach((g, i) => {
        const P = pigeonParts[i]!;
        if (g.fly < 1) {
          g.fly = Math.min(1, g.fly + dt / FLIGHT_S);
          g.at.x = g.from.x + (g.to.x - g.from.x) * g.fly;
          g.at.z = g.from.z + (g.to.z - g.from.z) * g.fly;
          g.yaw = Math.atan2(g.to.x - g.from.x, g.to.z - g.from.z);
        } else if (!reduced && meU && roosts.length > 1 && Math.hypot(meU.x - g.at.x, meU.z - g.at.z) < SCARE_CELLS) {
          // Fly to the roost farthest from you (not the one it is on).
          let best = g.roost;
          let far = -1;
          roosts.forEach((r, ri) => {
            const d = Math.hypot(r.x - meU.x, r.z - meU.z) + hash(i, ri) * 1.5;
            if (ri !== g.roost && d > far) {
              far = d;
              best = ri;
            }
          });
          g.roost = best;
          g.from = { ...g.at };
          g.to = { ...roosts[best]! };
          g.fly = 0;
        }
        const air = g.fly < 1 ? Math.sin(g.fly * Math.PI) * 1.1 : 0;
        const peck = g.fly < 1 || reduced ? 0 : Math.max(0, Math.sin(t * 5 + g.peckAt * 9)) ** 6;
        const flap = g.fly < 1 ? 0.35 * Math.sin(t * 40) : 0;
        put(P.body, g.at.x, 0.1 + air, g.at.z, g.yaw, 0, 0, 0, peck * 0.35, flap);
        put(P.head, g.at.x, 0.1 + air, g.at.z, g.yaw, 0, 0.1 - peck * 0.09, 0.12 + peck * 0.05);
      });
      // Dog: trots along its path, sits a while at each stop, tail wagging.
      const dp = dogParts;
      let moving = false;
      if (dog.path.length > 0) {
        const to = dog.path[0]!;
        const dx = to.x - dog.p.x;
        const dy = to.y - dog.p.y;
        const d = Math.hypot(dx, dy);
        const step = DOG_SPEED * BUILD_CELL * dt;
        if (d <= step) {
          dog.p = { ...to };
          dog.path.shift();
        } else {
          dog.p = { x: dog.p.x + (dx / d) * step, y: dog.p.y + (dy / d) * step };
          dog.yaw = Math.atan2(dx, dy);
        }
        moving = true;
      } else {
        dog.wait -= dt;
        if (dog.wait <= 0) dogNext();
      }
      {
        const x = dog.p.x / BUILD_CELL;
        const z = dog.p.y / BUILD_CELL;
        const bob = moving && !reduced ? Math.abs(Math.sin(t * 11)) * 0.045 : 0;
        const sit = moving ? 0 : 0.05;
        put(dp.body, x, 0.24 - sit + bob, z, dog.yaw, 0, 0, 0, moving ? 0 : -0.25);
        put(dp.head, x, 0.34 - sit * 0.4 + bob, z, dog.yaw, 0, 0, 0.3);
        put(dp.tail, x, 0.3 - sit + bob, z, dog.yaw, 0, 0.04, -0.3, -0.6, reduced ? 0 : Math.sin(t * (moving ? 9 : 5)) * 0.5);
      }
      // Cat: curled on its seat, the tail swaying, a slow look round.
      if (inp.cat && catParts) {
        const c = inp.cat;
        const look = reduced ? 0 : Math.sin(t * 0.35) * 0.5;
        put(catParts.body, c.x, c.y + 0.1, c.z, c.yaw, 0, 0, 0);
        put(catParts.head, c.x, c.y + 0.15, c.z, c.yaw + look, 0, 0.02, 0.18);
        put(catParts.tail, c.x, c.y + 0.05, c.z, c.yaw + (reduced ? 0.4 : 0.4 + Math.sin(t * 1.6) * 0.3), 0.11, 0, -0.12);
      }
      // Carried crates and the broom (set by the life; re-placed every frame so they follow).
      carried.forEach((at, slot) => {
        const p = crateParts[slot]!;
        if (!at) {
          hide(p.box);
          hide(p.top);
          return;
        }
        const bob = reduced ? 0 : Math.abs(Math.sin(t * 8)) * 0.02;
        put(p.box, at.x / BUILD_CELL, at.h + bob, at.y / BUILD_CELL, at.yaw, 0, 0, 0.3);
        put(p.top, at.x / BUILD_CELL, at.h + bob + 0.15, at.y / BUILD_CELL, at.yaw, 0, 0, 0.3);
      });
      if (sweeper) {
        const b = sweeper;
        put(broomParts.handle, b.x / BUILD_CELL, 0.02, b.y / BUILD_CELL, b.yaw + b.sweep, 0, 0.45, 0.42, 0.45);
        put(broomParts.head, b.x / BUILD_CELL, 0.02, b.y / BUILD_CELL, b.yaw + b.sweep, 0, 0.03, 0.62);
      } else {
        hide(broomParts.handle);
        hide(broomParts.head);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
      mesh.dispose();
    },
  };
}
