// The bones of the crypt's upright dead (24 Dec: Rattlebones, the Bone King, the Lid Warden): chalk-white blocks with cut corners round a dark
// hollow, so the shape reads as a skeleton at phone size without a cage of thin ribs. Joints: pose > hips > chest > head / arms; the legs hang
// on pose and stand on the floor by themselves (mobRig.ts). Each of them builds its own clothes and weapon on top.
import type * as THREE from 'three';
import { clamp01, ease, fling, lerp, type MobKit, type PartOpts, type Tint } from './mobKit.ts';
import { limb, lowest, reach, type Limb } from './mobRig.ts';

/** Chalk, not tan: bone is a neutral pale grey-white with a cool shade. */
export const BONE: Tint = [['cream', 'silver', 0.42], 'steel', 0.22];
export const BONE_LIT: Tint = [['cream', 'silver', 0.35], 'white', 0.55];
export const BONE_DEEP: Tint = [['cream', 'silver', 0.5], 'slate', 0.55];
export const HOLLOW: Tint = ['ink', 'night', 0.35];
/** Old grey-brown wood: a warm brown turns orange in the crypt's light. */
export const SHAFT: Tint = ['walnut', 'slate', 0.5];
export const SHAFT_LIT: Tint = ['oak', 'steel', 0.5];
export const IRON: Tint = ['slate', 'dusk', 0.45];
export const IRON_LIT: Tint = ['steel', 'slate', 0.25];
/** No elite outline unless a part asks for it: the big shapes carry it, the small ones only cost. */
export const bone: PartOpts = { mat: 'wax', to: BONE_LIT, outline: false };
export const iron: PartOpts = { mat: 'iron', to: IRON_LIT, outline: false };

/** One bone hanging from its joint: a knob, a waist, a knob. 44 triangles. */
export function longBone(k: MobKit, j: THREE.Group, len: number, r: number, o: PartOpts = {}): void {
  k.loft(j, [[-len - r * 0.5, r * 2.5, r * 2.4], [-len * 0.7, r * 1.55, r * 1.55], [-len * 0.28, r * 1.6, r * 1.6], [r * 0.6, r * 2.6, r * 2.5]], BONE, { ...bone, sides: 6, ...o });
}

export interface SkullLook {
  /** Width of the brain case; everything follows. */
  s: number;
  eye: Tint;
  /** How far the brows fall inwards. */
  angry?: number;
}
/** The skull is the star: a broad brow over two deep slanted sockets, a small hard light in each, a nose notch and big square teeth. Origin = the neck. */
export function skull(k: MobKit, parent: THREE.Group, at: readonly [number, number, number], look: SkullLook): { head: THREE.Group; jaw: THREE.Group } {
  const { s, eye, angry = 0.34 } = look;
  const head = k.joint(parent, 'head', ...at);
  k.loft(head, [[0.14 * s, 0.66 * s, 0.62 * s, 0, -0.02 * s], [0.3 * s, 0.96 * s, 0.86 * s], [0.62 * s, 1.04 * s, 0.96 * s], [0.84 * s, 0.84 * s, 0.76 * s, 0, -0.02 * s], [0.92 * s, 0.5 * s, 0.44 * s, 0, -0.03 * s]], BONE, { ...bone, cut: 0.3, outline: true });
  // The face: cheeks and upper jaw stand forward of the brain case.
  k.loft(head, [[0.02 * s, 0.56 * s, 0.42 * s, 0, 0.26 * s], [0.2 * s, 0.7 * s, 0.44 * s, 0, 0.25 * s], [0.3 * s, 0.5 * s, 0.3 * s, 0, 0.26 * s]], BONE, { ...bone, cut: 0.2 });
  for (const t of [-1, 1]) {
    k.loft(head, [[-0.14 * s, 0.2 * s, 0.12 * s], [0.02 * s, 0.33 * s, 0.14 * s], [0.13 * s, 0.25 * s, 0.12 * s]], HOLLOW, { sides: 6, at: [t * 0.25 * s, 0.42 * s, 0.445 * s], rot: [0, 0, t * 0.2] });
    k.box(head, 0.13 * s, 0.13 * s, 0.05 * s, eye, t * 0.225 * s, 0.4 * s, 0.505 * s, { layer: 'glow', r: 0, rot: [0, 0, t * 0.5], lid: 0.4 * s });
    k.loft(head, [[0, 0.42 * s, 0.15 * s], [0.12 * s, 0.4 * s, 0.2 * s, 0, -0.02 * s]], BONE_LIT, { ...bone, sides: 4, at: [t * 0.245 * s, 0.53 * s, 0.45 * s], rot: [0, 0, t * angry] });
  }
  k.spike(head, 0.075 * s, 0.14 * s, HOLLOW, 0, 0.19 * s, 0.478 * s, { sides: 3 });
  for (const x of [-0.195, -0.065, 0.065, 0.195]) k.box(head, 0.1 * s, 0.13 * s, 0.07 * s, 'white', x * s, -0.015 * s, 0.455 * s, { r: 0 });
  const jaw = k.joint(head, 'jaw', 0, 0.1 * s, -0.04 * s);
  k.loft(jaw, [[-0.3 * s, 0.4 * s, 0.24 * s, 0, 0.34 * s], [-0.2 * s, 0.58 * s, 0.4 * s, 0, 0.28 * s], [-0.12 * s, 0.54 * s, 0.38 * s, 0, 0.27 * s]], BONE_DEEP, { ...bone, to: BONE, cut: 0.2 });
  k.box(jaw, 0.36 * s, 0.08 * s, 0.06 * s, 'white', 0, -0.1 * s, 0.44 * s, { r: 0 });
  return { head, jaw };
}

/** A fist: one cut block. */
export function fist(k: MobKit, j: THREE.Group, r: number): void {
  k.loft(j, [[-r * 1.5, r * 1.5, r * 1.6, 0, r * 0.1], [-r * 0.7, r * 2.1, r * 2.1], [r * 0.4, r * 1.5, r * 1.5]], BONE, { ...bone, cut: 0.24 });
}

export interface Dead {
  toe: number;
  legs: Limb[];
  /** Resting place of each foot (its ankle): x, y, z. */
  feet: readonly (readonly [number, number, number])[];
  hips: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  /** [left (-x), right (+x)] */
  arms: Limb[];
}

export interface DeadSize {
  /** Hip height and half the width between the legs. */
  hip: number;
  wide: number;
  thigh: number;
  shin: number;
  /** Half the thickness of the leg bones. */
  leg: number;
  ankle: number;
  /** How far the toe sticks out in front of the ankle. */
  toe: number;
  /** Where the chest starts above the hips, and the shoulders in the chest's space. */
  waist: number;
  shoulder: readonly [number, number, number];
  upper: number;
  fore: number;
}
/** The joints and the plain legs; the body, arms and skull are the mob's own. */
export function deadJoints(k: MobKit, d: DeadSize): Omit<Dead, 'head' | 'jaw'> {
  const feet = [-1, 1].map((t) => [t * d.wide, d.ankle, 0] as const);
  const legs = [-1, 1].map((t) => limb(k, k.pose, `leg${t}`, [t * d.wide, d.hip, 0], d.thigh, d.shin));
  const hips = k.joint(k.pose, 'hips', 0, d.hip, 0);
  const chest = k.joint(hips, 'chest', 0, d.waist, 0);
  const arms = [-1, 1].map((t) => limb(k, chest, `arm${t}`, [t * d.shoulder[0], d.shoulder[1], d.shoulder[2]], d.upper, d.fore, -1));
  return { toe: d.toe, legs, feet, hips, chest, arms };
}

/** Puts both feet on the floor, `at` = how far each stands from its resting place; the hips may have moved, the legs follow. */
export function stand(f: Pick<Dead, 'toe' | 'legs' | 'feet' | 'hips'>, rest: number, at: readonly { x?: number; y?: number; z?: number; pitch?: number }[]): void {
  f.legs.forEach((l, i) => {
    const s = at[i]!;
    const [x, y, z] = f.feet[i]!;
    l.top.position.x += f.hips.position.x;
    l.top.position.y += f.hips.position.y - rest;
    l.top.position.z += f.hips.position.z;
    // Sideways: the whole leg leans from the hip to where the foot stands.
    const side = x + (s.x ?? 0) - l.top.position.x;
    l.top.rotation.z = Math.atan2(side, l.top.position.y - y);
    l.end.rotation.z = -l.top.rotation.z;
    // On tiptoe the ankle comes up, so the toe stays on the floor and never goes through it.
    const tip = s.pitch ?? 0;
    const up = f.toe * (tip > 0 ? Math.sin(tip) : -0.5 * Math.sin(tip)) - y * (1 - Math.cos(tip));
    reach(l, y + Math.max(s.y ?? 0, up), z + (s.z ?? 0), tip);
  });
}

/**
 * Everything lets go: a short hang (the hit still shows), then the bones drop where they are, the skull hops out in front, turns over once and stands on its
 * jaw. `d` 0..1 of the fall, `s` its length in seconds; `floor` = half the thickness of what lands.
 */
export function crumble(f: Dead, d: number, s: number, size: number): void {
  if (d <= 0) return;
  const spill = ease(clamp01(d / 0.35));
  const parts = (o: THREE.Object3D, v: Parameters<typeof fling>[3], floor: number, spin: Parameters<typeof fling>[5]): void => fling(o, d, s, v, floor, spin);
  const hip0 = f.hips.position.y;
  parts(f.hips, { z: -0.1 * size, y: 0.5 }, 0.1 * size, {});
  const down = f.hips.position.y - hip0;
  f.legs.forEach((l, i) => {
    parts(l.top, { x: (i ? 0.75 : -0.6) * size, z: (i ? 0.1 : 0.35) * size, y: 0.7 }, 0.08 * size, { y: i ? 1.5 : -2 });
    l.top.rotation.x = lerp(l.top.rotation.x, i ? -1.5 : 1.5, spill);
    l.top.rotation.z = lerp(l.top.rotation.z, 0, spill);
    l.mid.rotation.x = lerp(l.mid.rotation.x, i ? 0.5 : -0.35, spill);
    l.end.rotation.x = lerp(l.end.rotation.x, i ? 0 : 1.2, spill); // the leg on its face lies with the foot stretched, not toes in the floor
    // Still turning over when it lands: it lies on its end, never in the floor.
    l.top.position.y = Math.max(l.top.position.y, lowest(l) + lerp(f.feet[i]![1], 0.07 * size, spill) + f.toe * 0.75 * Math.sin(Math.PI * spill));
  });
  f.chest.rotation.x = lerp(f.chest.rotation.x, -0.12, spill);
  f.chest.rotation.y = lerp(f.chest.rotation.y, 0.35, spill);
  f.chest.rotation.z = lerp(f.chest.rotation.z, 0.16, spill);
  f.chest.position.y -= 0.02 * size * spill;
  // The head and the arms leave the chest: their floor is measured from it.
  const base = f.hips.position.y + f.chest.position.y;
  f.head.position.y -= down * 0.9;
  // One somersault, and it comes to rest upright on its jaw, looking at whoever did this.
  const turned = 1 - (1 - clamp01(d / 0.55)) ** 1.6;
  parts(f.head, { x: 0.22 * size, z: 1.05 * size, y: 2.5 }, 0.15 * size - base, {});
  f.head.rotation.x = lerp(f.head.rotation.x, Math.PI * 2 + 0.12, turned);
  f.head.rotation.y = lerp(f.head.rotation.y, 0.1, turned);
  f.head.rotation.z = lerp(f.head.rotation.z, -0.3, turned);
  f.jaw.rotation.x = lerp(f.jaw.rotation.x, 0.12, spill);
  f.arms.forEach((a, i) => {
    a.top.position.y -= down * 0.9;
    parts(a.top, { x: (i ? 1.0 : -1.1) * size, z: (i ? 0.5 : 0.2) * size, y: 1.3 }, 0.13 * size - base, {});
    // They lie on the floor, not on the slope of the tilted chest.
    const tilt = f.chest.rotation.z * spill;
    a.top.position.y -= a.top.position.x * Math.sin(tilt);
    a.top.rotation.z = lerp(a.top.rotation.z, (i ? 1.65 : -1.65) - tilt, spill);
    a.top.rotation.x = lerp(a.top.rotation.x, 0, spill);
    a.top.rotation.y = lerp(a.top.rotation.y, i ? -0.5 : 0.4, spill);
    a.mid.rotation.x = lerp(a.mid.rotation.x, -0.5, spill);
  });
}
