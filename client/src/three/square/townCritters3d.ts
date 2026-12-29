// TN2 TOWN CRITTERS + CARRIED THINGS (owner 4 Dec: a few animals, crates carried, a sweeper): pigeons that peck round the fountain and
// flutter off when you come close, a dog that trots between the stalls and sits down at each, a cat curled on a bench (ANIMALS 24 DEC: one
// rounded skin each, animals/animalHerd.ts, one draw call per kind), and ONE instanced mesh of unit boxes for the crates the townsfolk
// carry and the sweeper's broom. All poses are plain maths (still under reduced motion). Looks only; no rules here.
// D27 SMALL JOYS 2 (IDEAS-14DEC F2): a small FLOCK (PIGEONS 5, one draw call); walking through it bursts
// every pigeon near you up into the air in a swinging arc, and they glide down round the far side of the fountain (joys2.ts flockArc).
import * as THREE from 'three';
import { BUILD_CELL, paletteColor, type PaletteName, type Point } from '@pixel-hotel/shared';
import { AnimalHerd } from '../animals/animalHerd.ts';
import { Beast } from '../animals/beast3d.ts';
import { turnToward } from '../cat/catPose.ts';
import { catAsleep, catFlick, FLOCK_FLIGHT_S, FLOCK_RADIUS, flockArc, flockStartles, stepCat } from './joys2.ts';
import { CRUMB_PECK_CELLS, CRUMB_PULL_CELLS, waddleStep } from './secrets.ts';

const CAP = 8;
/** Triangles the town's animals in view may use together: the ones by the middle of the screen get the fine skins (animals/animalHerd.ts). */
const ANIMAL_ROOM = 620;
export const PIGEONS = 5;
/** A pigeon flutters off when you come this close (cells) and lands this far from where it was. */
export const SCARE_CELLS = 2.4;
export const FLIGHT_S = 1.1;
const DOG_SPEED = 1.7;
/** 29 DEC: the brown pack donkey and the grey wolfhound (animals/beastRig.ts). Their sizes: the donkey's back just under the horse's; the hound's
 *  head at your chest. */
const DONKEY_SIZE = 0.83;
const HOUND_SIZE = 0.95;
/** This close (cells) they look at you. */
const NOTICE = 3.2;

export interface TownCritters {
  readonly group: THREE.Group;
  /** The animals from a file (the budget test gives them their files itself). */
  readonly beasts: readonly Beast[];
  /** A crate carried at (x, y) px at height h (units), turned yaw; slot 0..CARRY_SLOTS-1; null = hidden. */
  carry(slot: number, at: { x: number; y: number; h: number; yaw: number } | null): void;
  /** The sweeper's broom: base point (px), the way it faces, the sweep angle now. */
  broom(at: { x: number; y: number; yaw: number; sweep: number } | null): void;
  update(dt: number, t: number, me: Point | null, reduced: boolean): void;
  /** D25 LITTLE SECRETS (secrets.ts): a crumb on the ground (cells) that the grounded pigeons near it waddle to and peck; null = none. */
  crumb(at: { x: number; z: number } | null): void;
  /** D25: the grounded pigeon nearest `p` (cells) within `r` cells, or null. */
  pigeonNear(p: { x: number; z: number }, r: number): { x: number; z: number } | null;
  dispose(): void;
}
export const CARRY_SLOTS = 3;

export interface CrittersInput {
  /** Places pigeons may roost (cells, units) round the fountain. */
  roosts: { x: number; z: number }[];
  /** The dog's rounds: points in px and a path finder (null = none). */
  stops: Point[];
  /** The town's spaniel roams. False = it sits at Maud's corner or lives with you (dog/dogCorner3d.ts); then the wolfhound does its rounds. */
  dog: boolean;
  path(a: Point, b: Point): Point[] | null;
  /** The cat's place: x, z in units, height of the seat, yaw. */
  cat: { x: number; y: number; z: number; yaw: number } | null;
  /** The horse and the donkey at their places (units; they face +x) and the pigeons sitting on the fountain's rim. */
  beasts: readonly { kind: 'horse' | 'donkey'; x: number; z: number }[];
  rim: readonly { x: number; y: number; z: number; yaw: number }[];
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
  /** D27: a burst flight (high, swinging, slower) instead of the short hop. */
  high: boolean;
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
  const group = new THREE.Group();
  const herd = new AnimalHerd(group, PIGEONS + 2 + inp.beasts.length + inp.rim.length, 'town-animals', ANIMAL_ROOM, true);
  group.add(mesh);
  const colours: PaletteName[] = [];
  const sizes: [number, number, number][] = [];
  const reg = (c: PaletteName, s: [number, number, number]): number => {
    colours.push(c);
    sizes.push(s);
    return colours.length - 1;
  };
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
  const pigeons: Pigeon[] = Array.from({ length: PIGEONS }, (_p, i) => {
    const r = roosts.length ? roosts[Math.floor(hash(i, 21) * roosts.length) % roosts.length]! : { x: 0, z: 0 };
    return { at: { ...r }, from: { ...r }, to: { ...r }, fly: 1, yaw: hash(i, 4) * 6.28, peckAt: hash(i, 8) * 3, roost: -1, first: i, high: false };
  });
  const dog: Dog = (() => {
    const s = inp.stops.length ? inp.stops[Math.floor(hash(1, 77) * inp.stops.length)]! : { x: 0, y: 0 };
    return { p: { ...s }, path: [], wait: 2 + hash(2, 5) * 4, yaw: 0, stop: -1, n: 0 };
  })();
  const stall = inp.beasts.find((b) => b.kind === 'donkey');
  const donkey = stall ? new Beast('donkey', group, DONKEY_SIZE) : null;
  donkey?.root.position.set(stall!.x, 0, stall!.z);
  if (donkey) donkey.root.rotation.y = Math.PI / 2;
  const hound = !inp.dog && inp.stops.length > 0 ? new Beast('wolfhound', group, HOUND_SIZE) : null;
  const calm = { donkey: 0, hound: 0, eats: 0 };
  /** How far a head at (x, z) facing `yaw` turns to you (radians, never past its shoulder); 0 = you are not near. */
  const toYou = (x: number, z: number, yaw: number, me: { x: number; z: number } | null): number => {
    if (!me || Math.hypot(me.x - x, me.z - z) > NOTICE) return 0;
    const a = Math.atan2(me.x - x, me.z - z) - yaw;
    return Math.max(-0.95, Math.min(0.95, Math.atan2(Math.sin(a), Math.cos(a))));
  };
  /** The donkey: nose in the hay, up again to look round and chew; it looks at you when you come by. */
  const graze = (dt: number, t: number, me: { x: number; z: number } | null, still: boolean): void => {
    if (!donkey || !stall) return;
    const look = toYou(stall.x, stall.z, Math.PI / 2, me);
    calm.donkey = still ? look : calm.donkey + (look - calm.donkey) * Math.min(1, dt * 4);
    const eats = still || look !== 0 ? 0 : THREE.MathUtils.smoothstep(Math.sin(t * 0.32), -0.1, 0.35);
    calm.eats += (eats - calm.eats) * Math.min(1, dt * 2.5);
    donkey.pose({ look: calm.donkey + (still ? 0 : Math.sin(t * 0.5) * 0.14 * (1 - calm.eats)), nod: calm.eats * (0.95 + Math.sin(t * 6) * 0.04), wag: 0.12 }, dt, t, still);
  };
  /** The ones that stay put: a slow nod now and then, a tail that swishes; the rim pigeons look about. */
  const settled = (t: number, still: boolean): void => {
    inp.beasts.forEach((b, i) => (b.kind === 'donkey' && donkey?.here) || herd.put(b.kind, b.x, 0, b.z, Math.PI / 2, still ? {} : { head: Math.max(0, Math.sin(t * 0.55 + i * 2)) ** 3 * 0.16, tail: Math.sin(t * 1.9 + i) * 0.22 }));
    inp.rim.forEach((r, i) => herd.put('pigeon', r.x, r.y, r.z, r.yaw, still ? {} : { head: Math.max(0, Math.sin(t * 1.1 + i * 3)) ** 8 * 0.6 }, 0.95, 0, i % 2 === 0));
  };
  // Everybody stands in place before the first frame.
  herd.begin();
  pigeons.forEach((g, i) => herd.put('pigeon', g.at.x, 0, g.at.z, g.yaw, {}, 1, 0, i % 2 === 0));
  if (inp.dog) herd.put('dog_sit', dog.p.x / BUILD_CELL, 0, dog.p.y / BUILD_CELL, 0, {}, 1.1);
  if (inp.cat) herd.put('cat_curl', inp.cat.x, inp.cat.y, inp.cat.z, inp.cat.yaw, {}, 0.75);
  settled(0, true);
  herd.end();
  const carried: ({ x: number; y: number; h: number; yaw: number } | null)[] = Array.from({ length: CARRY_SLOTS }, () => null);
  let sweeper: { x: number; y: number; yaw: number; sweep: number } | null = null;
  /** D27: where you were last frame (cells), to tell a walk through the flock from standing near it. */
  let lastMe: { x: number; z: number } | null = null;
  let cat = catAsleep();
  /** D25: the crumb the pigeons go for (cells), null = none. */
  let crumbAt: { x: number; z: number } | null = null;

  /** The roost farthest from you for pigeon i (not the one it is on). */
  function farRoost(g: Pigeon, i: number, meU: { x: number; z: number }): number {
    let best = g.roost;
    let far = -1;
    roosts.forEach((r, ri) => {
      const d = Math.hypot(r.x - meU.x, r.z - meU.z) + hash(i, ri) * 1.5;
      if (ri !== g.roost && d > far) {
        far = d;
        best = ri;
      }
    });
    return best;
  }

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

  let houndSit = 1;
  return {
    group,
    beasts: [donkey, hound].filter((b) => b !== null),
    carry(slot, at) {
      if (slot >= 0 && slot < CARRY_SLOTS) carried[slot] = at;
    },
    broom(at) {
      sweeper = at;
    },
    update(dt, t, me, reduced) {
      const meU = me ? { x: me.x / BUILD_CELL, z: me.y / BUILD_CELL } : null;
      // Pigeons. D27: a walk through the flock (fast enough, close enough) bursts every grounded pigeon near you up at once.
      // A jump of more than a cell in one frame is a room switch or a teleport, never a walk.
      const moved = meU && lastMe && dt > 0 ? Math.hypot(meU.x - lastMe.x, meU.z - lastMe.z) : 0;
      const speed = moved < 1 && dt > 0 ? (moved / dt) * BUILD_CELL : 0;
      lastMe = meU;
      let nearest = Infinity;
      if (meU) for (const g of pigeons) if (g.fly >= 1) nearest = Math.min(nearest, Math.hypot(meU.x - g.at.x, meU.z - g.at.z));
      const burst = !reduced && !!meU && roosts.length > 1 && flockStartles(speed, nearest);
      herd.begin();
      pigeons.forEach((g, i) => {
        /** D25: waddling to the crumb (-1 = no, 0 = walking, 1 = there and pecking). */
        let crumbing = -1;
        if (g.fly < 1) {
          g.fly = Math.min(1, g.fly + dt / (g.high ? FLOCK_FLIGHT_S : FLIGHT_S));
          g.at.x = g.from.x + (g.to.x - g.from.x) * g.fly;
          g.at.z = g.from.z + (g.to.z - g.from.z) * g.fly;
          g.yaw = Math.atan2(g.to.x - g.from.x, g.to.z - g.from.z);
        } else if (meU && burst && Math.hypot(meU.x - g.at.x, meU.z - g.at.z) < FLOCK_RADIUS) {
          // Up and away, each to its own spot round the far roost (they never land in one point).
          g.roost = farRoost(g, i, meU);
          const r = roosts[g.roost]!;
          g.from = { ...g.at };
          g.to = { x: r.x + (hash(i, 61) - 0.5) * 0.9, z: r.z + (hash(i, 67) - 0.5) * 0.9 };
          g.fly = 0.001 * i; // a ragged take-off, not one block
          g.high = true;
        } else if (crumbAt && Math.hypot(crumbAt.x - g.at.x, crumbAt.z - g.at.z) < CRUMB_PULL_CELLS) {
          // D25 THE CRUMB (secrets.ts): each pigeon waddles to its own side of the crumb and pecks; a slow step near you does not scare it now.
          const a = hash(i, 41) * Math.PI * 2;
          const w = waddleStep(g.at, { x: crumbAt.x + Math.cos(a) * CRUMB_PECK_CELLS, z: crumbAt.z + Math.sin(a) * CRUMB_PECK_CELLS }, dt, 0.02);
          g.at = w.at;
          g.yaw = Math.atan2(crumbAt.x - g.at.x, crumbAt.z - g.at.z);
          crumbing = w.there ? 1 : 0;
        } else if (!reduced && meU && roosts.length > 1 && Math.hypot(meU.x - g.at.x, meU.z - g.at.z) < SCARE_CELLS) {
          // Fly to the roost farthest from you (not the one it is on).
          g.roost = farRoost(g, i, meU);
          g.from = { ...g.at };
          g.to = { ...roosts[g.roost]! };
          g.fly = 0;
          g.high = false;
        }
        let ax = g.at.x;
        let az = g.at.z;
        let air = 0;
        if (g.fly < 1 && g.high) {
          const arc = flockArc(g.fly, i % 2 ? 1 : -1);
          const dx = g.to.x - g.from.x;
          const dz = g.to.z - g.from.z;
          const d = Math.hypot(dx, dz) || 1;
          ax += (-dz / d) * arc.swing;
          az += (dx / d) * arc.swing;
          air = arc.up;
        } else if (g.fly < 1) air = Math.sin(g.fly * Math.PI) * 1.1;
        const peck = g.fly < 1 || reduced || crumbing === 0 ? 0 : Math.max(0, Math.sin(t * (crumbing === 1 ? 13 : 5) + g.peckAt * 9)) ** (crumbing === 1 ? 2 : 6);
        const flap = g.fly < 1 ? (g.high ? 0.5 : 0.35) * Math.sin(t * (g.high ? 46 : 40) + i) : crumbing === 0 && !reduced ? Math.sin(t * 16 + i) * 0.12 : 0;
        const step = crumbing === 0 && !reduced ? Math.sin(t * 16 + i) * 0.5 : 0;
        herd.put('pigeon', ax, air, az, g.yaw, { head: peck * 0.85, flap: g.fly < 1 ? flap * 1.5 : 0, step, tail: g.fly < 1 ? 1 : 0 }, 1, peck * 0.4, i % 2 === 0);
      });
      // Dog: trots along its path, sits a while at each stop, tail wagging.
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
          dog.yaw = hound ? turnToward(dog.yaw, Math.atan2(dx, dy), 7 * dt) : Math.atan2(dx, dy);
        }
        moving = true;
      } else {
        dog.wait -= dt;
        if (dog.wait <= 0) dogNext();
      }
      if (inp.dog) {
        const x = dog.p.x / BUILD_CELL;
        const z = dog.p.y / BUILD_CELL;
        const bob = moving && !reduced ? Math.abs(Math.sin(t * 11)) * 0.045 : 0;
        const wag = reduced ? 0 : Math.sin(t * (moving ? 9 : 5)) * 0.5;
        // On its feet while it trots; at a stop it sits down and pants.
        herd.put(moving ? 'dog' : 'dog_sit', x, bob, z, dog.yaw, { step: moving && !reduced ? Math.sin(t * 11) * 0.55 : 0, tail: wag, head: reduced ? 0 : moving ? Math.sin(t * 22) * 0.05 : Math.sin(t * 6) * 0.03, flap: reduced ? 0 : moving ? 0.3 + Math.sin(t * 22 - 0.9) * 0.22 : Math.sin(t * 1.3) * 0.05 }, 1.1);
      }
      if (hound) {
        // The wolfhound: a loose trot; at a stop it sits down, and when you come near its eyes follow you and its tail beats the ground.
        const x = dog.p.x / BUILD_CELL;
        const z = dog.p.y / BUILD_CELL;
        hound.root.position.set(x, 0, z);
        hound.root.rotation.y = dog.yaw;
        const look = moving ? 0 : toYou(x, z, dog.yaw, meU);
        const ease = Math.min(1, dt * 5);
        calm.hound += (look - calm.hound) * ease;
        houndSit = Math.max(0, Math.min(1, houndSit + (moving ? -dt * 4 : dt * 2)));
        hound.pose({ speed: moving ? DOG_SPEED : 0, sit: THREE.MathUtils.smoothstep(houndSit, 0, 1), look: calm.hound + (reduced || moving || look !== 0 ? 0 : Math.sin(t * 0.45) * 0.3), wag: look !== 0 ? 0.9 : moving ? 0.25 : 0.1 }, dt, t, reduced);
      }
      graze(dt, t, meU, reduced);
      // Cat: curled on its seat, the tail swaying, a slow look round.
      if (inp.cat) {
        const c = inp.cat;
        // You come near: it turns its head (and a little of itself) to you and flicks its tail once.
        cat = stepCat(cat, meU ? Math.hypot(meU.x - c.x, meU.z - c.z) : Infinity, meU ? Math.atan2(meU.x - c.x, meU.z - c.z) - c.yaw : 0, dt);
        const see = reduced ? 0 : cat.mix * cat.turn;
        const look = reduced ? 0 : Math.sin(t * 0.35) * 0.35 * (1 - cat.mix) + see * 0.8;
        herd.put('cat_curl', c.x, c.y, c.z, c.yaw + see * 0.2, { step: look, tail: reduced ? 0 : Math.sin(t * 1.6) * 0.25 + catFlick(cat.age) }, 0.75);
      }
      settled(t, reduced);
      herd.end();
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
    crumb(at) {
      crumbAt = at ? { ...at } : null;
    },
    pigeonNear(p, r) {
      let best: { x: number; z: number } | null = null;
      let bd = r;
      for (const g of pigeons) {
        const d = Math.hypot(g.at.x - p.x, g.at.z - p.z);
        if (g.fly >= 1 && d < bd) {
          bd = d;
          best = { ...g.at };
        }
      }
      return best;
    },
    dispose() {
      group.removeFromParent();
      donkey?.dispose();
      hound?.dispose();
      herd.dispose();
      geo.dispose();
      mat.dispose();
      mesh.dispose();
    },
  };
}
