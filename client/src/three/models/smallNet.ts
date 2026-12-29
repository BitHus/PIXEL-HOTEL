// SMALL NETS (29 Dec): a model whose colours lie in the corners of its triangles, made by art-src/blender/pack_small.py (the bytes: top of that script). No
// picture and no file to fetch, so it goes into the vertex-colour materials the tables and the mine already draw with.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export interface SmallNet {
  /** Lowest corner, highest corner (units). */
  box: readonly number[];
  net: string;
}
/** Three corners a triangle: places, linear colours, and 1 where the ore shines. */
export interface NetCorners {
  pos: Float32Array;
  col: Float32Array;
  ore: Uint8Array;
}

export function readNet(n: SmallNet): NetCorners {
  const raw = Uint8Array.from(atob(n.net), (c) => c.charCodeAt(0));
  const u16 = (at: number): number => raw[at]! | (raw[at + 1]! << 8);
  const [points, tris, colours, shine] = [u16(0), u16(2), raw[4]!, raw[5]!];
  const [p0, t0] = [6 + colours * 3, 6 + colours * 3 + points * 6];
  const c0 = t0 + tris * 6;
  const c = new THREE.Color();
  const tones = Array.from({ length: colours }, (_, i) => c.setRGB(raw[6 + i * 3]! / 255, raw[7 + i * 3]! / 255, raw[8 + i * 3]! / 255, THREE.SRGBColorSpace).toArray());
  const out: NetCorners = { pos: new Float32Array(tris * 9), col: new Float32Array(tris * 9), ore: new Uint8Array(tris * 3) };
  for (let i = 0; i < tris * 3; i++) {
    const p = p0 + u16(t0 + i * 2) * 6;
    const tone = raw[c0 + i]!;
    for (let k = 0; k < 3; k++) out.pos[i * 3 + k] = n.box[k]! + (u16(p + k * 2) / 65535) * (n.box[k + 3]! - n.box[k]!);
    out.col.set(tones[tone]!, i * 3);
    out.ore[i] = tone < shine ? 1 : 0;
  }
  return out;
}

/** The net as a geometry for a vertex-colour material: colours in the corners, edges sharper than `crease` (radians) stay sharp. */
export function netGeometry(n: SmallNet, crease = 0.7): THREE.BufferGeometry {
  const { pos, col } = readNet(n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return toCreasedNormals(g, crease);
}
