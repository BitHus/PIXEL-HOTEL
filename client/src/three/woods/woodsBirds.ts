// R22-LOOK THE WOODLAND'S BIRDS: a few round little birds that hop and peck on the open ground and flutter off to another clearing when you
// come close. Two instanced meshes (bodies, wings). Looks only: plain sums on time, nothing to catch, count or miss.
import * as THREE from 'three';
import { BUILD_CELL, WOODS, WOODS_NODES, woodsBlocked, woodsCell } from '@pixel-hotel/shared';
import { triGeometry, woodHash } from '../outdoors/woodlandKit.ts';
import { emptyTri, mixCol, pushGeo } from './woodsModels.ts';

export const BIRDS = 9;
/** A bird goes when you come this close (cells). */
export const BIRD_SCARE = 2.3;
const FLY_S = 1.7;

/** Places a bird may sit: open ground, one free cell all round, never on a thing you use. */
export function birdSpots(): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let r = 2; r < WOODS.h - 2; r++) for (let c = 2; c < WOODS.w - 2; c++) {
    if (woodHash(c, r, 91) > 0.3) continue;
    let free = true;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) free &&= woodsCell(c + i, r + j) === 'open' && !woodsBlocked(c + i, r + j);
    const [x, z] = [c + 0.3 + 0.4 * woodHash(c, r, 92), r + 0.3 + 0.4 * woodHash(c, r, 93)];
    if (free && WOODS_NODES.every((n) => Math.hypot(n.x / BUILD_CELL - x, n.y / BUILD_CELL - z) > 1.1)) out.push({ x, z });
  }
  return out;
}

function bodyGeometry(): THREE.BufferGeometry {
  const t = emptyTri();
  const ball = new THREE.IcosahedronGeometry(1, 1);
  const cone = new THREE.ConeGeometry(1, 1, 5).rotateX(Math.PI / 2);
  const back = mixCol('oak', 'steel', 0.35);
  const breast = mixCol('orange', 'red', 0.35);
  const belly = mixCol('cream', 'white', 0.4);
  const ink = mixCol('ink', 'night', 0.3);
  const M = (x: number, y: number, z: number, sx: number, sy: number, sz: number, tilt = 0): THREE.Matrix4 =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0)), new THREE.Vector3(sx, sy, sz));
  pushGeo(t, ball, M(0, 0.15, 0, 0.115, 0.11, 0.15), (m, n) => (n.y > 0.3 || m.z < -0.06 ? back : m.z > 0.02 && m.y > 0.1 ? breast : belly));
  pushGeo(t, ball, M(0, 0.27, 0.09, 0.09, 0.088, 0.088), (m) => (m.z > 0.115 && m.y < 0.3 ? breast : back));
  pushGeo(t, cone, M(0, 0.262, 0.195, 0.026, 0.026, 0.07), mixCol('gold', 'orange', 0.3));
  for (const s of [-1, 1]) {
    pushGeo(t, ball, M(s * 0.062, 0.29, 0.145, 0.018, 0.02, 0.018), ink);
    pushGeo(t, cone, M(s * 0.045, 0.03, 0.02, 0.014, 0.014, 0.09, Math.PI / 2), ink);
  }
  const tail = new THREE.BoxGeometry(0.075, 0.025, 0.16);
  pushGeo(t, tail, M(0, 0.19, -0.19, 1, 1, 1, 0.3), back.clone().multiplyScalar(0.75));
  for (const g of [ball, cone, tail]) g.dispose();
  return triGeometry(t);
}

interface Bird { at: THREE.Vector3; from: THREE.Vector3; to: THREE.Vector3; fly: number; yaw: number; spot: number; hopAt: number; hop: number; turn: number }

export interface WoodsBirds {
  readonly group: THREE.Group;
  /** `me` = the avatar's cells; `night` 0..1: they sleep out of sight. */
  update(t: number, dt: number, me: { x: number; z: number }, night: number, still: boolean): void;
  dispose(): void;
}

export function createWoodsBirds(): WoodsBirds {
  const spots = birdSpots();
  const group = new THREE.Group();
  group.name = 'woods-birds';
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const wingT = emptyTri();
  const wingGeo = new THREE.SphereGeometry(1, 7, 5).scale(0.1, 0.022, 0.075).translate(0.09, 0, 0);
  pushGeo(wingT, wingGeo, new THREE.Matrix4(), mixCol('walnut', 'steel', 0.35));
  wingGeo.dispose();
  const bodies = new THREE.InstancedMesh(bodyGeometry(), mat, BIRDS);
  const wings = new THREE.InstancedMesh(triGeometry(wingT), mat, BIRDS * 2);
  bodies.name = 'woods-bird-bodies';
  wings.name = 'woods-bird-wings';
  bodies.castShadow = true;
  bodies.frustumCulled = wings.frustumCulled = false;
  group.add(bodies, wings);
  // Spread over the wood: each takes the spot farthest from the ones before it, the first ones near the arrival.
  const taken: number[] = [];
  const birds: Bird[] = Array.from({ length: BIRDS }, (_v, i) => {
    let best = 0;
    let score = -Infinity;
    spots.forEach((s, k) => {
      const near = Math.hypot(s.x - WOODS.arrival.x, s.z - WOODS.arrival.y);
      if (taken.includes(k) || near < BIRD_SCARE + 0.4) return;
      const apart = Math.min(9, ...taken.map((q) => Math.hypot(spots[q]!.x - s.x, spots[q]!.z - s.z)));
      const v = i < 3 ? -near + Math.min(1.5, apart) * 4 : apart + woodHash(k, i, 94) * 3;
      if (v > score) [score, best] = [v, k];
    });
    taken.push(best);
    const at = new THREE.Vector3(spots[best]!.x, 0, spots[best]!.z);
    return { at, from: at.clone(), to: at.clone(), fly: 1, yaw: woodHash(i, 1, 95) * 6.28, spot: best, hopAt: 1 + woodHash(i, 2, 95) * 4, hop: 1, turn: 0 };
  });
  const o = new THREE.Object3D();
  const wing = new THREE.Object3D();
  wing.rotation.order = 'YXZ';
  o.rotation.order = 'YXZ';

  const leave = (b: Bird, i: number, me: { x: number; z: number }, t: number): void => {
    let best = b.spot;
    let score = -Infinity;
    spots.forEach((s, k) => {
      const far = Math.hypot(s.x - me.x, s.z - me.z);
      if (far < 5 || far > 13 || birds.some((q) => q.spot === k)) return;
      const v = woodHash(k, i, Math.floor(t * 7)) + ((s.x - b.at.x) * (b.at.x - me.x) + (s.z - b.at.z) * (b.at.z - me.z) > 0 ? 1 : 0);
      if (v > score) [score, best] = [v, k];
    });
    if (best === b.spot) return;
    b.spot = best;
    b.from.copy(b.at);
    b.to.set(spots[best]!.x, 0, spots[best]!.z);
    b.yaw = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z);
    b.fly = 0;
  };

  return {
    group,
    update(t, dt, me, night, still) {
      const size = 1.25 * Math.max(0, Math.min(1, (0.7 - night) * 5));
      group.visible = size > 0.01;
      if (!group.visible) return;
      birds.forEach((b, i) => {
        let peck = 0;
        let flap = 0;
        if (b.fly < 1) {
          b.fly = Math.min(1, b.fly + dt / FLY_S);
          const k = b.fly * b.fly * (3 - 2 * b.fly);
          b.at.lerpVectors(b.from, b.to, k).setY(Math.sin(b.fly * Math.PI) ** 0.7 * 2.6);
          if (b.fly >= 1) b.at.copy(b.to);
          flap = Math.sin(t * 34 + i) * 0.9;
        } else if (Math.hypot(b.at.x - me.x, b.at.z - me.z) < BIRD_SCARE) {
          if (!still) leave(b, i, me, t);
        } else if (!still) {
          b.hopAt -= dt;
          if (b.hopAt < 0) {
            // A short hop round its own spot, or just a turn of the head.
            const a = woodHash(i, Math.floor(t * 3), 96) * 6.28;
            b.hopAt = 1.2 + woodHash(i, Math.floor(t * 3), 97) * 3.2;
            b.from.copy(b.at);
            b.to.set(spots[b.spot]!.x + Math.cos(a) * 0.32, 0, spots[b.spot]!.z + Math.sin(a) * 0.32);
            b.hop = 0;
            b.yaw = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z);
          }
          if (b.hop < 1) {
            b.hop = Math.min(1, b.hop + dt / 0.28);
            b.at.lerpVectors(b.from, b.to, b.hop).setY(Math.sin(b.hop * Math.PI) * 0.13);
          } else peck = Math.max(0, Math.sin(t * 5 + i * 2.1)) ** 5 * (Math.sin(t * 0.8 + i) > 0 ? 1 : 0);
        }
        o.position.copy(b.at);
        o.rotation.set(peck * 0.75, b.yaw, 0);
        o.scale.setScalar(Math.max(0.0001, size));
        o.updateMatrix();
        bodies.setMatrixAt(i, o.matrix);
        for (const s of [0, 1]) {
          // Folded along the body, or beating out to the sides.
          wing.position.set((s ? -1 : 1) * (b.fly < 1 ? 0.07 : 0.1), 0.19, -0.01);
          if (b.fly < 1) wing.rotation.set(0, s ? Math.PI : 0, flap);
          else wing.rotation.set(0, s ? Math.PI - 1.35 : 1.35, 0);
          wing.scale.setScalar(b.fly < 1 ? 1.5 : 1);
          wing.updateMatrix();
          wings.setMatrixAt(i * 2 + s, wing.matrix.premultiply(o.matrix));
        }
      });
      bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const m of [bodies, wings]) {
        m.geometry.dispose();
        m.dispose();
      }
      mat.dispose();
    },
  };
}
