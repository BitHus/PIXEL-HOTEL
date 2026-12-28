// THE BALL on the park's lawn: walk against it and it rolls off, bounces from trees, hedges and water and comes to rest. A toy: nothing counts,
// nothing is saved, only you see it move. `step` is plain sums (tested); the mesh follows it.
import * as THREE from 'three';
import { WOODS, woodsBlocked } from '@pixel-hotel/shared';
import { triGeometry } from '../outdoors/woodlandKit.ts';
import { emptyTri, mixCol, pushGeo } from './woodsModels.ts';

export const BALL_R = 0.24;
/** You touch it from this far (cells, middle to middle). */
const TOUCH = 0.52;
const KICK = 1.35;
const DRAG = 1.1;
const BOUNCE = 0.62;

export interface BallState { x: number; z: number; vx: number; vz: number }
export const ballStart = (): BallState => ({ x: WOODS.ball.x, z: WOODS.ball.y, vx: 0, vz: 0 });

/** One step of `dt` seconds; `me` = the avatar's cells and speed (cells a second). True = it was kicked now. */
export function ballStep(b: BallState, me: { x: number; z: number; vx: number; vz: number }, dt: number, blocked: (c: number, r: number) => boolean = woodsBlocked): boolean {
  const d = Math.hypot(b.x - me.x, b.z - me.z);
  let kicked = false;
  if (d < TOUCH) {
    const [nx, nz] = d > 0.01 ? [(b.x - me.x) / d, (b.z - me.z) / d] : [1, 0];
    const push = me.vx * nx + me.vz * nz;
    const has = b.vx * nx + b.vz * nz;
    if (push > 0.4 && has < push) {
      b.vx += nx * (push * KICK - has);
      b.vz += nz * (push * KICK - has);
      kicked = true;
    }
  }
  const slow = Math.exp(-DRAG * dt);
  b.vx *= slow;
  b.vz *= slow;
  if (Math.hypot(b.vx, b.vz) < 0.06) b.vx = b.vz = 0;
  // Each way on its own, so it slides along a hedge instead of sticking to it.
  const free = (x: number, z: number): boolean => !blocked(Math.floor(x), Math.floor(z));
  const x = b.x + b.vx * dt;
  if (free(x + Math.sign(b.vx) * BALL_R, b.z)) b.x = x;
  else b.vx *= -BOUNCE;
  const z = b.z + b.vz * dt;
  if (free(b.x, z + Math.sign(b.vz) * BALL_R)) b.z = z;
  else b.vz *= -BOUNCE;
  return kicked;
}

export interface ParkBall { update(dt: number, me: { x: number; z: number }): boolean; dispose(): void }
export function createParkBall(parent: THREE.Object3D): ParkBall {
  const t = emptyTri();
  // An old leather ball (29 Dec): eight panels dyed deep red and blue by turns, some scuffed paler, a plain leather patch at both ends, raised seams.
  const geo = new THREE.SphereGeometry(BALL_R, 16, 10);
  const dyed = [mixCol('crimson', 'red', 0.25), mixCol('navy', 'blue', 0.5)] as const;
  const worn = dyed.map((c) => c.clone().lerp(mixCol('oak', 'tan', 0.5), 0.28));
  const plain = mixCol('oak', 'tan', 0.35);
  pushGeo(t, geo, new THREE.Matrix4(), (m, _n, i) => (Math.abs(m.y) > BALL_R * 0.9 ? plain : (i % 17 === 5 ? worn : dyed)[m.x * m.y * m.z > 0 ? 0 : 1]!));
  geo.dispose();
  const seam = new THREE.TorusGeometry(BALL_R * 0.995, 0.011, 4, 20);
  for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) pushGeo(t, seam, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, 0)), mixCol('sand', 'oak', 0.4));
  seam.dispose();
  const mesh = new THREE.Mesh(triGeometry(t), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  mesh.castShadow = true;
  mesh.name = 'park-ball';
  parent.add(mesh);
  const b = ballStart();
  let was: { x: number; z: number } | null = null;
  const axis = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  mesh.position.set(b.x, BALL_R, b.z);
  return {
    update(dt, me) {
      const d = Math.min(0.05, dt);
      if (d <= 0) return false;
      const v = was ? { vx: (me.x - was.x) / dt, vz: (me.z - was.z) / dt } : { vx: 0, vz: 0 };
      was = { x: me.x, z: me.z };
      // A jump (an arrival) is no kick.
      const kicked = ballStep(b, { ...me, ...(Math.hypot(v.vx, v.vz) > 12 ? { vx: 0, vz: 0 } : v) }, d);
      const speed = Math.hypot(b.vx, b.vz);
      if (speed > 0) {
        mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.set(b.vz / speed, 0, -b.vx / speed), (speed * d) / BALL_R));
        mesh.position.set(b.x, BALL_R, b.z);
      }
      return kicked;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    },
  };
}
