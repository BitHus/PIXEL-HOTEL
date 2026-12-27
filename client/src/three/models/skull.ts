// THE ONE SKULL (27 Dec, owner: "de skelethoofden zijn nog wel echt lelijk"; sheet schedel-parel, variant A): a big round brain case, fat brows, deep
// hollow sockets, a nose notch, cheekbones, a jaw and four square teeth. Grown in Blender (art-src/blender/build_skull.py), read from skullData.ts.
// Every skull on furniture and in the crypt is this one. Four sizes: 'big' (434 triangles, the eye-catcher), 'small' (202), 'far' (122, heaps and
// walls) and 'face' (about 294, the crypt's walking dead: the net is fine in the face and coarse where the helmet sits), with 32 to 48 more for the teeth and the nose. Looks along +z, its chin at y = 0; at scale r it is 2r wide and 2.02r high.
import * as THREE from 'three';
import { type Craft, TONE } from './craft.ts';
import { SKULL_DATA } from './skullData.ts';

export type SkullSize = keyof typeof SKULL_DATA;
export interface SkullTones { bone: string; hollow: string; tooth: string }
const OLD_BONE: SkullTones = { bone: TONE.bone, hollow: '#43342e', tooth: '#e9e4d8' };
/** The middle of an eye socket on the +x side, at r = 1. */
export const SKULL_EYE = [0.42, 0.98, 0.62] as const;

/** The whole skull at half width r as one coloured net (positions, normals, colours; no index). */
export function skullGeo(size: SkullSize, r = 1, t: SkullTones = OLD_BONE): THREE.BufferGeometry {
  const raw = Int8Array.from(atob(SKULL_DATA[size]), (c) => c.charCodeAt(0));
  const [bone, hollow, tooth] = [t.bone, t.hollow, t.tooth].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color];
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  for (let i = 0; i < raw.length; i += 8) {
    pos.push((raw[i]! / 100) * r, (raw[i + 1]! / 100 + 1) * r, (raw[i + 2]! / 100) * r);
    nor.push(raw[i + 3]! / 100, raw[i + 4]! / 100, raw[i + 5]! / 100);
    const open = raw[i + 6]! / 100;
    const c = raw[i + 7] ? hollow : bone;
    const k = raw[i + 7] ? 0.5 + 0.6 * open : 0.66 + 0.36 * open;
    col.push(c.r * k, c.g * k, c.b * k);
  }
  const box = (geo: THREE.BufferGeometry, c: THREE.Color): void => {
    const b = geo.scale(r, r, r).toNonIndexed();
    pos.push(...b.attributes.position!.array);
    nor.push(...b.attributes.normal!.array);
    for (let k = 0; k < b.attributes.position!.count; k++) col.push(c.r, c.g, c.b);
  };
  if (size !== 'big') {
    // The dark behind the teeth, and the nose: a notch, wide end down.
    box(new THREE.CylinderGeometry(0.93, 0.93, 0.3, 4, 1, true, -0.46, 0.92).translate(0, 0.34, 0), hollow);
    box(new THREE.CylinderGeometry(0.015, 0.085, 0.19, 3, 1).rotateX(-0.12).translate(0, 0.69, 0.93), hollow);
  }
  const n = size === 'far' ? 3 : 4;
  const wide = 0.74 / n;
  for (let i = 0; i < n; i++) {
    const u = i - (n - 1) / 2;
    const a = u * wide * 0.95;
    const t = new THREE.BoxGeometry(wide * 0.88, 0.23, 0.16);
    t.setIndex([...t.index!.array.slice(0, 12), ...t.index!.array.slice(18, 30)]); // no top and no back: they stand in the jaw
    box(t.rotateY(a).translate(Math.sin(a) * 0.93, 0.335, Math.cos(a) * 0.93 - 0.02 - a * a * 0.3), tooth);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** For places with their own nets (the crypt): the material that shows skullGeo's colours. One for all. */
export const skullMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });

/** A skull on the bench: chin at y, half width r, turned by `yaw`. */
export function skullOn(c: Craft, x: number, y: number, z: number, r: number, size: SkullSize = 'small', yaw = 0): void {
  c.shape(skullGeo(size, r), 'bone', x, y, z, [0, yaw, 0]);
}
/** Lights deep in the sockets of a skull at (x, y, z). */
export function skullEyes(g: THREE.Object3D, x: number, y: number, z: number, r: number, m: THREE.Material): void {
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(r * 0.18, 8, 2, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).rotateY(s * 0.3), m); // a lens, half sunk in the back wall
    eye.position.set(x + s * SKULL_EYE[0] * r, y + SKULL_EYE[1] * r, z + SKULL_EYE[2] * r);
    g.add(eye);
  }
}
