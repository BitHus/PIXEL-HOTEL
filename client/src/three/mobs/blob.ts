// SOFT BODIES (24 Dec, after the sheet crypte.png): several balls melted into ONE skin, like dough or jelly. No seams between the parts, no
// balls stuck through each other, and few triangles: one net pulled over the whole lump. Pure maths; every ray from the middle meets the skin once.
import * as THREE from 'three';

/** One ball of the lump: its middle and its half sizes. */
export type Ball = readonly [x: number, y: number, z: number, rx: number, ry: number, rz: number];
export interface Lump {
  balls: readonly Ball[];
  /** How far the balls melt into each other (units; 0.02 = a crease, 0.12 = one dough). */
  melt: number;
  /** Where the rays start: inside the first ball. */
  from: readonly [number, number, number];
  /** The lowest height: what hangs lower is cut flat (missing = nothing is cut). */
  floor?: number;
}

/** Distance to the skin (below 0 = inside), good enough near it. */
export function depth({ balls, melt }: Lump, x: number, y: number, z: number): number {
  let d = Infinity;
  for (const [bx, by, bz, rx, ry, rz] of balls) {
    const e = (Math.hypot((x - bx) / rx, (y - by) / ry, (z - bz) / rz) - 1) * Math.min(rx, ry, rz);
    const h = Math.max(0, melt - Math.abs(d - e)) / melt;
    d = d === Infinity ? e : Math.min(d, e) - h * h * melt * 0.25;
  }
  return d;
}

/** Which way the skin faces at a point. */
export function facing(l: Lump, p: THREE.Vector3): THREE.Vector3 {
  const e = 0.004;
  return new THREE.Vector3(
    depth(l, p.x + e, p.y, p.z) - depth(l, p.x - e, p.y, p.z),
    depth(l, p.x, p.y + e, p.z) - depth(l, p.x, p.y - e, p.z),
    depth(l, p.x, p.y, p.z + e) - depth(l, p.x, p.y, p.z - e),
  ).normalize();
}

/** The farthest point of the skin from `from` along `dir` (unit), found from the outside in, so a bulge is never missed. */
export function skin(l: Lump, dir: THREE.Vector3, from: readonly [number, number, number] = l.from): THREE.Vector3 {
  const at = (t: number): number => depth(l, from[0] + dir.x * t, from[1] + dir.y * t, from[2] + dir.z * t);
  let out = 1.6;
  for (let i = 0; i < 60 && out > 0 && at(out) > 0; i++) out -= 0.025;
  let lo = Math.max(0, out);
  let hi = out + 0.025;
  for (let i = 0; i < 8; i++) {
    const m = (lo + hi) / 2;
    if (at(m) > 0) hi = m;
    else lo = m;
  }
  return new THREE.Vector3(...from).addScaledVector(dir, lo);
}

/** The point of the skin you see at (x, y) from the front (`back` = from behind). */
export const front = (l: Lump, x: number, y: number, back = false): THREE.Vector3 => skin(l, new THREE.Vector3(0, 0, back ? -1 : 1), [x, y, 0]);

/** The lump as one net: `ws` faces round, `hs` up. (hs - 1) x ws x 2 triangles. `grow` = that much bigger all round (the elite outline). */
export function blobGeo(l: Lump, ws: number, hs: number, grow = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const floor = l.floor ?? -Infinity;
  const dir = new THREE.Vector3();
  for (let j = 0; j <= hs; j++) {
    const a = (j / hs) * Math.PI;
    for (let i = 0; i < ws; i++) {
      const b = (i / ws) * Math.PI * 2;
      dir.set(Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b));
      const p = skin(l, dir);
      if (p.y < floor) p.set(...l.from).addScaledVector(dir, (floor - l.from[1]) / dir.y);
      const n = p.y <= floor + 1e-4 && dir.y < -0.75 ? new THREE.Vector3(0, -1, 0) : facing(l, p);
      p.addScaledVector(n, grow);
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      if (j === 0) continue;
      const [u, v] = [(j - 1) * ws, j * ws];
      const k = (i + 1) % ws;
      if (j > 1) idx.push(u + i, v + i, u + k);
      if (j < hs) idx.push(u + k, v + i, v + k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/**
 * A piece of cloth, rust or moss that lies ON the lump: a net round `dir`, `size` wide and high (radians), its edge uneven, `lift` above the skin with
 * its rim tucked in. n x n x 2 triangles.
 */
export function patchGeo(l: Lump, dir: readonly [number, number, number], size: readonly [number, number], o: { turn?: number; lift?: number; n?: number; ragged?: number } = {}): THREE.BufferGeometry {
  const { turn = 0, lift = 0.014, n = 5, ragged = 0.12 } = o;
  const m = new THREE.Vector3(...dir).normalize();
  const u = new THREE.Vector3(0, 1, 0).cross(m).normalize();
  const v = m.clone().cross(u);
  u.applyAxisAngle(m, turn);
  v.applyAxisAngle(m, turn);
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const edge = i === 0 || j === 0 || i === n || j === n;
      const wild = edge ? 1 + ragged * Math.sin(i * 5.1 + j * 3.3) : 1;
      const p = skin(l, m.clone().addScaledVector(u, (i / n - 0.5) * size[0] * wild).addScaledVector(v, (j / n - 0.5) * size[1] * wild).normalize());
      const f = facing(l, p);
      p.addScaledVector(f, edge ? -0.004 : lift);
      pos.push(p.x, p.y, p.z);
      nor.push(f.x, f.y, f.z);
      if (i === n || j === n) continue;
      const a = j * (n + 1) + i;
      idx.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
