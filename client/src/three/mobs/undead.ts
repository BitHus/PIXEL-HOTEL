// The bones of the crypt's upright dead (24 Dec: Rattlebones, the Bone King, the Lid Warden): soft round chalk-white bones round a dark
// hollow, so the shape reads as a skeleton at phone size without a cage of thin ribs. Joints: pose > hips > chest > head / arms; the legs hang
// on pose and stand on the floor by themselves (mobRig.ts). Each of them builds its own clothes and weapon on top.
import * as THREE from 'three';
import { skullGeo, type SkullSize, type SkullTones } from '../models/skull.ts';
import { clamp01, ease, fling, lerp, tint, type MobKit, type PartOpts, type Tint } from './mobKit.ts';
import { limb, lowest, reach, type Limb } from './mobRig.ts';

/** Chalk, not tan: bone is a neutral pale grey-white with a cool shade. */
export const BONE: Tint = [['cream', 'silver', 0.18], 'tan', 0.06];
export const BONE_LIT: Tint = ['cream', 'white', 0.65];
export const BONE_DEEP: Tint = ['tan', 'slate', 0.3];
export const HOLLOW: Tint = ['ink', 'night', 0.35];
/** Old grey-brown wood: a warm brown turns orange in the crypt's light. */
export const SHAFT: Tint = ['walnut', 'oak', 0.35];
export const SHAFT_LIT: Tint = ['oak', 'tan', 0.4];
/** Cool grey iron, not blue. */
export const IRON: Tint = [['slate', 'dusk', 0.35], 'tan', 0.1];
export const IRON_LIT: Tint = ['steel', 'tan', 0.13];
/** No elite outline unless a part asks for it: the big shapes carry it, the small ones only cost. */
export const bone: PartOpts = { mat: 'wax', to: BONE_LIT, outline: false };
export const iron: PartOpts = { mat: 'iron', to: IRON_LIT, outline: false };

/** One bone hanging from its joint: thick ends, a waist. 30 triangles. */
export function longBone(k: MobKit, j: THREE.Group, len: number, r: number, o: PartOpts & { sides?: number } = {}): void {
  k.tube(j, [[0, r * 0.4, 0], [0, -len * 0.5, 0], [0, -len, 0]], [r * 1.25, r * 0.8, r * 1.2], BONE, { ...bone, sides: 5, ...o });
}

const css = (t: Tint): string => `#${tint(t).getHexString()}`;
export const skullTones = (): SkullTones => ({ bone: css([['cream', 'silver', 0.25], 'white', 0.18]), hollow: css(['ink', 'oak', 0.3]), tooth: css(BONE_LIT) });
/** Where the mouth opens: just under the teeth (at r = 1). */
const MOUTH = 0.215;

/** The part of a loose net above (`up`) or below the height y; the triangles on the line are cut, so both edges are straight. */
export function cutAt(geo: THREE.BufferGeometry, y: number, up: boolean): THREE.BufferGeometry {
  const names = ['position', 'normal', 'color'] as const;
  const src = names.map((n) => geo.attributes[n]!.array);
  const out: number[][] = [[], [], []];
  type P = readonly (readonly number[])[];
  const high = (p: P): number => (up ? 1 : -1) * (p[0]![1]! - y);
  for (let i = 0; i < src[0]!.length; i += 9) {
    const tri = [0, 3, 6].map((k): P => src.map((a) => [a[i + k]!, a[i + k + 1]!, a[i + k + 2]!]));
    const keep: P[] = [];
    tri.forEach((a, k) => {
      const b = tri[(k + 1) % 3]!;
      const [ha, hb] = [high(a), high(b)];
      if (ha >= 0) keep.push(a);
      if (ha * hb < 0) keep.push(a.map((v, n) => v.map((q, c) => lerp(q, b[n]![c]!, ha / (ha - hb)))));
    });
    for (let k = 1; k + 1 < keep.length; k++) for (const p of [keep[0]!, keep[k]!, keep[k + 1]!]) p.forEach((v, n) => out[n]!.push(...v));
  }
  const g = new THREE.BufferGeometry();
  names.forEach((n, i) => g.setAttribute(n, new THREE.Float32BufferAttribute(out[i]!, 3)));
  return g;
}

/** The skull is the star: the shared one (models/skull.ts, 27 Dec; the old one had flat black stickers for sockets). `s` = its width; everything
 * follows. Origin = the neck. The lower jaw is cut loose under the teeth and hangs on its own hinge, so it still rattles; the dark of the mouth lies behind. */
export function skull(k: MobKit, parent: THREE.Group, at: readonly [number, number, number], s: number, size: SkullSize = 'face'): { head: THREE.Group; jaw: THREE.Group } {
  const head = k.joint(parent, 'head', ...at);
  const r = 0.54 * s;
  const low = -0.1 * s;
  const net = skullGeo(size, r, skullTones());
  const cut = MOUTH * r;
  k.grown(head, cutAt(net, cut, true).translate(0, low, 0), { mat: 'plain' }, { balls: [[0, 0.54 * s, -0.01 * s, 0.52 * s, 0.45 * s, 0.49 * s], [0, 0.22 * s, 0.17 * s, 0.35 * s, 0.22 * s, 0.29 * s]], melt: 0.12 * s, from: [0, 0.42 * s, 0.03 * s] });
  // The hinge: at the back of the jaw, under the cheekbones.
  const hinge = [0.34 * r, -0.1 * r] as const;
  const jaw = k.joint(head, 'jaw', 0, low + hinge[0], hinge[1]);
  k.grown(jaw, cutAt(net, cut, false).translate(0, -hinge[0], -hinge[1]), { mat: 'plain' });
  k.lump(jaw, 1.1 * r, 0.42 * r, 1.04 * r, HOLLOW, 0, cut - hinge[0], 0.4 * r - hinge[1], { n: 3.2, seg: [6, 4], outline: false });
  net.dispose();
  return { head, jaw };
}

/** A fist: a round mitten with a thumb-side a little flatter. */
export function fist(k: MobKit, j: THREE.Group, r: number): void {
  k.lump(j, r * 2.3, r * 2.2, r * 2.3, BONE, 0, -r * 0.55, r * 0.05, { ...bone, n: 2.4, seg: [7, 4] });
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
