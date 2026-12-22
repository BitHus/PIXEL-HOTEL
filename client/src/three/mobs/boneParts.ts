// The shared bone frame of the crypt's upright dead (Rattlebones, Ash Bowman, Lid Warden, Bone King): chunky feet and legs,
// a hip block, a chest, two jointed arms and a big rounded skull. Everything hangs from joints under `pose`, so a death can drop them.
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { ease, fall, type MobKit } from './mobKit.ts';
import type { MobPose } from './mobTypes.ts';

export interface BoneFrame {
  legs: THREE.Group[];
  hips: THREE.Group;
  /** The upper body: leans, breathes. Arms and head are its children. */
  chest: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  /** [left (-x), right (+x)]: shoulder joints, the arm hangs down -y. */
  arms: THREE.Group[];
  /** The hand point of each arm (weapons go here). */
  hands: THREE.Group[];
}

export interface BoneLook {
  bone: PaletteName;
  shade: PaletteName;
  eye: PaletteName;
  /** Ribs and spine show (off under robes and armour). */
  ribs: boolean;
}

export function boneFrame(k: MobKit, look: BoneLook): BoneFrame {
  const { bone, shade } = look;
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = k.joint(k.pose, `leg${s}`, s * 0.12, 0.44, 0);
    k.box(leg, 0.1, 0.36, 0.1, bone, 0, -0.18, 0);
    k.box(leg, 0.13, 0.08, 0.13, shade, 0, -0.2, 0.005);
    k.box(leg, 0.17, 0.11, 0.24, shade, 0, -0.385, 0.045, { r: 0.045 });
    legs.push(leg);
  }
  const hips = k.joint(k.pose, 'hips', 0, 0.48, 0);
  k.box(hips, 0.34, 0.12, 0.2, shade, 0, 0, 0, { r: 0.05 });
  const chest = k.joint(k.pose, 'chest', 0, 0.52, 0);
  k.box(chest, 0.09, 0.4, 0.09, shade, 0, 0.18, -0.03, { outline: false });
  if (look.ribs) {
    k.box(chest, 0.42, 0.09, 0.25, bone, 0, 0.34, 0, { r: 0.045, outline: false });
    k.box(chest, 0.36, 0.065, 0.23, bone, 0, 0.23, 0, { r: 0.03, outline: false });
    k.box(chest, 0.28, 0.065, 0.2, bone, 0, 0.13, 0, { r: 0.03, outline: false });
    k.box(chest, 0.07, 0.24, 0.04, bone, 0, 0.25, 0.125, { outline: false });
  }
  const head = k.joint(chest, 'head', 0, 0.43, 0.02);
  k.box(head, 0.48, 0.37, 0.4, bone, 0, 0.23, 0, { r: 0.14, soft: true });
  // Deep sockets with a small glowing eye in each.
  for (const s of [-1, 1]) {
    k.box(head, 0.14, 0.13, 0.04, 'outline', s * 0.11, 0.21, 0.198, { r: 0.045, outline: false });
    k.box(head, 0.065, 0.07, 0.025, look.eye, s * 0.1, 0.2, 0.222, { layer: 'glow', r: 0.02, lid: 0.2 });
  }
  k.gem(head, 0.035, 'outline', 0, 0.115, 0.205);
  const jaw = k.joint(head, 'jaw', 0, 0.06, 0.02);
  k.box(jaw, 0.3, 0.1, 0.28, shade, 0, -0.03, 0.04, { r: 0.045 });
  for (const x of [-0.08, 0, 0.08]) k.box(jaw, 0.05, 0.055, 0.03, bone, x, 0.03, 0.172, { r: 0.012, outline: false });
  const arms: THREE.Group[] = [];
  const hands: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const arm = k.joint(chest, `arm${s}`, s * 0.28, 0.34, 0);
    k.box(arm, 0.13, 0.12, 0.13, shade, 0, 0, 0, { r: 0.05 });
    k.box(arm, 0.08, 0.36, 0.08, bone, s * 0.015, -0.2, 0);
    const hand = k.joint(arm, `hand${s}`, s * 0.02, -0.42, 0.01);
    k.box(hand, 0.13, 0.12, 0.13, bone, 0, 0, 0, { r: 0.05 });
    arms.push(arm);
    hands.push(hand);
  }
  return { legs, hips, chest, head, jaw, arms, hands };
}

/** Idle breathing and a bony walk. */
export function boneIdle(f: BoneFrame, p: Required<MobPose>): void {
  const step = Math.sin(p.t * 8) * p.move;
  f.legs.forEach((leg, i) => {
    leg.rotation.x = step * (i ? -0.55 : 0.55);
  });
  const bob = Math.abs(Math.cos(p.t * 8)) * 0.035 * p.move;
  f.chest.position.y += bob + Math.sin(p.t * 2.2) * 0.012;
  f.hips.position.y += bob;
  f.chest.rotation.y = step * 0.12;
  f.head.rotation.z = Math.sin(p.t * 1.4) * 0.07;
  // The rattle: the jaw chatters now and then.
  f.jaw.rotation.x = Math.max(0, Math.sin(p.t * 17)) * (Math.sin(p.t * 1.3) > 0.8 ? 0.22 : 0);
  f.arms.forEach((arm, i) => {
    arm.rotation.x = -step * (i ? -0.45 : 0.45);
    arm.rotation.z = (i ? 1 : -1) * (0.1 + Math.sin(p.t * 2.2 + i) * 0.03);
  });
}

/** Death: the frame comes apart; the skull rolls forward and lands on its side in the pile. */
export function boneCollapse(f: BoneFrame, d: number): void {
  if (d <= 0) return;
  fall(f.chest, d, { x: -0.06, y: 0.08, z: -0.16, rx: -1.45, ry: 0.5 });
  fall(f.hips, d, { y: 0.07, rz: 0.4 });
  f.legs.forEach((leg, i) => fall(leg, d, { x: i ? 0.26 : -0.26, y: 0.07, z: i ? 0.06 : -0.04, rx: i ? 1.5 : -1.5, ry: i ? 0.7 : -0.9 }));
  // The head and the arms belong to the chest: they drop away from it.
  const loose = ease(d / 0.7);
  f.head.position.y += loose * 0.2;
  f.head.position.z += loose * 0.02;
  f.head.rotation.x += loose * 1.9;
  f.head.rotation.z += loose * 0.5;
  f.arms.forEach((arm, i) => {
    arm.position.x += (i ? 1 : -1) * loose * 0.14;
    arm.rotation.z += (i ? 1 : -1) * loose * 1.1;
    arm.rotation.x *= 1 - loose;
  });
}
