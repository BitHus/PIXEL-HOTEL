// RARE FINDS OF THE WATER (29 Dec 2026, shared fishFinds.ts): the merrow scale and the Drowned Star, one set of parts for the bag icon (iconBake.ts,
// --set=material) and for what the angler holds up (game/catchShow3d.ts). The star's body is also the head of its rod (toolTiers3d.ts rodTrim).
import * as THREE from 'three';
import { C, ext, sp, taper, type Part, type Ramp, type Shape } from './charmGeo.ts';

type P2 = readonly [number, number];
/** A cut stone from its outline (counter-clockwise): two sides, a ridge from every corner to the middle, no edge between them. `keep` picks the facets
 *  (a facet runs from corner i to the next one): the lit and the dark side of a star arm are two parts. */
export function cutStone(rim: readonly P2[], t: number, keep: (i: number) => boolean = () => true, mid: P2 = [0, 0]): THREE.BufferGeometry {
  const pos: number[] = [];
  rim.forEach((a, i) => {
    if (!keep(i)) return;
    const b = rim[(i + 1) % rim.length]!;
    pos.push(...a, 0, ...b, 0, ...mid, t, ...b, 0, ...a, 0, ...mid, -t);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const starRim = (r: number, n = 5, waist = 0.47): P2[] => Array.from({ length: n * 2 }, (_, i) => {
  const a = Math.PI / 2 + (i / (n * 2)) * Math.PI * 2;
  const q = i % 2 ? r * waist : r;
  return [Math.cos(a) * q, Math.sin(a) * q] as const;
});
/** One half of a cut star's facets: 'lit' = the left side of every arm, 'dark' = the right side. */
export const starGem = (r: number, t: number, side: 'lit' | 'dark'): THREE.BufferGeometry => cutStone(starRim(r), t, (i) => (i % 2 === 0) === (side === 'lit'));

/** A SCALE: broad and round at the top, drawn in to its root at the foot, and grown in rings: every ring starts at that same root. */
const fan = (r: number): [number, number][] => [
  [0, 0], ...Array.from({ length: 19 }, (_, i): [number, number] => {
    const a = -0.62 + (i / 18) * (Math.PI + 1.24);
    const wave = 1 + (i % 3 === 0 && i > 0 && i < 18 ? 0.045 : 0);
    return [Math.cos(a) * r * 0.76 * wave, (1.0 + Math.sin(a) * 0.72 * wave) * r];
  }),
];
function scale(k: Ramp): Part[] {
  const one = (x: number, y: number, z: number, s: number, rz: number): Part[] => ([[1.1, k.a ?? C.white], [0.98, k.m], [0.78, k.l], [0.52, k.a ?? C.white], [0.42, k.l]] as const)
    .map(([r, c], i) => ({ geo: ext(fan(r * s), 0.05, 0.045), c, p: [x, y, z + i * 0.055] as const, r: [0, 0, rz] as const }));
  return [
    ...one(0.12, -1.0, -0.3, 0.72, -0.85).map((q, i) => (i === 0 ? { ...q, c: k.d } : q)),
    ...one(0.05, -1.0, 0, 1.12, 0.2),
  ];
}

/** THE DROWNED STAR: a cut star of sea light, a sprig of coral grown round its foot. */
export function starParts(k: Ramp): Part[] {
  const coral = k.a ?? C.rose;
  return [
    { geo: starGem(1.14, 0.4, 'dark'), c: k.d, p: [0, 0.1, 0], r: [0, 0, 0.12], flat: true },
    { geo: starGem(1.14, 0.4, 'lit'), c: k.m, p: [0, 0.1, 0], r: [0, 0, 0.12], flat: true },
    { geo: starGem(0.56, 0.5, 'dark'), c: k.m, p: [0, 0.1, 0], r: [0, 0, 0.12], flat: true },
    { geo: starGem(0.56, 0.5, 'lit'), c: k.l, p: [0, 0.1, 0], r: [0, 0, 0.12], flat: true },
    { geo: taper([[-0.95, -0.92, 0.18, 0.13], [-0.62, -0.62, 0.36, 0.12], [-0.42, -0.28, 0.42, 0.09], [-0.52, 0.02, 0.4, 0.05]]), c: coral },
    { geo: taper([[-0.62, -0.62, 0.36, 0.11], [-0.3, -0.7, 0.42, 0.09], [-0.02, -0.56, 0.44, 0.05]]), c: coral },
    { geo: taper([[-0.76, -0.76, 0.28, 0.11], [-0.98, -0.52, 0.32, 0.08], [-1.0, -0.26, 0.3, 0.05]]), c: coral },
    { geo: sp(0.07), c: C.cream, p: [-0.52, 0.04, 0.42] }, { geo: sp(0.07), c: C.cream, p: [0.0, -0.55, 0.45] }, { geo: sp(0.07), c: C.cream, p: [-1.0, -0.24, 0.31] },
  ];
}
/** Its colours: the light of the deep, coral for the accent. */
export const STAR_RAMP: Ramp = { d: C.sky, m: C.cyan, l: C.white, a: C.rose };

export const FIND_SHAPES: Record<string, Shape> = {
  wf_scale: { pose: 'face', parts: scale },
  wf_star: { pose: 'face', parts: starParts },
};
