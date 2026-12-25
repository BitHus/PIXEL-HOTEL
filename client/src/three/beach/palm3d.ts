// SOUTH BEACH, the palm (25 Dec, sheet winterpalm-v2): a stout ringed trunk in one bend under eight fat leaves; in winter each leaf carries its own
// thick cap of snow and stays green round it. Built in code, not in Blender: trunk and leaf are one curve swept with a formula, and the snow is the
// same formula a little higher, so it always lies on its leaf. Vertex-coloured, baked with the shore (beachScene3d.ts).
import * as THREE from 'three';

const TRUNK = { h: 2.06, sides: 10, rings: 7, foot: 0.37, top: 0.17 } as const;
/** Two storeys of leaves: how many, how long and wide, how steeply they leave the heart and how far they bend over. */
const STOREYS = [
  { n: 5, turn: 0.31, long: 1.72, wide: 0.42, rise: 0.7, bend: 2.55, y: 0 },
  { n: 3, turn: 0.95, long: 1.42, wide: 0.38, rise: 1.12, bend: 2.35, y: 0.08 },
] as const;
type Storey = (typeof STOREYS)[number];

const C = (h: string): THREE.Color => new THREE.Color(h);
const LEAF = { top: C('#5aac35'), side: C('#4a9a2f'), root: C('#35762a'), under: C('#5fa53f') };
const BARK = { light: C('#bd7a4e'), dark: C('#b06e46'), groove: C('#855033') };
const SNOW = { top: C('#f4f7fb'), edge: C('#cfd9e8') };
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });

/** A grid of points as a smooth sheet, coloured by point. `flip` turns it inside out. */
function sheet(rows: number, cols: number, at: (i: number, j: number) => THREE.Vector3, tint: (i: number, j: number) => THREE.Color, flip = false): THREE.Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    pos.push(...at(i, j).toArray());
    col.push(...tint(i, j).toArray());
    if (i === rows || j === cols) continue;
    const [a, b, c, d] = [i * (cols + 1) + j, i * (cols + 1) + j + 1, (i + 1) * (cols + 1) + j, (i + 1) * (cols + 1) + j + 1];
    idx.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, paint);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** The trunk's heart line: it leaves the sand at a slant and stands up under the crown. */
const stem = (t: number): THREE.Vector3 => new THREE.Vector3(0.36 * Math.sin(t * Math.PI * 0.5) + 0.06 * Math.sin(t * Math.PI), t * TRUNK.h, 0.1 * Math.sin(t * Math.PI));

/** A point of a leaf in its own frame (x out, y up, z across): u from heart to tip, v from edge to edge, `up` off the surface. */
function leafPoint(s: Storey, u: number, v: number, up = 0): THREE.Vector3 {
  const STEPS = 12;
  let [x, y] = [0, 0];
  const lean = (k: number): number => s.rise - s.bend * k ** 1.15;
  for (let i = 0; i < STEPS; i++) {
    const a = lean(((i + 0.5) / STEPS) * u);
    x += (Math.cos(a) * s.long * u) / STEPS;
    y += (Math.sin(a) * s.long * u) / STEPS;
  }
  const a = lean(u);
  const w = s.wide * Math.max(0, Math.sin(Math.PI * (0.1 + 0.9 * u ** 0.8))) ** 0.8;
  const drop = up - 0.44 * w * Math.abs(v) ** 1.5; // the two halves hang from the rib
  return new THREE.Vector3(x - Math.sin(a) * drop, y + Math.cos(a) * drop, v * w);
}

function leaf(g: THREE.Object3D, s: Storey, snow: boolean, seed: number): void {
  const N = 8;
  const mix = new THREE.Color();
  const shadeAt = (u: number, v: number): THREE.Color => mix.copy(LEAF.top).lerp(LEAF.side, Math.abs(v)).lerp(LEAF.root, Math.max(0, 1 - u * 3.2) * 0.85);
  for (const side of [-1, 1]) g.add(sheet(N, 2, (i, j) => leafPoint(s, i / N, (side * j) / 2), (i, j) => shadeAt(i / N, j / 2), side < 0)); // a crease on the rib
  // The belly: from edge to edge, thick in the middle.
  g.add(sheet(N, 2, (i, j) => leafPoint(s, i / N, j - 1, j === 1 ? -0.3 * Math.sin(Math.PI * Math.min(1, 0.12 + i / N)) - 0.02 : 0), () => LEAF.under, true));
  if (!snow) return;
  const M = 11;
  const V = [-1, -0.78, 0, 0.78, 1] as const;
  g.add(sheet(M, 4, (i, j) => {
    const t = i / M;
    const round = Math.sqrt(Math.max(0, 1 - t ** 5)); // the cap ends in a round lip
    const wave = 0.72 + 0.14 * Math.sin(t * 11 + seed + (V[j]! < 0 ? 0 : 2.4));
    const edge = j === 0 || j === 4 || i === M;
    return leafPoint(s, 0.05 + t * 0.62, V[j]! * wave * round, edge ? -0.015 : 0.09);
  }, (i, j) => (j === 0 || j === 4 || i === M ? SNOW.edge : SNOW.top)));
}

/** Where a palm's leaves are (x, y, z of the heart and how far they reach): the shore's own snowfall leaves them alone (beachScene3d.ts snowTops). */
export interface PalmCrown { x: number; y: number; z: number; r: number }

/** One palm, 3 high at size 1, its foot at (x, y, z). */
export function palm(p: THREE.Object3D, x: number, y: number, z: number, s: number, yaw: number, snow: boolean): PalmCrown {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  g.scale.setScalar(s);
  p.add(g);
  // Each ring is wider at its foot than the one below ends: a ledge with a dark groove under it.
  const { rings, sides } = TRUNK;
  g.add(sheet(rings * 2, sides, (i, j) => {
    const [k, end] = [Math.floor(i / 2), i % 2];
    const t = i === rings * 2 ? 1 : (k + end * 0.94) / rings;
    const r = (TRUNK.top + (TRUNK.foot - TRUNK.top) * (1 - t) ** 1.25) * (end ? 0.95 : 1.07);
    const a = (j / sides) * Math.PI * 2;
    const at = stem(t);
    if (i === 0) at.y = -0.12; // stands in the sand
    return new THREE.Vector3(at.x + Math.cos(a) * r, at.y - Math.cos(a) * r * 0.22 * Math.sin(t * Math.PI), at.z + Math.sin(a) * r);
  }, (i) => (i % 2 ? BARK.groove : i % 4 ? BARK.dark : BARK.light), true));
  const heart = stem(1);
  for (const [n, st] of STOREYS.entries()) for (let i = 0; i < st.n; i++) {
    const f = new THREE.Group();
    f.position.set(heart.x, heart.y + st.y, heart.z);
    f.rotation.y = st.turn + (i / st.n) * Math.PI * 2;
    g.add(f);
    leaf(f, st, snow, i * 1.7 + n * 3);
  }
  g.updateWorldMatrix(true, false);
  const c = g.localToWorld(heart.clone());
  return { x: c.x, y: c.y, z: c.z, r: 1.6 * s };
}
