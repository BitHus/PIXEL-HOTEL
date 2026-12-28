// THE DETAIL LAYERS of the rugged doll (29 Dec, trial): which cloth, leather, stitch or metal a part is made of and how the pattern lies on it.
// Pure data and maths; the picture and the shader are in detailTex.ts. Every colour stays a vertex colour, so a dye keeps the pattern.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BoneName, MatKind } from '../rig3d.ts';
import type { Proportions } from '../blocky/proportions.ts';

/** Layer -> the size of one tile in units (1 = a build cell). The order is the order in the picture (tools/doll-detail.mjs). */
export const DETAIL = {
  skin: 0.4, linen: 0.2, wool: 0.24, leather: 0.28, boot: 0.3, metal: 0.26, quilt: 0.15, hem: 0.15,
  strap: 0.17, patch: 0.1, rope: 0.11, brocade: 0.17, fur: 0.17, knit: 0.15, twill: 0.13, seam: 0.12,
} as const;
export type DetailName = keyof typeof DETAIL;
const NAMES = Object.keys(DETAIL) as DetailName[];
/** Bands: the pattern runs along the part and fits its height exactly (a hem with its stitches, a strap with its two seams, a rope). */
export const FIT: ReadonlySet<DetailName> = new Set(['hem', 'strap', 'patch', 'rope', 'seam']);

const FACE: ReadonlySet<BoneName> = new Set(['eyes', 'eyesJoy', 'mouth', 'mouthSmile', 'mouthO', 'mouthSad', 'browL', 'browR']);
const HIDE: ReadonlySet<PaletteName> = new Set(['walnut', 'oak', 'tan', 'rust', 'outline', 'clay']);
/** What a part without a layer of its own is made of: every existing piece of clothing gets a fitting grain by itself. */
export function autoDetail(color: PaletteName, kind: MatKind, bone: BoneName, body: boolean): DetailName {
  if (body || FACE.has(bone)) return 'skin';
  if (kind === 'metal' || kind === 'sheen') return 'metal';
  if (HIDE.has(color)) return 'leather';
  return color === 'white' || color === 'cream' || color === 'sand' ? 'linen' : 'wool';
}

const hsl = { h: 0, s: 0, l: 0 };
/** Dyed cloth: the palette's screen colours a little deeper and calmer, as pigment in wool. The hues stay apart. */
export function clothTone(c: THREE.Color): void {
  c.getHSL(hsl, THREE.SRGBColorSpace);
  c.setHSL(hsl.h, hsl.s * 0.8, hsl.l * (hsl.l > 0.82 ? 0.94 : hsl.l > 0.45 ? 0.86 : 1), THREE.SRGBColorSpace);
}

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
/** u, v and layer per vertex: a shell's own flat lay (clothKit.ts), else straight on from the side each triangle faces. */
export function layUv(g: THREE.BufferGeometry, tex: DetailName): THREE.Float32BufferAttribute {
  const pos = g.getAttribute('position');
  const flat = g.getAttribute('flat');
  const n = pos.count;
  const out = new Float32Array(n * 3);
  const layer = NAMES.indexOf(tex);
  const size = DETAIL[tex];
  if (flat) {
    for (let i = 0; i < n; i++) out.set([flat.getX(i), flat.getY(i), layer], i * 3);
    return new THREE.Float32BufferAttribute(out, 3);
  }
  g.computeBoundingBox();
  const lo = g.boundingBox!.min.toArray();
  const ext = g.boundingBox!.getSize(new THREE.Vector3()).toArray();
  for (let i = 0; i < n; i += 3) {
    A.fromBufferAttribute(pos, i);
    const N = B.fromBufferAttribute(pos, i + 1).sub(A).cross(C.fromBufferAttribute(pos, i + 2).sub(A)).toArray().map(Math.abs);
    const k = N.indexOf(Math.max(...(N as [number, number, number])));
    let [a, b] = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1];
    if (FIT.has(tex) && tex !== 'patch' && ext[b]! > ext[a]!) [a, b] = [b, a];
    for (let j = i; j < i + 3; j++) {
      const p = [pos.getX(j), pos.getY(j), pos.getZ(j)];
      const u = tex === 'patch' ? (p[a]! - lo[a]!) / Math.max(1e-4, ext[a]!) : p[a]! / size;
      const v = FIT.has(tex) ? (p[b]! - lo[b]!) / Math.max(1e-4, ext[b]!) : p[b]! / size;
      out.set([u, v, layer], j * 3);
    }
  }
  return new THREE.Float32BufferAttribute(out, 3);
}

/** The big round masses of the doll at rest, to shade what lies close under or between them (in the bake: no light, no triangle, no cost per frame). */
export function massesOf(P: Proportions): { c: THREE.Vector3; r: number; not: RegExp }[] {
  const chest = P.hipY + 0.02;
  const v = (x: number, y: number, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const out = [
    { c: v(0, chest + P.torsoH + P.headH * 0.42), r: P.headW * 0.48, not: /^(head|eyes|mouth|brow)/ },
    { c: v(0, chest + P.torsoH * 0.62), r: P.torsoW * 0.42, not: /^(chest|head|eyes|mouth|brow|cape)/ },
    { c: v(0, chest + P.torsoH * 0.12), r: P.torsoW * 0.4, not: /^(chest|hips|skirt|cape|head|eyes|mouth|brow)/ },
  ];
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'L' : 'R';
    const arm = new RegExp(`^(arm${S}|fore${S}|hand${S})`);
    const leg = new RegExp(`^(thigh${S}|shin${S})`);
    out.push({ c: v(s * (P.armX + 0.03), chest + P.torsoH * 0.62), r: P.armW * 0.55, not: arm }, { c: v(s * (P.armX + 0.05), chest + P.torsoH - 0.085 - P.upper - P.fore), r: P.hand * 0.55, not: arm });
    out.push({ c: v(s * P.legX, P.hipY * 0.55), r: P.legW * 0.5, not: leg }, { c: v(s * P.legX, 0.07, 0.05), r: P.legW * 0.62, not: leg });
  }
  return out;
}
const Q = new THREE.Vector3();
/** 1 = open to the light, lower = tucked in close (at least 0.45). */
export function closeShade(masses: ReturnType<typeof massesOf>, bone: BoneName, p: THREE.Vector3, n: THREE.Vector3): number {
  let k = 1;
  for (const m of masses) {
    if (m.not.test(bone)) continue;
    const d2 = Math.max(Q.subVectors(m.c, p).lengthSq(), m.r * m.r);
    k *= 1 - Math.max(0, (Q.dot(n) / Math.sqrt(d2)) * 0.75 + 0.25) * ((m.r * m.r) / d2) * 0.62;
  }
  return Math.max(0.45, k);
}
