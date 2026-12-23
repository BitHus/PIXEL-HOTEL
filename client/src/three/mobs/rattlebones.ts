// MOBS 22 DEC, RATTLEBONES (original): the crypt's old doorman. A skull too big for its bones under a dented pot helm with one bent horn,
// a torn red scarf that trails behind, and a cleaver as long as its leg that it drags along the floor. The upright frame here is shared
// with the Bone King (boneKing.ts). Walk = a limp with the blade scraping; wind-up = it heaves the blade out to its side; blow = a wide
// sweep; a hit spins the skull right round; death = the bones fly apart.
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { anticipate, ease, fling, lash, lerp, tremble, type MobBuilder, type MobKit } from './mobKit.ts';
import type { MobPose } from './mobTypes.ts';

export interface Bones {
  legs: THREE.Group[];
  hips: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  /** [left (-x), right (+x)] shoulders; the elbow hangs under it, the hand under the elbow. */
  arms: THREE.Group[];
  elbows: THREE.Group[];
  hands: THREE.Group[];
}

/** A big soft skull with deep sockets, a nose notch, cheek bones, teeth and a loose jaw; origin = the neck. */
export function skullOn(k: MobKit, parent: THREE.Group, y: number, z: number, s: number, eye: PaletteName): { head: THREE.Group; jaw: THREE.Group } {
  const head = k.joint(parent, 'head', 0, y, z);
  k.lump(head, 0.58 * s, 0.48 * s, 0.54 * s, 'sand', 0, 0.3 * s, 0, { n: 2.9, seg: [10, 6], to: 'cream' });
  k.box(head, 0.4 * s, 0.13 * s, 0.2 * s, 'sand', 0, 0.12 * s, 0.17 * s, { r: 0.05 * s, outline: false, to: 'cream' });
  for (const t of [-1, 1]) {
    k.lump(head, 0.2 * s, 0.2 * s, 0.1 * s, 'outline', t * 0.135 * s, 0.27 * s, 0.245 * s, { seg: [6, 3], outline: false });
    k.lump(head, 0.095 * s, 0.1 * s, 0.05 * s, eye, t * 0.125 * s, 0.265 * s, 0.285 * s, { layer: 'glow', seg: [6, 3], outline: false, lid: 0.265 * s });
    k.box(head, 0.2 * s, 0.055 * s, 0.09 * s, 'cream', t * 0.13 * s, 0.375 * s, 0.26 * s, { rot: [0, 0, t * 0.28], r: 0, outline: false });
  }
  k.spike(head, 0.045 * s, 0.08 * s, 'outline', 0, 0.135 * s, 0.262 * s, { sides: 3, outline: false });
  for (const x of [-0.12, -0.04, 0.04, 0.12]) k.box(head, 0.06 * s, 0.07 * s, 0.04 * s, 'white', x * s, 0.045 * s, 0.24 * s, { r: 0, outline: false });
  const jaw = k.joint(head, 'jaw', 0, 0.09 * s, 0);
  k.box(jaw, 0.36 * s, 0.09 * s, 0.3 * s, 'tan', 0, -0.09 * s, 0.1 * s, { r: 0.04 * s, outline: false, to: 'sand' });
  for (const x of [-0.09, 0, 0.09]) k.box(jaw, 0.055 * s, 0.05 * s, 0.035 * s, 'white', x * s, -0.03 * s, 0.225 * s, { r: 0, outline: false });
  return { head, jaw };
}

/** A bone from a to b: a shaft with a knob on both ends. */
function bone(k: MobKit, j: THREE.Group, a: readonly [number, number, number], b: readonly [number, number, number], r: number): void {
  k.tube(j, [a, [lerp(a[0], b[0], 0.22), lerp(a[1], b[1], 0.22), lerp(a[2], b[2], 0.22)], [lerp(a[0], b[0], 0.78), lerp(a[1], b[1], 0.78), lerp(a[2], b[2], 0.78)], b], [r * 1.5, r * 0.9, r * 0.9, r * 1.45], 'cream', { sides: 5 });
}

export function buildBones(k: MobKit, eye: PaletteName, headS = 1): Bones {
  const legs = [-1, 1].map((s) => {
    const leg = k.joint(k.pose, `leg${s}`, s * 0.13, 0.4, 0);
    bone(k, leg, [0, 0, 0], [s * 0.01, -0.31, 0], 0.05);
    k.lump(leg, 0.17, 0.12, 0.28, 'sand', s * 0.01, -0.345, 0.06, { n: 3, seg: [7, 4], outline: false, to: 'cream' });
    return leg;
  });
  const hips = k.joint(k.pose, 'hips', 0, 0.44, 0);
  k.lump(hips, 0.36, 0.17, 0.24, 'tan', 0, 0, 0, { n: 3, seg: [8, 4], outline: false, to: 'sand' });
  const chest = k.joint(k.pose, 'chest', 0, 0.5, 0);
  k.tube(chest, [[0, -0.02, -0.03], [0, 0.16, -0.05]], [0.05, 0.05], 'sand', { outline: false });
  // The rib cage: one round basket with dark gaps (reads as ribs at any size, a quarter of the triangles of loose ribs).
  k.lump(chest, 0.46, 0.37, 0.34, 'sand', 0, 0.28, 0, { n: 2.6, seg: [9, 6], to: 'cream' });
  for (const y of [0.21, 0.32]) k.lump(chest, 0.475 - Math.abs(y - 0.28) * 0.7, 0.036, 0.36 - Math.abs(y - 0.28) * 0.6, 'outline', 0, y, 0.004, { n: 2.6, seg: [8, 2], outline: false });
  k.box(chest, 0.075, 0.27, 0.05, 'cream', 0, 0.28, 0.17, { r: 0.02, outline: false });
  const { head, jaw } = skullOn(k, chest, 0.42, 0.05, headS, eye);
  const arms: THREE.Group[] = [];
  const elbows: THREE.Group[] = [];
  const hands: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const arm = k.joint(chest, `arm${s}`, s * 0.27, 0.38, 0);
    bone(k, arm, [0, 0, 0], [s * 0.03, -0.2, 0], 0.042);
    const elbow = k.joint(arm, `elbow${s}`, s * 0.03, -0.21, 0);
    bone(k, elbow, [0, 0, 0], [0, -0.18, 0.02], 0.04);
    const hand = k.joint(elbow, `hand${s}`, 0, -0.22, 0.02);
    k.lump(hand, 0.15, 0.14, 0.15, 'sand', 0, 0, 0, { n: 2.8, seg: [6, 4], outline: false, to: 'cream' });
    arms.push(arm);
    elbows.push(elbow);
    hands.push(hand);
  }
  return { legs, hips, chest, head, jaw, arms, elbows, hands };
}

/** Breath, a limping step (`pace` rad/s) and loose arms. Returns the step (-1..1). */
export function bonesWalk(f: Bones, p: Required<MobPose>, pace: number, limp: number): number {
  const a = p.t * pace;
  const step = Math.sin(a) * p.move;
  f.legs.forEach((leg, i) => {
    const s = i ? -1 : 1;
    leg.rotation.x = step * s * (i ? 0.75 : 0.5);
    leg.position.y += Math.max(0, Math.cos(a) * -s) * (i ? 0.1 : 0.03) * p.move;
  });
  // It drops onto the short leg and heaves itself over the long one.
  const heave = Math.sin(a * 2 + 0.7) * 0.03 * p.move;
  f.chest.position.y += heave + Math.sin(p.t * 2.1) * 0.012;
  f.hips.position.y += heave * 0.7;
  f.chest.rotation.z = Math.sin(a + 0.5) * limp * p.move;
  f.hips.rotation.z = -Math.sin(a + 0.5) * limp * 0.8 * p.move;
  f.chest.rotation.x = 0.16 * p.move;
  f.chest.rotation.y = step * 0.16;
  f.head.rotation.z = -f.chest.rotation.z * 0.8 + Math.sin(p.t * 1.1) * 0.09;
  f.head.rotation.y = Math.sin(p.t * 0.7) * 0.2 * (1 - p.move) * (1 - p.windup);
  f.jaw.rotation.x = Math.max(0, Math.sin(p.t * 19)) * (Math.sin(p.t * 1.3) > 0.75 ? 0.25 : 0.04);
  f.arms.forEach((arm, i) => {
    const s = i ? 1 : -1;
    arm.rotation.set(-step * s * -0.5, 0, s * 0.2);
    f.elbows[i]!.rotation.x = -0.35 - 0.15 * Math.abs(step);
  });
  return step;
}

/** The bones fly apart; the skull goes farthest and rolls. `s` = the death's length in seconds. */
export function bonesFall(f: Bones, d: number, s: number): void {
  if (d <= 0) return;
  fling(f.hips, d, s, { z: -0.15, y: 0.4 }, 0.08, { x: 1.5 });
  f.legs.forEach((leg, i) => fling(leg, d, s, { x: i ? 0.8 : -0.7, z: i ? -0.2 : 0.25, y: 0.9 }, 0.07, { x: i ? 5 : -5, y: 2 }));
  const y0 = f.chest.position.y;
  fling(f.chest, d, s, { z: -0.25, y: 0.5 }, 0.02, {});
  f.chest.rotation.x = lerp(f.chest.rotation.x, 0, ease(d / 0.3));
  f.chest.rotation.z = lerp(f.chest.rotation.z, 0.12, ease(d / 0.3));
  const down = f.chest.position.y;
  // The skull and the arms leave the chest: their floor is measured from it.
  f.head.position.y += y0 - down;
  fling(f.head, d, s, { x: 0.25, z: 0.95, y: 2.4 }, 0.02 - down, { x: 6 });
  f.arms.forEach((arm, i) => {
    arm.position.y += y0 - down;
    fling(arm, d, s, { x: i ? 1.3 : -1.3, z: i ? 0.35 : -0.1, y: 1.5 }, 0.08 - down, { z: i ? 5 : -5, x: 1.5 });
  });
}

export const rattlebones: MobBuilder = (k) => {
  k.grade = true;
  const f = buildBones(k, 'red');
  // The pot helm: a brim, a dome, a dent of rust and one horn.
  k.lump(f.head, 0.64, 0.42, 0.6, 'slate', 0, 0.41, -0.05, { n: 2.6, seg: [9, 4], cut: 0.52, rot: [-0.2, 0, 0], to: 'silver' });
  k.turn(f.head, [[0.29, 0], [0.365, 0.01], [0.355, 0.05], [0.3, 0.06]], 'dusk', 0, 0.39, -0.04, { sides: 9, outline: false, to: 'slate', rot: [-0.2, 0, 0] });
  k.lump(f.head, 0.17, 0.13, 0.08, 'rust', 0.13, 0.53, 0.18, { seg: [7, 4], rot: [-0.6, 0.4, 0], outline: false });
  k.tube(f.head, [[-0.26, 0.42, 0], [-0.44, 0.48, 0], [-0.52, 0.64, 0.02], [-0.45, 0.77, 0.04]], [0.09, 0.075, 0.05, 0.012], 'tan', { sides: 5, to: 'cream' });
  k.lump(f.head, 0.13, 0.13, 0.13, 'dusk', 0.29, 0.42, 0, { seg: [5, 3], outline: false, to: 'slate' });
  // The scarf: a fat roll at the neck, two torn tails on their own joints.
  k.turn(f.chest, [[0.15, 0], [0.25, 0.03], [0.25, 0.1], [0.14, 0.14]], 'crimson', 0, 0.38, 0.01, { sides: 9, outline: false, to: 'red' });
  const tails = [-1, 1].map((s) => {
    const t = k.joint(f.chest, `tail${s}`, s * 0.08, 0.44, -0.2);
    k.sheet(t, [[-0.09, 0], [0.09, 0], [0.12, -0.3], [0.07, -0.42], [0.03, -0.34], [-0.03, -0.5], [-0.07, -0.36], [-0.12, -0.42]], 'crimson', 0, 0, 0, { to: 'red' });
    return t;
  });
  // One iron shoulder and the cleaver.
  k.lump(f.arms[1]!, 0.26, 0.2, 0.26, 'dusk', 0.03, 0.03, 0, { n: 2.6, seg: [7, 4], outline: false, to: 'steel' });
  const blade = k.joint(f.hands[1]!, 'blade', 0, 0, 0.01);
  k.tube(blade, [[0, 0, -0.14], [0, 0, 0.18]], [0.042, 0.036], 'walnut', { sides: 4, outline: false });
  k.lump(blade, 0.1, 0.1, 0.08, 'gold', 0, 0, -0.17, { seg: [5, 3], outline: false });
  k.box(blade, 0.18, 0.08, 0.06, 'dusk', 0, 0, 0.18, { r: 0, outline: false, to: 'slate' });
  k.box(blade, 0.07, 0.3, 0.62, 'steel', 0, 0.07, 0.5, { r: 0.025, to: 'silver' });
  k.box(blade, 0.075, 0.075, 0.6, 'white', 0, -0.085, 0.5, { r: 0, outline: false });
  k.box(blade, 0.085, 0.1, 0.11, 'rust', 0, 0.2, 0.62, { r: 0, outline: false });
  const DEATH = 0.95;
  return {
    height: 1.55, radius: 0.36, tell: 'red', nap: 0.62, deathS: DEATH, flinch: true,
    animate(p) {
      const step = bonesWalk(f, p, 7.5, 0.13);
      const w = anticipate(p.windup) * (1 - lash(p.strike));
      const hit = lash(p.strike);
      const arm = f.arms[1]!;
      const elbow = f.elbows[1]!;
      // At rest the blade hangs back and scrapes the floor behind the short leg.
      // C6 (23 Dec): the rule's blow is a wide SWEEP, so it heaves the blade out to its side at shoulder height and turns away from you.
      arm.rotation.set(lerp(0.35 + step * 0.08, -0.35, w), 0, lerp(0.25, 1.5, w));
      elbow.rotation.x = lerp(-0.15, -0.25, w);
      blade.rotation.x = lerp(0.38 - 0.18 * p.move + Math.sin(p.t * 7.5) * 0.05 * p.move, 1.35, w);
      f.arms[0]!.rotation.x = lerp(f.arms[0]!.rotation.x, -1.25, w);
      f.chest.rotation.x += -0.1 * w + tremble(p.windup, p.t);
      f.chest.rotation.y += -0.95 * w;
      f.head.rotation.x = 0.24 * w;
      f.head.rotation.y *= 1 - w;
      f.jaw.rotation.x += 0.55 * w;
      if (hit > 0) {
        // Through the front and out the other side, the whole trunk behind it.
        arm.rotation.x = lerp(arm.rotation.x, -1.35, hit);
        arm.rotation.z = lerp(arm.rotation.z, 0.1, hit);
        elbow.rotation.x = lerp(elbow.rotation.x, 0, hit);
        blade.rotation.x = lerp(blade.rotation.x, 1.35, hit);
        f.chest.rotation.x += 0.3 * hit;
        f.chest.rotation.y += 1.05 * hit;
        k.pose.position.z += 0.2 * hit;
        f.legs[0]!.rotation.x -= 0.6 * hit;
        f.legs[1]!.rotation.x += 0.4 * hit;
      }
      // Hit: the skull spins right round on its neck.
      const spin = 1 - p.hurt;
      if (p.hurt > 0) f.head.rotation.y += (1 - spin * spin) * -Math.PI * 2;
      tails.forEach((t, i) => (t.rotation.set(0.25 + 0.75 * p.move + Math.sin(p.t * 6 + i * 1.4) * 0.16 - 0.3 * w + 0.5 * hit, 0, (i ? 0.16 : -0.16) + Math.sin(p.t * 4 + i) * 0.08)));
      bonesFall(f, p.death, DEATH);
      if (p.death > 0) blade.rotation.x = lerp(blade.rotation.x, 1.57, ease(p.death / 0.5));
    },
  };
};
