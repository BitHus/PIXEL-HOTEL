// Blocky avatar shapes (pure geometry). The one building block is a cheap ROUNDED BOX: s arc segments per quarter turn
// give 12 + 24s + 8s^2 triangles (s1 = 44, s2 = 92, s3 = 156, s4 = 236); three's RoundedBoxGeometry needs 2-5x as many.
// Normals are smooth round the edges and exact on the flat faces, so low s still reads soft. Corner radii can differ per
// axis and between top and bottom (a hair cap: round on top, crisp below), and a box can taper (bell torso, hat crowns).
import * as THREE from 'three';

export interface RoundSpec {
  /** Corner radius along x and z (each clamped to half the size). */
  rx: number;
  rz: number;
  /** Corner radius along y, upper and lower corners. */
  top: number;
  bot: number;
  /** Segments per quarter turn (0 = a plain box). */
  s: number;
  /** Width and depth scale at the top and at the bottom face. */
  taperTop?: number;
  taperBot?: number;
}

type V = { p: THREE.Vector3; n: THREE.Vector3 };

/** A rounded box centred on the origin. */
export function roundedBox(w: number, h: number, d: number, o: RoundSpec): THREE.BufferGeometry {
  const rx = Math.min(o.rx, w / 2);
  const rz = Math.min(o.rz, d / 2);
  let top = Math.min(o.top, h);
  let bot = Math.min(o.bot, h);
  if (top + bot > h) {
    const k = h / (top + bot);
    top *= k;
    bot *= k;
  }
  const s = o.s;
  /** The vertex of the corner (sx, sy, sz) at the barycentric step (a, b, c), a + b + c = s. */
  const corner = (sx: number, sy: number, sz: number, a: number, b: number, c: number): V => {
    if (s === 0) return { p: new THREE.Vector3((sx * w) / 2, (sy * h) / 2, (sz * d) / 2), n: new THREE.Vector3() };
    const ry = sy > 0 ? top : bot;
    const q = Math.PI / (2 * s);
    const dir = new THREE.Vector3(Math.sin(a * q), Math.sin(b * q), Math.sin(c * q)).normalize();
    const p = new THREE.Vector3(sx * (w / 2 - rx + rx * dir.x), sy * (h / 2 - ry + ry * dir.y), sz * (d / 2 - rz + rz * dir.z));
    const n = new THREE.Vector3((sx * dir.x) / Math.max(rx, 1e-4), (sy * dir.y) / Math.max(ry, 1e-4), (sz * dir.z) / Math.max(rz, 1e-4)).normalize();
    return { p, n };
  };
  const tris: V[][] = [];
  const tri = (a: V, b: V, c: V): void => void tris.push([a, b, c]);
  const quad = (a: V, b: V, c: V, e: V): void => {
    tri(a, b, c);
    tri(a, c, e);
  };
  const S = [-1, 1] as const;
  // Six flat faces, each between the poles (where the normal is that axis) of its four corner patches.
  for (let k = 0; k < 3; k++) {
    for (const sign of S) {
      const pts = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([u, v]): V => {
        const sg = k === 0 ? [sign, u, v] : k === 1 ? [u, sign, v] : [u, v, sign];
        const at = corner(sg[0]!, sg[1]!, sg[2]!, k === 0 ? s : 0, k === 1 ? s : 0, k === 2 ? s : 0);
        const n = new THREE.Vector3();
        n.setComponent(k, sign);
        return { p: at.p, n };
      });
      quad(pts[0]!, pts[1]!, pts[2]!, pts[3]!);
    }
  }
  if (s > 0) {
    // Twelve edge strips (quarter cylinders), one per pair of axes.
    for (const u of S) {
      for (const v of S) {
        for (let i = 0; i < s; i++) {
          quad(corner(-1, u, v, 0, s - i, i), corner(1, u, v, 0, s - i, i), corner(1, u, v, 0, s - i - 1, i + 1), corner(-1, u, v, 0, s - i - 1, i + 1));
          quad(corner(u, -1, v, s - i, 0, i), corner(u, 1, v, s - i, 0, i), corner(u, 1, v, s - i - 1, 0, i + 1), corner(u, -1, v, s - i - 1, 0, i + 1));
          quad(corner(u, v, -1, s - i, i, 0), corner(u, v, 1, s - i, i, 0), corner(u, v, 1, s - i - 1, i + 1, 0), corner(u, v, -1, s - i - 1, i + 1, 0));
        }
      }
    }
    // Eight corner patches.
    for (const sx of S) {
      for (const sy of S) {
        for (const sz of S) {
          const at = (a: number, b: number): V => corner(sx, sy, sz, a, b, s - a - b);
          for (let a = 0; a < s; a++) {
            for (let b = 0; a + b < s; b++) {
              tri(at(a, b), at(a + 1, b), at(a, b + 1));
              if (a + b < s - 1) tri(at(a + 1, b), at(a + 1, b + 1), at(a, b + 1));
            }
          }
        }
      }
    }
  }
  const tb = o.taperBot ?? 1;
  const tt = o.taperTop ?? 1;
  const slope = (tt - tb) / h;
  const shaped = (v: V): V => {
    if (tb === 1 && tt === 1) return v;
    const k = tb + (v.p.y + h / 2) * slope;
    const p = new THREE.Vector3(v.p.x * k, v.p.y, v.p.z * k);
    const n = new THREE.Vector3(v.n.x / k, v.n.y - (slope * (v.p.x * v.n.x + v.p.z * v.n.z)) / k, v.n.z / k).normalize();
    return { p, n };
  };
  return fromTris(tris.map((t) => t.map(shaped)));
}

/** Non-indexed geometry from triangles with vertex normals; winding is fixed to face along the normals, slivers dropped. */
function fromTris(tris: V[][]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const sum = new THREE.Vector3();
  for (const t of tris) {
    const [a, b, c] = t as [V, V, V];
    e1.subVectors(b.p, a.p);
    e2.subVectors(c.p, a.p);
    e1.cross(e2);
    if (e1.length() < 1e-7) continue;
    sum.copy(a.n).add(b.n).add(c.n);
    const list = e1.dot(sum) >= 0 ? [a, b, c] : [a, c, b];
    for (const v of list) {
      pos.push(v.p.x, v.p.y, v.p.z);
      nor.push(v.n.x, v.n.y, v.n.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** A BEVELLED PRISM: a rounded-square column with flat ends, smooth round the sides (segs 1 = 28 triangles, 2 = 44). For
 * limbs, cuffs, belts, hem trims and soles, whose ends are hidden or flat. Centred on the origin; tapers like roundedBox. */
export function prism(w: number, h: number, d: number, r: number, taperTop = 1, taperBot = 1, segs = 1): THREE.BufferGeometry {
  const cx = Math.min(r, w / 2);
  const cz = Math.min(r, d / 2);
  // The outline going round (x, z) with the outward normal at each point.
  const ring: [number, number, number, number][] = [];
  // Four quarter arcs, from +x toward +z and on round.
  for (const [q, sx, sz] of [[0, 1, 1], [1, -1, 1], [2, -1, -1], [3, 1, -1]] as const) {
    for (let i = 0; i <= segs; i++) {
      const a = (q + i / segs) * (Math.PI / 2);
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      ring.push([sx * (w / 2 - cx) + cx * nx, sz * (d / 2 - cz) + cz * nz, nx, nz]);
    }
  }
  const slope = (taperTop - taperBot) / h;
  const at = (i: number, sy: number, cap: boolean): V => {
    const [x, z, nx, nz] = ring[i % ring.length]!;
    const k = sy > 0 ? taperTop : taperBot;
    const n = cap ? new THREE.Vector3(0, sy, 0) : new THREE.Vector3(nx, -slope * (x * nx + z * nz), nz).normalize();
    return { p: new THREE.Vector3(x * k, (sy * h) / 2, z * k), n };
  };
  const tris: V[][] = [];
  for (let i = 0; i < ring.length; i++) tris.push([at(i, -1, false), at(i + 1, -1, false), at(i + 1, 1, false)], [at(i, -1, false), at(i + 1, 1, false), at(i, 1, false)]);
  for (const sy of [-1, 1]) for (let i = 1; i < ring.length - 1; i++) tris.push([at(0, sy, true), at(i, sy, true), at(i + 1, sy, true)]);
  return fromTris(tris);
}

/** A flat polygon facing +z (a convex fan from the first point). */
export function flatPoly(points: readonly (readonly [number, number])[]): THREE.BufferGeometry {
  const n = new THREE.Vector3(0, 0, 1);
  const v = points.map(([x, y]): V => ({ p: new THREE.Vector3(x, y, 0), n }));
  const tris: V[][] = [];
  for (let i = 1; i < v.length - 1; i++) tris.push([v[0]!, v[i]!, v[i + 1]!]);
  return fromTris(tris);
}

/** A flat oval facing +z with `sides` corners; from/to (radians) cut it to a half moon. */
export function oval(w: number, h: number, sides: number, from = 0, to = Math.PI * 2): THREE.BufferGeometry {
  const full = to - from >= Math.PI * 2 - 1e-6;
  const count = full ? sides : sides + 1;
  const pts: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / sides;
    pts.push([(Math.cos(a) * w) / 2, (Math.sin(a) * h) / 2]);
  }
  return flatPoly(pts);
}

/** EI-A2 r4: a SHEET through a grid of points grid[i][j] (cloth, wings): the quads of rows j0..j1 only, so the colour bands of ONE
 *  surface are separate pieces that share its smooth normals (computed from the whole grid). It faces along (i step) x (j step);
 *  flip = the other way (a LINING is the same points flipped: back-face culling shows one or the other, never a gap). A row of
 *  equal points (a fan's centre) is fine: its slivers are dropped. 2 triangles per quad. */
export function sheet(grid: readonly (readonly THREE.Vector3[])[], j0 = 0, j1 = grid[0]!.length - 1, flip = false): THREE.BufferGeometry {
  const ni = grid.length;
  const nj = grid[0]!.length;
  const at = (i: number, j: number): THREE.Vector3 => grid[Math.min(ni - 1, Math.max(0, i))]![Math.min(nj - 1, Math.max(0, j))]!;
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  const normal = (i: number, j: number): THREE.Vector3 => {
    du.subVectors(at(i + 1, j), at(i - 1, j));
    dv.subVectors(at(i, j + 1), at(i, j - 1));
    const n = new THREE.Vector3().crossVectors(du, dv);
    // a fan centre (all points of the row equal): the normal of the next row out
    if (n.length() < 1e-9) return j + 1 < nj ? normal(i, j + 1) : n.set(0, 0, 1);
    return n.normalize().multiplyScalar(flip ? -1 : 1);
  };
  const v = (i: number, j: number): V => ({ p: grid[i]![j]!, n: normal(i, j) });
  const tris: V[][] = [];
  for (let i = 0; i < ni - 1; i++) {
    for (let j = j0; j < j1; j++) tris.push([v(i, j), v(i + 1, j), v(i + 1, j + 1)], [v(i, j), v(i + 1, j + 1), v(i, j + 1)]);
  }
  return fromTris(tris);
}

/** EI-A2: a flat ring facing +z (spectacle rims): `sides` quads between the outer and inner radius (2 triangles each). */
export function ring(rOut: number, rIn: number, sides: number): THREE.BufferGeometry {
  const n = new THREE.Vector3(0, 0, 1);
  const at = (i: number, r: number): V => {
    const a = (i / sides) * Math.PI * 2;
    return { p: new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0), n };
  };
  const tris: V[][] = [];
  for (let i = 0; i < sides; i++) tris.push([at(i, rIn), at(i, rOut), at(i + 1, rOut)], [at(i, rIn), at(i + 1, rOut), at(i + 1, rIn)]);
  return fromTris(tris);
}

/** A curved flat stroke facing +z: width w, bend (+ = a smile: the ends rise above the middle), thickness t, soft ends. */
export function curve(w: number, bend: number, t: number, segs = 4): THREE.BufferGeometry {
  const n = new THREE.Vector3(0, 0, 1);
  const at = (i: number, side: number): V => {
    const u = (i / segs) * 2 - 1;
    const half = (t / 2) * (1 - 0.45 * u * u);
    return { p: new THREE.Vector3((u * w) / 2, bend * (u * u - 0.5) + side * half, 0), n };
  };
  const tris: V[][] = [];
  for (let i = 0; i < segs; i++) tris.push([at(i, -1), at(i + 1, -1), at(i + 1, 1)], [at(i, -1), at(i + 1, 1), at(i, 1)]);
  return fromTris(tris);
}

/** A spike: a pyramid with `sides` flat faces, base centred on the origin, point up (+y). */
export function spike(w: number, h: number, d: number, sides = 4): THREE.BufferGeometry {
  const cone = new THREE.ConeGeometry(Math.SQRT1_2, h, sides, 1, true, Math.PI / sides);
  const g = cone.toNonIndexed();
  cone.dispose();
  g.scale(w, 1, d);
  g.translate(0, h / 2, 0);
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
