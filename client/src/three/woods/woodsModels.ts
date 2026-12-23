// R22-PLACE THE WOODLAND, its own models (code-made, original): boulders with ore flecks, rubble, stump, mushrooms, wild leeks, reeds, lily
// pads, the stone bridge, the jetty, signposts and the log pile. Vertex colours (Endesga 32 mixes), closed on every side.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { ball, box, cyl, hex, mat } from '../kit.ts';
import { addWood, type TriMesh, triGeometry, woodHash } from '../outdoors/woodlandKit.ts';

export const mixCol = (a: PaletteName, b: PaletteName, t: number): THREE.Color => new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), t);

/** Adds a geometry (indexed or not) to a merged mesh, moved by `m`, in one colour or coloured per triangle. */
export function pushGeo(out: TriMesh, geo: THREE.BufferGeometry, m: THREE.Matrix4, colour: THREE.Color | ((mid: THREE.Vector3, n: THREE.Vector3, i: number) => THREE.Color), flat = false): void {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const k = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const face = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const e = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    for (let c = 0; c < 3; c++) {
      v[c]!.fromBufferAttribute(p, i + c).applyMatrix4(m);
      k[c]!.fromBufferAttribute(n, i + c).applyMatrix3(nm).normalize();
    }
    face.subVectors(v[1]!, v[0]!).cross(e.subVectors(v[2]!, v[0]!)).normalize();
    mid.copy(v[0]!).add(v[1]!).add(v[2]!).divideScalar(3);
    const col = colour instanceof THREE.Color ? colour : colour(mid, face, i / 3);
    for (let c = 0; c < 3; c++) {
      out.pos.push(v[c]!.x, v[c]!.y, v[c]!.z);
      const q = flat ? face : k[c]!;
      out.nrm.push(q.x, q.y, q.z);
      out.col.push(col.r, col.g, col.b);
    }
  }
  if (g !== geo) g.dispose();
}
export const emptyTri = (): TriMesh => ({ pos: [], nrm: [], col: [] });
const M = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, yaw = 0, tilt = 0): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0)), new THREE.Vector3(sx, sy, sz));

const STONE = [mixCol('dusk', 'slate', 0.5), mixCol('slate', 'steel', 0.45), mixCol('steel', 'silver', 0.1)] as const;
const MOSS = mixCol('forest', 'green', 0.6);

const lump = (seed: number, detail: number): THREE.BufferGeometry => {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const d = 0.84 + 0.26 * woodHash(Math.round(x * 30), Math.round(y * 30) * 71 + Math.round(z * 30), seed);
    p.setXYZ(i, x * d, Math.max(-0.42, y * d * 0.86), z * d);
  }
  return g;
};
const stoneTone = (moss: number) => (mid: THREE.Vector3, n: THREE.Vector3, i: number): THREE.Color => {
  if (moss > 0 && n.y > 0.35) return STONE[2].clone().lerp(MOSS, Math.min(0.75, n.y * moss * (0.8 + 0.8 * woodHash(i, 2, 3))));
  return n.y > 0.45 ? STONE[2] : n.y > -0.1 ? STONE[1] : STONE[0];
};

/** A plain boulder, about `r` high above the ground. */
export function addBoulder(out: TriMesh, x: number, y: number, z: number, r: number, seed: number, moss = 0.6): void {
  const g = lump(seed, 1);
  pushGeo(out, g, M(x, y + r * 0.36, z, r * 1.1, r, r, seed * 2.4), stoneTone(moss), true);
  g.dispose();
}

/** The rock you break: two lumps with coal and copper showing (an ore face looks different from every scenery boulder). */
export function oreRockGeometry(): THREE.BufferGeometry {
  const t = emptyTri();
  const coal = mixCol('ink', 'night', 0.35);
  const copper = mixCol('orange', 'tan', 0.25);
  const a = lump(3, 2);
  const tone = stoneTone(0);
  pushGeo(t, a, M(0, 0.24, 0, 0.58, 0.62, 0.54), (mid, n, i) => {
    const h = woodHash(Math.round(mid.x * 3.4), Math.round(mid.y * 3.4) * 31 + Math.round(mid.z * 3.4), 5);
    return mid.y > 0.08 && h < 0.16 ? copper : mid.y > 0.05 && h > 0.84 ? coal : tone(mid, n, i);
  }, true);
  const b = lump(8, 1);
  pushGeo(t, b, M(0.48, 0.1, 0.24, 0.27, 0.27, 0.25, 1), tone, true);
  pushGeo(t, b, M(-0.44, 0.07, 0.3, 0.2, 0.2, 0.2, 2.4), tone, true);
  a.dispose();
  b.dispose();
  return triGeometry(t);
}
export function rubbleGeometry(): THREE.BufferGeometry {
  const t = emptyTri();
  const b = lump(11, 1);
  const tone = stoneTone(0);
  for (const [x, z, r] of [[0.1, 0.05, 0.2], [-0.26, 0.14, 0.15], [0.3, -0.2, 0.13], [-0.12, -0.26, 0.16], [0.36, 0.24, 0.1]] as const) pushGeo(t, b, M(x, r * 0.3, z, r, r * 0.8, r, x * 20), tone, true);
  b.dispose();
  return triGeometry(t);
}

const BARK = mixCol('walnut', 'oak', 0.4);
const CUT = mixCol('tan', 'sand', 0.4);
export function stumpGeometry(): THREE.BufferGeometry {
  const t = emptyTri();
  const trunk = new THREE.CylinderGeometry(0.21, 0.27, 0.34, 9, 1, true);
  const top = new THREE.CircleGeometry(0.21, 9).rotateX(-Math.PI / 2);
  const ring = new THREE.RingGeometry(0.08, 0.12, 9).rotateX(-Math.PI / 2);
  pushGeo(t, trunk, M(0, 0.15, 0), BARK);
  pushGeo(t, top, M(0, 0.32, 0), CUT);
  pushGeo(t, ring, M(0, 0.325, 0), mixCol('oak', 'tan', 0.4));
  const root = new THREE.IcosahedronGeometry(0.1, 0);
  for (let k = 0; k < 4; k++) pushGeo(t, root, M(Math.cos(k * 1.7) * 0.26, 0.03, Math.sin(k * 1.7) * 0.26, 1, 0.8, 1, k), BARK);
  for (const g of [trunk, top, ring, root]) g.dispose();
  return triGeometry(t);
}

/** A ring of brown caps, or what is left after a pick (tiny buttons). */
export function mushroomGeometry(picked = false): THREE.BufferGeometry {
  const t = emptyTri();
  const cap = new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  const under = new THREE.CircleGeometry(1, 9).rotateX(Math.PI / 2);
  const stem = new THREE.CylinderGeometry(0.75, 1, 1, 6, 1, true);
  const brown = mixCol('oak', 'orange', 0.25);
  const light = mixCol('clay', 'sand', 0.35);
  const cream = mixCol('cream', 'sand', 0.3);
  const spots = picked ? ([[0.05, 0.02, 0.07], [-0.2, 0.12, 0.05]] as const) : ([[0, 0, 0.21], [0.27, 0.12, 0.15], [-0.25, 0.14, 0.17], [0.08, -0.27, 0.13], [-0.16, -0.2, 0.1], [0.16, 0.3, 0.1]] as const);
  for (const [x, z, r] of spots) {
    const h = r * 1.55;
    pushGeo(t, stem, M(x, h / 2, z, r * 0.4, h, r * 0.4), cream);
    pushGeo(t, cap, M(x, h * 0.86, z, r, r * 0.8, r, x * 9), (m) => (m.y > h * 0.86 + r * 0.5 ? light : brown));
    pushGeo(t, under, M(x, h * 0.87, z, r * 0.98), cream);
  }
  for (const g of [cap, under, stem]) g.dispose();
  return triGeometry(t);
}

/** Wild leeks: broad bright leaves in a fan with white feet and round lilac heads; picked = short stubs. */
export function herbGeometry(picked = false): THREE.BufferGeometry {
  const t = emptyTri();
  const leaf = new THREE.ConeGeometry(0.075, 1, 4);
  const stem = new THREE.CylinderGeometry(0.03, 0.045, 1, 5);
  const head = new THREE.IcosahedronGeometry(1, 1);
  const g1 = mixCol('green', 'lime', 0.55);
  const g2 = mixCol('lime', 'butter', 0.18);
  const white = mixCol('cream', 'white', 0.5);
  const n = 9;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const r = k % 3 === 0 ? 0.06 : 0.17;
    const h = (picked ? 0.14 : 0.5 + 0.16 * woodHash(k, 2, 9)) * (k % 3 === 0 ? 1.15 : 1);
    pushGeo(t, leaf, M(Math.cos(a) * (r + h * 0.22), h / 2, Math.sin(a) * (r + h * 0.22), 1, h, 1, -a - Math.PI / 2, -0.42), (m) => (m.y < h * 0.3 ? white : k % 2 ? g1 : g2));
  }
  if (!picked) for (const [x, z, h] of [[0.04, 0.02, 0.78], [-0.13, 0.08, 0.64], [0.1, -0.12, 0.68]] as const) {
    pushGeo(t, stem, M(x, h / 2, z, 0.7, h, 0.7), g1);
    pushGeo(t, head, M(x, h, z, 0.085), (m) => (m.y > h + 0.02 ? mixCol('orchid', 'white', 0.45) : mixCol('orchid', 'plum', 0.25)));
  }
  for (const g of [leaf, stem, head]) g.dispose();
  return triGeometry(t);
}

/** Reeds: thin blades and two brown heads. */
export function addReed(out: TriMesh, x: number, y: number, z: number, k: number): void {
  const blade = new THREE.ConeGeometry(0.035, 1, 3);
  const head = new THREE.CylinderGeometry(0.045, 0.045, 0.2, 5);
  const g = mixCol('green', 'forest', 0.35);
  const g2 = mixCol('lime', 'green', 0.5);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + k * 6;
    const h = 0.95 + 0.45 * woodHash(i, Math.round(k * 99), 4);
    const [dx, dz] = [Math.cos(a) * 0.14, Math.sin(a) * 0.14];
    pushGeo(out, blade, M(x + dx, y + h / 2, z + dz, 1, h, 1, a, 0.09), i % 2 ? g : g2);
    if (i < 2) pushGeo(out, head, M(x + dx * 0.4, y + h + 0.05, z + dz * 0.4), mixCol('walnut', 'oak', 0.3));
  }
  blade.dispose();
  head.dispose();
}

export function addPad(out: TriMesh, x: number, y: number, z: number, k: number): void {
  const pad = new THREE.CircleGeometry(1, 9, 0.35, Math.PI * 2 - 0.7).rotateX(-Math.PI / 2);
  pushGeo(out, pad, M(x, y, z, 0.2 + k * 0.14, 1, 0.2 + k * 0.14, k * 20), k > 0.6 ? mixCol('lime', 'green', 0.4) : mixCol('green', 'forest', 0.2));
  pad.dispose();
  if (k < 0.24) {
    const f = new THREE.ConeGeometry(0.09, 0.12, 6);
    pushGeo(out, f, M(x + 0.04, y + 0.06, z, 1, 1, 1, k, Math.PI), k < 0.12 ? mixCol('rose', 'white', 0.5) : mixCol('white', 'cream', 0.3));
    f.dispose();
  }
}

/** A flat ice floe with snow on it, an uneven six-sided slab just above the water. */
export function addFloe(out: TriMesh, x: number, y: number, z: number, k: number): void {
  const n = 7;
  const at = (i: number, r: number, h: number): THREE.Vector3 => {
    const a = ((i % n) / n) * Math.PI * 2 + k * 9;
    const q = r * (0.75 + 0.4 * woodHash(i % n, Math.round(k * 99), 12));
    return new THREE.Vector3(x + Math.cos(a) * q * 1.2, y + h, z + Math.sin(a) * q);
  };
  const r = 0.2 + k * 0.2;
  const snow = mixCol('white', 'silver', 0.18);
  const ice = mixCol('sky', 'silver', 0.45);
  const put = (p: THREE.Vector3[], c: THREE.Color): void => {
    const e = p[1]!.clone().sub(p[0]!).cross(p[2]!.clone().sub(p[0]!)).normalize();
    for (const v of p) {
      out.pos.push(v.x, v.y, v.z);
      out.nrm.push(e.x, e.y, e.z);
      out.col.push(c.r, c.g, c.b);
    }
  };
  for (let i = 0; i < n; i++) {
    const [a, b] = [at(i, r, 0.05), at(i + 1, r, 0.05)];
    const [ia, ib] = [at(i, r * 0.8, 0.055), at(i + 1, r * 0.8, 0.055)];
    const [da, db] = [at(i, r * 1.06, -0.04), at(i + 1, r * 1.06, -0.04)];
    put([new THREE.Vector3(x, y + 0.06, z), ib, ia], snow);
    put([ia, ib, b], ice);
    put([ia, b, a], ice);
    put([a, b, db], ice);
    put([a, db, da], ice);
  }
}

/** The leaf trees you chop: the wood's own shape with extra leaf clumps, so the big ones near you are full and lumpy, not one smooth egg. */
export function chopTreeGeometry(kind: 'round' | 'tall'): THREE.BufferGeometry {
  const t = emptyTri();
  addWood(t, kind, 1, 0, 0, 0);
  const clumps = kind === 'tall'
    ? ([[0.5, 2.35, 0.45, 0.4, 0.95], [-0.55, 1.95, 0.42, 2.1, 1.05], [-0.4, 2.5, -0.55, 3.6, 0.95], [0.45, 1.7, -0.5, 5.2, 0.9]] as const)
    : ([[0.7, 1.55, 0.5, 0.4, 0.9], [-0.7, 1.6, 0.5, 2.4, 0.95], [-0.1, 1.5, -0.8, 4.2, 0.9]] as const);
  for (const [x, y, z, yaw, s] of clumps) addWood(t, 'bush', 2, x, y, z, yaw, s, 1.25);
  return triGeometry(t);
}

/** Wild flowers: three heads of one colour on short stems, a gold heart in the biggest. */
export function addFlower(out: TriMesh, x: number, z: number, k: number): void {
  const head = new THREE.CylinderGeometry(1, 0.35, 0.5, 6, 1);
  const stem = new THREE.ConeGeometry(0.025, 1, 3);
  const heart = new THREE.OctahedronGeometry(0.035, 0);
  const cols = [mixCol('white', 'cream', 0.4), mixCol('butter', 'gold', 0.35), mixCol('orchid', 'rose', 0.4), mixCol('sky', 'silver', 0.35), mixCol('red', 'orange', 0.3)];
  const c = cols[Math.floor(k * cols.length)]!;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + k * 40;
    const [px, pz] = [x + Math.cos(a) * 0.16 * (i ? 1 : 0.2), z + Math.sin(a) * 0.16 * (i ? 1 : 0.2)];
    const h = 0.3 - i * 0.06 + 0.08 * k;
    pushGeo(out, stem, M(px, h / 2, pz, 1, h, 1), mixCol('green', 'forest', 0.3));
    pushGeo(out, head, M(px, h, pz, 0.085 - i * 0.012, 0.09, 0.085 - i * 0.012, a), c);
    if (i === 0) pushGeo(out, heart, M(px, h + 0.03, pz), mixCol('gold', 'butter', 0.4));
  }
  for (const g of [head, stem, heart]) g.dispose();
}

/** A round lantern on a post top or a wall: iron cage, warm glass. `glass` is shared so the dusk can light every one. */
export function lantern(p: THREE.Object3D, x: number, y: number, z: number, glass: THREE.Material): void {
  box(p, 0.2, 0.05, 0.2, 'ink', x, y, z, 0.01);
  box(p, 0.15, 0.2, 0.15, glass, x, y + 0.05, z, 0.02);
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) box(p, 0.03, 0.2, 0.03, 'ink', x + dx * 0.08, y + 0.05, z + dz * 0.08, 0);
  cyl(p, 0.03, 0.16, 0.1, 'ink', x, y + 0.25, z, 6);
}

/** The stone bridge: a flat worn deck, low walls with round copings, and two arches you see from the river. Deck cells: c..c+w, r..r+h. */
export function stoneBridge(b: { c: number; r: number; w: number; h: number }, waterY: number, glass: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const t = emptyTri();
  const cx = b.c + b.w / 2;
  const z0 = b.r;
  const z1 = b.r + b.h;
  const light = mixCol('silver', 'cream', 0.35);
  const midS = mixCol('steel', 'silver', 0.45);
  const dark = mixCol('slate', 'steel', 0.4);
  const slab = new THREE.BoxGeometry(1, 1, 1);
  // Deck: three rows of worn slabs with thin dark gaps over a dark bed.
  pushGeo(t, slab, M(cx, -0.07, (z0 + z1) / 2, b.w + 0.1, 0.1, b.h), dark);
  for (let j = 0; j < b.h * 1.25; j++) for (let i = 0; i < 3; i++) {
    const h = woodHash(i, j, 21);
    const len = 0.8;
    const zz = z0 + (j + 0.5) * len + (i % 2 ? 0.2 : 0);
    if (zz > z1 - 0.3) continue;
    pushGeo(t, slab, M(b.c + (i + 0.5) * (b.w / 3), 0.005 + h * 0.012, zz, b.w / 3 - 0.06, 0.06, len - 0.06), h > 0.66 ? light : h > 0.3 ? midS : midS.clone().lerp(dark, 0.35));
  }
  // The sides: an arched wall as a thick shape, one arch per span with a pier between.
  const L = b.h - 1;
  const shape = new THREE.Shape();
  const foot = waterY - 0.75;
  shape.moveTo(-L / 2 - 0.35, foot);
  shape.lineTo(-L / 2 - 0.35, 0.36);
  shape.lineTo(L / 2 + 0.35, 0.36);
  shape.lineTo(L / 2 + 0.35, foot);
  const span = (L - 0.5) / 2;
  for (const s of [1, -1]) {
    const mid = (s * (span + 0.5)) / 2;
    const r = span / 2 - 0.18;
    shape.lineTo(mid + r, foot);
    shape.lineTo(mid + r, waterY - 0.05);
    shape.absellipse(mid, waterY - 0.05, r, Math.min(0.52, r * 0.6), 0, Math.PI, false, 0);
    shape.lineTo(mid - r, foot);
  }
  const wall = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: false, curveSegments: 9 }).rotateY(Math.PI / 2);
  const courses = (m: THREE.Vector3, n: THREE.Vector3): THREE.Color => (n.y > 0.7 ? light : Math.abs(n.x) > 0.5 ? midS : dark.clone().lerp(midS, m.y > -0.2 ? 0.3 : 0));
  for (const x of [b.c - 0.36, b.c + b.w + 0.02]) {
    pushGeo(t, wall, M(x, 0, (z0 + z1) / 2), courses, true);
    // Coping stones, and separate face stones so the wall reads as masonry.
    const n = Math.round((L + 0.7) / 0.62);
    for (let k = 0; k < n; k++) {
      const zz = (z0 + z1) / 2 - (L + 0.7) / 2 + ((k + 0.5) * (L + 0.7)) / n;
      pushGeo(t, slab, M(x + 0.17, 0.42 + 0.015 * (k % 2), zz, 0.46, 0.14, (L + 0.7) / n - 0.05), k % 3 ? light : midS);
      for (const f of [-1, 1]) if (woodHash(k, f, x) > 0.25) pushGeo(t, slab, M(x + 0.17 + f * 0.17, 0.14 + 0.05 * (k % 2), zz + 0.1, 0.05, 0.16, 0.36 + 0.12 * woodHash(k, 5, 2)), woodHash(k, f, 8) > 0.5 ? light : midS);
    }
  }
  // Four round-topped posts on the banks, a lantern on two of them.
  const post = new THREE.CylinderGeometry(0.26, 0.31, 1.35, 8);
  const cap = new THREE.SphereGeometry(0.3, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const x of [b.c - 0.2, b.c + b.w + 0.2]) for (const z of [z0 + 0.35, z1 - 0.35]) {
    pushGeo(t, post, M(x, 0.05, z), (m, nn) => (nn.y > 0.7 ? light : woodHash(Math.round(m.y * 4), Math.round(Math.atan2(m.z - z, m.x - x) * 2), 6) > 0.5 ? midS : midS.clone().lerp(light, 0.45)), true);
    pushGeo(t, cap, M(x, 0.72, z, 1, 0.45, 1), light);
  }
  for (const o of [slab, wall, post, cap]) o.dispose();
  const mesh = new THREE.Mesh(triGeometry(t), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  lantern(g, b.c - 0.2, 0.84, z1 - 0.35, glass);
  lantern(g, b.c + b.w + 0.2, 0.84, z0 + 0.35, glass);
  return g;
}

/** The plank jetty over the pool, on posts that stand on the river bed; a bucket and a coil of rope at its end. */
export function plankJetty(j: { c: number; r: number; w: number; h: number }, bedY: number): THREE.Group {
  const g = new THREE.Group();
  const n = Math.round(j.h / 0.34);
  for (let k = 0; k < n; k++) box(g, j.w - 0.06 + 0.1 * (woodHash(k, 1, 3) - 0.5), 0.07, j.h / n - 0.035, k % 3 === 1 ? mat('clay') : mat('oak'), j.c + j.w / 2, -0.08, j.r + ((k + 0.5) * j.h) / n, 0.015);
  for (const x of [j.c + 0.12, j.c + j.w - 0.12]) {
    box(g, 0.1, 0.1, j.h, 'walnut', x, -0.18, j.r + j.h / 2, 0.02);
    for (const z of [j.r + 0.16, j.r + j.h / 2]) cyl(g, 0.09, 0.1, 0.32 - bedY, 'walnut', x, bedY, z, 7);
  }
  const bx = j.c + 0.32;
  const bz = j.r + 0.45;
  cyl(g, 0.16, 0.12, 0.24, 'oak', bx, -0.01, bz, 9);
  cyl(g, 0.165, 0.16, 0.03, 'slate', bx, 0.17, bz, 9);
  cyl(g, 0.13, 0.13, 0.01, 'sky', bx, 0.225, bz, 9);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 5, 12).rotateX(-Math.PI / 2), mat('sand'));
  rope.position.set(j.c + j.w - 0.32, 0.03, j.r + 0.4);
  g.add(rope);
  return g;
}

/** A signpost with a lantern: one arm that points along the road out. */
export function signpost(x: number, z: number, yaw: number, glass: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  cyl(g, 0.07, 0.09, 1.5, 'walnut', 0, 0, 0, 7);
  cyl(g, 0.02, 0.1, 0.1, 'oak', 0, 1.5, 0, 7);
  const arm = new THREE.Shape();
  arm.moveTo(-0.22, -0.13);
  arm.lineTo(0.62, -0.13);
  arm.lineTo(0.8, 0);
  arm.lineTo(0.62, 0.13);
  arm.lineTo(-0.22, 0.13);
  const board = new THREE.Mesh(new THREE.ExtrudeGeometry(arm, { depth: 0.07, bevelEnabled: false }), mat('clay'));
  board.position.set(0, 1.2, 0.05);
  board.castShadow = true;
  g.add(board);
  for (const [w, yy] of [[0.5, 0.045], [0.34, -0.045]] as const) for (const zz of [0.045, 0.125]) box(g, w, 0.035, 0.012, 'walnut', 0.2, 1.2 + yy - 0.018, zz, 0);
  box(g, 0.36, 0.05, 0.05, 'walnut', -0.2, 0.98, 0, 0.01);
  lantern(g, -0.34, 0.66, 0, glass);
  return g;
}

/** Split logs in a stack between two stakes (the woodcutter's pile). */
export function logPile(x: number, z: number, yaw: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const log = new THREE.CylinderGeometry(0.15, 0.15, 1.1, 9).rotateX(Math.PI / 2);
  const face = new THREE.CircleGeometry(0.12, 9);
  const t = emptyTri();
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) {
    const [lx, ly] = [(k - (3 - r) / 2) * 0.31, 0.15 + r * 0.265];
    pushGeo(t, log, M(lx, ly, 0), BARK);
    pushGeo(t, face, M(lx, ly, 0.553), CUT);
    pushGeo(t, face, M(lx, ly, -0.553, 1, 1, 1, Math.PI), CUT);
  }
  log.dispose();
  face.dispose();
  const m = new THREE.Mesh(triGeometry(t), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  for (const s of [-1, 1]) cyl(g, 0.045, 0.055, 0.8, 'walnut', s * 0.7, 0, 0, 6);
  ball(g, 0.12, 'forest', 0.78, 0.04, 0.3, 1);
  return g;
}
