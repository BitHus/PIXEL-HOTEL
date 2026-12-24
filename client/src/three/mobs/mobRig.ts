// The joints of the walking mobs (24 Dec): legs of two bones that reach for a place on the floor, and a step that really stands. A foot that
// carries moves back exactly as fast as the body goes forward, so nothing slides. Pure maths on joints; no rules.
import * as THREE from 'three';
import { DUNGEON_BLOCK, ENEMIES, type EnemyKind } from '@pixel-hotel/shared';
import { clamp01, ease, lerp, type MobKit } from './mobKit.ts';

/** Two bones and an end (hip, knee, foot; or shoulder, elbow, hand). Every one hangs down -y from the one above. */
export interface Limb {
  top: THREE.Group;
  mid: THREE.Group;
  end: THREE.Group;
  /** Length of the upper and the lower bone. */
  a: number;
  b: number;
  /** Where the middle joint points: 1 = forward (a knee), -1 = back (an elbow, the hock of an animal). */
  bend: 1 | -1;
}
export function limb(k: MobKit, parent: THREE.Group, name: string, at: readonly [number, number, number], a: number, b: number, bend: 1 | -1 = 1): Limb {
  const top = k.joint(parent, name, ...at);
  const mid = k.joint(top, `${name}-mid`, 0, -a, 0);
  const end = k.joint(mid, `${name}-end`, 0, -b, 0);
  return { top, mid, end, a, b, bend };
}

/** Turns the limb so its end comes to (y, z) of the parent's space (as far as it reaches); the end itself is tipped by `pitch`. */
export function reach(l: Limb, y: number, z: number, pitch = 0): void {
  const dy = y - l.top.position.y;
  const dz = z - l.top.position.z;
  const d = Math.min((l.a + l.b) * 0.9995, Math.max(Math.abs(l.a - l.b) + 0.01, Math.hypot(dy, dz)));
  const at = Math.acos(clamp01((l.a * l.a + d * d - l.b * l.b) / (2 * l.a * d)));
  const inner = Math.acos(Math.max(-1, Math.min(1, (l.a * l.a + l.b * l.b - d * d) / (2 * l.a * l.b))));
  l.top.rotation.x = Math.atan2(-dz, -dy) - at * l.bend;
  l.mid.rotation.x = (Math.PI - inner) * l.bend;
  l.end.rotation.x = pitch - l.top.rotation.x - l.mid.rotation.x;
}

/** A leg of a crab or a beetle: it hangs in a frame that turns to where its claw stands, `x, y, z` in the space the frame hangs in. */
export function stride(l: Limb, x: number, y: number, z: number): void {
  const f = l.top.parent!;
  const [dx, dz] = [x - f.position.x, z - f.position.z];
  f.rotation.y = Math.atan2(dx, dz);
  reach(l, y - f.position.y, Math.hypot(dx, dz));
}

/** How far the limb reaches below its top joint, as it is turned now. */
export function lowest(l: Limb): number {
  const knee = l.a * Math.cos(l.top.rotation.x);
  return Math.max(0, knee, knee + l.b * Math.cos(l.top.rotation.x + l.mid.rotation.x));
}

const A = new THREE.Matrix4();
const B = new THREE.Matrix4();
const HX = new THREE.Vector3();
const T1 = new THREE.Vector3();
const E1 = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
/**
 * The hand goes to a point: `to` in the space the limb hangs in, `side` = the way its hinge points there (the elbow bends round it). For a hand on a
 * shield, a bow string, a staff. The end keeps the turn it has.
 */
export function grasp(l: Limb, to: THREE.Vector3, side: readonly [number, number, number]): void {
  T1.copy(to).sub(l.top.position);
  const d = Math.min((l.a + l.b) * 0.999, Math.max(Math.abs(l.a - l.b) + 0.01, T1.length()));
  const bent = (Math.PI - Math.acos(Math.max(-1, Math.min(1, (l.a * l.a + l.b * l.b - d * d) / (2 * l.a * l.b))))) * l.bend;
  l.mid.rotation.set(bent, 0, 0);
  // Where the hand would be with the top joint unturned, and where it has to be: turn the one frame onto the other.
  E1.set(0, -l.a - l.b * Math.cos(bent), -l.b * Math.sin(bent)).normalize();
  T1.normalize();
  HX.set(...side).addScaledVector(T1, -T1.dot(HX)).normalize();
  A.makeBasis(HX, T1, HX.clone().cross(T1));
  B.makeBasis(X, E1, X.clone().cross(E1)).transpose();
  l.top.quaternion.setFromRotationMatrix(A.multiply(B));
}
/** A point of `from`'s space in the space of `to`; both hang somewhere under `root`. */
export function across(v: THREE.Vector3, from: THREE.Object3D, to: THREE.Object3D, root: THREE.Object3D): THREE.Vector3 {
  for (let q: THREE.Object3D | null = from; q && q !== root; q = q.parent) {
    q.updateMatrix();
    v.applyMatrix4(q.matrix);
  }
  const way: THREE.Object3D[] = [];
  for (let q: THREE.Object3D | null = to; q && q !== root; q = q.parent) way.unshift(q);
  for (const q of way) {
    q.updateMatrix();
    v.applyMatrix4(A.copy(q.matrix).invert());
  }
  return v;
}

/** How fast it goes over the floor in its own units (cells per s): the rule's speed, taken back for the crypt's bigger drawing. */
export const CRYPT_SCALE = 1.15;
export const paceOf = (kind: EnemyKind): number => ENEMIES[kind].speed / DUNGEON_BLOCK / CRYPT_SCALE;

export interface Step {
  /** Forward of its resting place, and off the floor. */
  z: number;
  y: number;
  /** The foot's own tip: heel up when it leaves, toes up when it comes down. */
  pitch: number;
}
export interface Gait {
  /** Cells per s; steps per s follow from it and the length of a step. */
  speed: number;
  /** How far the body goes while one foot stands. */
  stride: number;
  /** The share of the time a foot stands (0.5 = one foot always; more = heavier). */
  duty: number;
  /** How high it lifts. */
  lift: number;
}
/** How far through its step (0..1) the walk is at time t; two feet differ by a half. */
export const beat = (g: Gait, t: number): number => (t * g.speed * g.duty) / g.stride;

export function stepAt(g: Gait, phase: number, move: number): Step {
  const u = phase - Math.floor(phase);
  const s = g.stride * move;
  if (u < g.duty) return { z: s * (0.5 - u / g.duty), y: 0, pitch: 0 };
  const k = (u - g.duty) / (1 - g.duty);
  return { z: s * (ease(k) - 0.5), y: Math.sin(Math.PI * k ** 0.8) * g.lift * move, pitch: (k < 0.5 ? 0.55 : -0.3) * Math.sin(Math.PI * k * 2) * Math.sign(0.5 - k) * move };
}

/** Tips a joint to a pitch in the BODY's space, whatever the joints above it do: hand it their x turns. */
export function level(j: THREE.Object3D, pitch: number, ...above: readonly THREE.Object3D[]): void {
  j.rotation.x = pitch - above.reduce((sum, o) => sum + o.rotation.x, 0);
}

const M = new THREE.Matrix4();
const V = new THREE.Vector3();
/** Where a joint is, in the space of `root` above it, with the turns it has right now. */
export function placeIn(o: THREE.Object3D, root: THREE.Object3D): THREE.Vector3 {
  V.set(0, 0, 0);
  for (let q: THREE.Object3D | null = o; q && q !== root; q = q.parent) {
    q.updateMatrix();
    V.applyMatrix4(M.copy(q.matrix));
  }
  return V;
}
/** The pitch that lays a long thing held at height `hand` with its far end on the floor: `len` to that end, `half` its thickness there. */
export const toFloor = (hand: number, len: number, half: number): number => Math.asin(Math.max(-1, Math.min(1, (hand - half) / len)));

/** Moves a joint's turn towards (x, y, z) by share k: poses are mixed, never set, so they run into each other. */
export function turnTo(o: THREE.Object3D, k: number, x: number | null, y: number | null = null, z: number | null = null): void {
  if (k === 0) return;
  if (x !== null) o.rotation.x = lerp(o.rotation.x, x, k);
  if (y !== null) o.rotation.y = lerp(o.rotation.y, y, k);
  if (z !== null) o.rotation.z = lerp(o.rotation.z, z, k);
}
