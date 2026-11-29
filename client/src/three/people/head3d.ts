// 3D: the avatar HEAD shape and the sculpted SHELLS that hug it (hair, hoods, helmets). The head of the connected body
// (art-src/blender/build_body.py HEAD_*) is a rounded "superellipsoid" (between a ball and a box: chunky but round); the
// same formula is used here, so hair, hoods and the face sit flush on it. Shells are a sphere grid pushed to the head
// surface: where a style has hair the grid stands out by its thickness, elsewhere it sinks just inside the head, so the
// hairline is a clean sculpted edge on the skin (no boxes). Pure geometry, cached per style.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** The head in head-bone space: centre height cy, half sizes a (x), b (y), c (z), roundness n (2 = ball). Keep in step
 * with build_body.py HEAD_*. */
export const HEAD = { cy: 0.27, a: 0.3, b: 0.275, c: 0.265, n: 2.6 } as const;

/** Distance from the head centre to its surface along the unit direction (dx, dy, dz). */
export function headR(dx: number, dy: number, dz: number): number {
  const { a, b, c, n } = HEAD;
  const s = Math.abs(dx / a) ** n + Math.abs(dy / b) ** n + Math.abs(dz / c) ** n;
  return 1 / s ** (1 / n);
}

/** The front surface depth of the head at head-bone (x, y) (0 off the head). */
export function headZ(x: number, y: number): number {
  const { cy, a, b, c, n } = HEAD;
  const u = 1 - Math.abs(x / a) ** n - Math.abs((y - cy) / b) ** n;
  return u <= 0 ? 0 : c * u ** (1 / n);
}

/** The turn (about y) of the face surface at head-bone (x, y), so flat face pieces lie flush. */
export function headYaw(x: number, y: number): number {
  const d = 0.01;
  return Math.atan2(headZ(x - d, y) - headZ(x + d, y), 2 * d);
}

/** A point on the head surface, relative to the head centre, plus its azimuth th (0 = front, PI = back) and the unit
 * direction. */
export interface HeadPt {
  x: number;
  y: number;
  z: number;
  th: number;
  dx: number;
  dy: number;
  dz: number;
}

export interface ShellSpec {
  /** How much of this point is covered, 0..1 (smooth edges give a clean hairline). */
  cover: (p: HeadPt) => number;
  /** Thickness where covered (units). */
  base: number;
  /** Extra thickness at this point (volume, curls, spikes, ridges). */
  lift?: (p: HeadPt) => number;
  /** How far down this covered point hangs (long hair, cowls); hanging parts also move outward by `flare` x drop. */
  drop?: (p: HeadPt) => number;
  flare?: number;
  /** Tone per vertex: 0..3 = the ramp [light, base, shade, deep]; default 1. */
  tone?: (p: HeadPt, cov: number) => number;
  /** Leave out the lower cap (dy below this): an open bottom for hanging hair. */
  openBelow?: number;
  /** Grid size (segments around, rings). */
  seg?: [number, number];
}

/** Smoothstep. */
export const ss = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** A hairline height (y from the head centre) by azimuth: front (the fringe), side (over the ear), back (the nape). */
export function lineAt(th: number, front: number, side: number, back: number): number {
  const t1 = ss(0.72, 1.4, th);
  const t2 = ss(1.65, 2.7, th);
  return front + (side - front) * t1 + (back - side) * t2;
}

/** Coverage under a hairline with a soft edge. */
export const under = (p: HeadPt, front: number, side: number, back: number, soft = 0.018): number =>
  ss(-soft, soft, p.y - lineAt(p.th, front, side, back));

/** Builds a shell (non-indexed, smooth normals, attribute `tone`), head-bone space. */
export function shellGeometry(s: ShellSpec): THREE.BufferGeometry {
  const [seg, rings] = s.seg ?? [30, 20];
  let g: THREE.BufferGeometry = new THREE.SphereGeometry(1, seg, rings);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const n = pos.count;
  const tone = new Float32Array(n);
  const cov = new Float32Array(n);
  const dyA = new Float32Array(n);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const R = headR(v.x, v.y, v.z);
    const p: HeadPt = { x: v.x * R, y: v.y * R, z: v.z * R, th: Math.atan2(Math.abs(v.x), v.z), dx: v.x, dy: v.y, dz: v.z };
    const c = Math.min(1, Math.max(0, s.cover(p)));
    const r = R * (0.93 + 0.07 * c) + c * (s.base + (s.lift?.(p) ?? 0));
    const drop = c * (s.drop?.(p) ?? 0);
    const fl = 1 + (s.flare ?? 0) * drop;
    pos.setXYZ(i, v.x * r * fl, v.y * r - drop + HEAD.cy, v.z * r * fl);
    tone[i] = s.tone ? s.tone(p, c) : 1;
    cov[i] = c;
    dyA[i] = v.y;
  }
  g.computeVertexNormals();
  // Keep only triangles that show: one covered corner at least, and not in the open bottom.
  const idx = g.getIndex()!;
  const keep: number[] = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t);
    const b = idx.getX(t + 1);
    const c = idx.getX(t + 2);
    if (Math.max(cov[a]!, cov[b]!, cov[c]!) < 0.03) continue;
    if (s.openBelow !== undefined && Math.max(dyA[a]!, dyA[b]!, dyA[c]!) < s.openBelow) continue;
    keep.push(a, b, c);
  }
  g.setIndex(keep);
  g.setAttribute('tone', new THREE.BufferAttribute(tone, 1));
  const out = g.toNonIndexed();
  g.dispose();
  return out;
}
