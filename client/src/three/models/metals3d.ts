// METAL BARS AND ORE CHUNKS (24 Dec, owner's sheet Desktop/Bladen/baren.png; the owner after it: no logos or marks on the bars). Six tiers that
// differ by colour, finish and a subtle shape only: copper hand beaten, iron plain and blunt, silver with a crowned top, gold full and soft
// edged, cobalt cut in wide facets, mithril low and sleek. One geometry with vertex colours per piece, no glow. Floor y = 0, the bar lies
// along x. Used by the ground drops (fx/dropShapes.ts), the smith's counter and the ore sampler. Draws only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { orePile } from '../mine/mineRocks.ts';
import { chip } from '../mobs/miteStone.ts';

export const METAL_IDS = ['copper', 'iron', 'silver', 'gold', 'cobalt', 'mithril'] as const;
export type MetalId = (typeof METAL_IDS)[number];

interface MetalLook {
  /** Dark, base, light: read off the sheet. */
  tones: readonly [string, string, string];
  rough: number;
  /** Foot length and depth, height. */
  size: readonly [number, number, number];
  /** How much smaller the top is, the cut of the four corners, the bevel round the top. */
  slope: number;
  cut: number;
  bevel: number;
  crown?: true;
  beaten?: true;
}
export const METAL_LOOKS: Readonly<Record<MetalId, MetalLook>> = {
  copper: { tones: ['#7a3418', '#bd5e32', '#eda77a'], rough: 0.5, size: [0.36, 0.21, 0.125], slope: 0.05, cut: 0.018, bevel: 0.012, beaten: true },
  iron: { tones: ['#3a3b46', '#636571', '#a2a5b0'], rough: 0.72, size: [0.36, 0.22, 0.13], slope: 0.045, cut: 0.012, bevel: 0.008 },
  silver: { tones: ['#7d8794', '#b9c1cb', '#f6f8fa'], rough: 0.32, size: [0.36, 0.21, 0.115], slope: 0.05, cut: 0.02, bevel: 0.012, crown: true },
  gold: { tones: ['#b8740f', '#f0b62e', '#ffe999'], rough: 0.34, size: [0.36, 0.22, 0.135], slope: 0.045, cut: 0.03, bevel: 0.02 },
  cobalt: { tones: ['#142a86', '#2a4fcb', '#7f9ff5'], rough: 0.36, size: [0.37, 0.22, 0.13], slope: 0.05, cut: 0.05, bevel: 0.034 },
  mithril: { tones: ['#6a9da6', '#a6d2d7', '#eefafa'], rough: 0.28, size: [0.38, 0.2, 0.1], slope: 0.055, cut: 0.024, bevel: 0.012 },
};

type P = readonly [number, number, number];

/** Triangles (turned to look away from `core`) with one shade each: -1 dark, 0 base, 1 light. */
function paint(tris: readonly { p: readonly [P, P, P]; s: number }[], tones: MetalLook['tones'], core: P): THREE.BufferGeometry {
  const pos = new Float32Array(tris.length * 9);
  const col = new Float32Array(tris.length * 9);
  const [dark, base, light] = tones.map((t) => new THREE.Color(t)) as [THREE.Color, THREE.Color, THREE.Color];
  const [a, b, c, n, k] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()];
  const middle = new THREE.Vector3(...core);
  tris.forEach(({ p, s }, i) => {
    a.set(...p[0]); b.set(...p[1]); c.set(...p[2]);
    n.copy(b).sub(a).cross(c.clone().sub(a));
    const out = n.dot(a.clone().add(b).add(c).divideScalar(3).sub(middle)) >= 0 ? [a, b, c] : [a, c, b];
    k.copy(base).lerp(s < 0 ? dark : light, Math.min(1, Math.abs(s)));
    out.forEach((v, j) => {
      v.toArray(pos, i * 9 + j * 3);
      k.toArray(col, i * 9 + j * 3);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** A rectangle with cut corners, seen from above; `n` pieces along each long side and half as many along each short one. */
function ring(l: number, d: number, cut: number, y: number, n: number): P[] {
  const [x, z] = [l / 2, d / 2];
  const c = Math.min(cut, x * 0.8, z * 0.8);
  const corners: [number, number][] = [[-x + c, z], [x - c, z], [x, z - c], [x, -z + c], [x - c, -z], [-x + c, -z], [-x, -z + c], [-x, z - c]];
  return corners.flatMap(([px, pz], i) => {
    const [qx, qz] = corners[(i + 1) % 8]!;
    const m = i % 2 ? 1 : i % 4 === 0 ? n : Math.max(1, Math.round(n / 2));
    return Array.from({ length: m }, (_, j): P => [px + ((qx - px) * j) / m, y, pz + ((qz - pz) * j) / m]);
  });
}

function buildBar(k: MetalLook): THREE.BufferGeometry {
  const [l, d, h] = k.size;
  const n = k.beaten ? 4 : 1;
  const at = (f: number, y: number, cut = k.cut): P[] => ring(l - f * 2, d - f * 2, cut, y, n);
  const top = h - k.bevel * 0.6;
  // Each ring and the shade of the band under it: a soft foot, the side, the worn pale edge.
  const bands: { r: P[]; s: number }[] = [{ r: at(0.006, 0), s: 0 }, { r: at(0, 0.012), s: -0.55 }];
  if (k.beaten) bands.push({ r: at(k.slope * 0.5, top * 0.52), s: -0.12 });
  bands.push({ r: at(k.slope, top), s: -0.12 }, { r: at(k.slope + k.bevel, h), s: 0.62 });
  if (k.beaten) bands.push({ r: at(k.slope + k.bevel + 0.03, h), s: 0.1 });
  if (k.crown) bands.push({ r: at(k.slope + k.bevel + 0.026, h + 0.012, 0.008), s: 0.34 });
  let id = 0;
  // Beaten by hand: the points between the edges move a little and every patch has its own tone.
  if (k.beaten) for (const i of [2, 5]) bands[i]!.r = bands[i]!.r.map(([x, y, z]): P => [x * (1 + chip(++id, 5) * 0.035), y + chip(id, 6) * 0.007, z * (1 + chip(id, 7) * 0.045)]);
  const tris: { p: [P, P, P]; s: number }[] = [];
  for (let b = 1; b < bands.length; b++) {
    const [lo, hi] = [bands[b - 1]!.r, bands[b]!.r];
    lo.forEach((p, i) => {
      const j = (i + 1) % lo.length;
      // Light from the top left: the left and front sides a touch lighter, the cut corners catch it.
      const side = (p[0] + lo[j]![0]) / l < -0.8 ? 0.12 : (p[2] + lo[j]![2]) / d < -0.8 ? -0.12 : 0;
      const corner = Math.abs(p[0] - lo[j]![0]) > 1e-6 && Math.abs(p[2] - lo[j]![2]) > 1e-6 ? 0.16 : 0;
      const s = bands[b]!.s + side + corner + (k.beaten ? chip(++id, 11) * 0.24 : 0);
      tris.push({ p: [p, lo[j]!, hi[j]!], s }, { p: [p, hi[j]!, hi[i]!], s });
    });
  }
  const last = bands[bands.length - 1]!.r;
  const mid: P = [0, last[0]![1], 0];
  last.forEach((p, i) => tris.push({ p: [mid, p, last[(i + 1) % last.length]!], s: 0.2 + (k.beaten ? chip(++id, 11) * 0.2 : 0) }));
  return paint(tris, k.tones, [0, h * 0.4, 0]);
}

const geos = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = geos.get(key);
  if (!g) geos.set(key, (g = make()));
  return g;
};

/** One bar, about 0.36 long. Shared: never dispose it. */
export const barGeometry = (id: MetalId): THREE.BufferGeometry => once(`bar ${id}`, () => buildBar(METAL_LOOKS[id]));

/** Three bars: two side by side and one across the seam. */
export const barStackGeometry = (id: MetalId): THREE.BufferGeometry => once(`stack ${id}`, () => {
  const one = barGeometry(id);
  const [, d, h] = METAL_LOOKS[id].size;
  const up = h + (METAL_LOOKS[id].crown ? 0.012 : 0);
  const g = mergeGeometries([one.clone().translate(0, 0, d * 0.52), one.clone().translate(0.012, 0, -d * 0.52), one.clone().rotateY(0.12).translate(-0.006, up, 0)]);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
});

/** A lump of ore with two crumbs beside it, about 0.36 wide. */
export const oreGeometry = (id: MetalId): THREE.BufferGeometry => once(`ore ${id}`, () => {
  const k = 1 / 400; // sheet pixels to a thing you can hold
  const parts = orePile(id).map((p) => {
    const m: P = [0, 0, 0];
    // The stones come wound counter-clockwise from outside; only the shade is ours.
    const g = paint(p.tris.map((t, i) => ({ p: t.map((v) => v.map((q) => q * k)) as unknown as [P, P, P], s: (p.shade[i]![0]! + p.shade[i]![1]! + p.shade[i]![2]!) / 3 })), METAL_LOOKS[id].tones, p.middle ? (p.middle.map((q) => q * k) as unknown as P) : m);
    return g;
  });
  const g = mergeGeometries(parts);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
});

const mats = new Map<MetalId, THREE.MeshStandardMaterial>();
/** The metal's own finish: beaten copper and iron dull, silver and mithril smooth. No glow. */
export function metalMaterial(id: MetalId): THREE.MeshStandardMaterial {
  let m = mats.get(id);
  if (!m) mats.set(id, (m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: METAL_LOOKS[id].rough, metalness: 0.12 })));
  return m;
}

/** The metal and form of an item id ('gold_bar' = a bar of gold), or null. */
export function metalItem(id: string): { metal: MetalId; form: 'bar' | 'ore' } | null {
  const m = /^(\w+)_(bar|ore)$/.exec(id);
  return m && (METAL_IDS as readonly string[]).includes(m[1]!) ? { metal: m[1] as MetalId, form: m[2] as 'bar' | 'ore' } : null;
}
