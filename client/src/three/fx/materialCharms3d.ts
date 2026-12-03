// MATERIAL ICON FAMILY R10 (owner 4 Dec, Book worker: "Wood flat vs Cloth 3D", gold nugget blurry): the loose materials are BAKED charms
// like the tools, ores, drinks and skills (fx/iconBake.ts, e2e/tools/icon-bake.mjs --set=material). Rules (docs/RESEARCH-PIXELLAB-PLAYBOOK.md):
// one object, 3 tones of ONE ramp (k.d / k.m / k.l) + ONE accent (k.a), light top-left, no outline, no podium, chunky parts (nothing under
// 2 px at 32 px). Pose 'stand': the bake turns the model -0.12 rad about y; world angle a: x = cos a, z = -sin a; the camera looks from -PI/4,
// so a log along z shows its cut end on the lower left and its length going up-right (the 3/4 view, never flat end-on).
import * as THREE from 'three';
import { C, ca, co, cy, ic, rb, sp, to, type Part, type Ramp, type Shape, type V3 } from './charmGeo.ts';

/** A faceted lump (icosahedron, one subdivision: more, smaller facets than the R1 nugget, so it reads crisp at 32 px, not blurry). */
const lump = (r: number): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 1);

/** WOOD: three cut logs (two below, one on top) lying along z; bark k.m, the cut face k.l with a k.d ring, one green leaf (accent). */
function wood(k: Ramp): Part[] {
  const out: Part[] = [];
  const L = 1.25;
  const R = 0.34;
  const logs: readonly [number, number, number][] = [[-0.36, -0.3, 0.06], [0.36, -0.3, -0.06], [0, 0.28, 0.12]];
  for (const [x, y, dz] of logs) {
    out.push({ geo: cy(R, R, L, 20), c: k.m, p: [x, y, dz], r: [Math.PI / 2, 0, 0] });
    out.push({ geo: cy(R - 0.06, R - 0.06, 0.04, 20), c: k.l, p: [x, y, dz + L / 2 + 0.01], r: [Math.PI / 2, 0, 0] });
    out.push({ geo: to(0.15, 0.035), c: k.d, p: [x, y, dz + L / 2 + 0.03] });
    out.push({ geo: rb(0.07, 0.07, L * 0.7, 0.03), c: k.d, p: [x - R * 0.55, y + R * 0.72, dz - 0.05] });
  }
  // the accent: a fresh twig leaf on the top log
  out.push({ geo: sp(0.17), c: k.a ?? C.green, p: [0.12, 0.66, -0.25], s: [1.5, 0.45, 0.8], r: [0, 0.7, 0.35] });
  return out;
}

/** CLOTH: a stack of three folded lengths (each fold a soft rounded front edge), tied with one twine band (accent). */
function cloth(k: Ramp): Part[] {
  const out: Part[] = [];
  const layers: readonly [number, number, string][] = [[-0.42, 0.04, k.d], [-0.08, -0.05, k.m], [0.26, 0.03, k.m]];
  for (const [y, dx, c] of layers) {
    out.push({ geo: rb(1.45, 0.3, 1.0, 0.13), c, p: [dx, y, 0] });
    out.push({ geo: ca(0.15, 1.2), c, p: [dx, y, 0.47], r: [0, 0, Math.PI / 2] });
  }
  // the top fold's lit edge and a turned-back corner
  out.push({ geo: ca(0.09, 1.15), c: k.l, p: [0.03, 0.38, 0.52], r: [0, 0, Math.PI / 2] });
  out.push({ geo: rb(0.5, 0.08, 0.5, 0.04), c: k.l, p: [-0.42, 0.44, -0.18], r: [0, 0.6, 0] });
  // twine (accent) around the stack and its knot on top
  out.push({ geo: rb(0.12, 1.12, 1.14, 0.05), c: k.a ?? C.sand, p: [0.32, -0.08, 0] });
  out.push({ geo: sp(0.12), c: k.a ?? C.sand, p: [0.32, 0.47, 0.1], s: [1.4, 0.7, 1] });
  return out;
}

/** GOLD NUGGET: three welded faceted lumps (a crisp silhouette with notches), one light glint lump; the accent = a cream glint. */
function nugget(k: Ramp): Part[] {
  return [
    // one welded lump: the parts overlap deeply so the outline is a single notched nugget, not a bunch of fruit
    { geo: ic(0.62), c: k.m, p: [-0.12, -0.08, 0], s: [1.2, 0.78, 1], r: [0.3, 0.2, 0.1], flat: true },
    { geo: ic(0.46), c: k.m, p: [0.38, -0.14, -0.1], s: [1, 0.85, 1], r: [0.9, 1.1, 0.3], flat: true },
    { geo: lump(0.34), c: k.l, p: [-0.2, 0.22, 0.12], s: [1.1, 0.7, 1], r: [1, 0.3, 0.6], flat: true },
    { geo: ic(0.3), c: k.m, p: [0.12, -0.28, 0.3], r: [0.2, 0.4, 0.9], flat: true },
    { geo: ic(0.22), c: k.d, p: [0.62, -0.32, 0.12], r: [1.2, 0.4, 0.3], flat: true },
    { geo: sp(0.07), c: k.a ?? C.white, p: [-0.3, 0.38, 0.28] },
  ];
}

/** THRONE PIECE (Bone King drop): a broken throne back: a plum frame with a velvet inset, a pointed crest, two gold finials (accent),
 *  a jagged broken foot. Turned square-on (turn 0.5) so the back panel reads like a little throne, not a box. */
function thronePiece(k: Ramp): Part[] {
  const g = k.a ?? C.amber;
  // critic R10: the back alone read as a banner; now a whole little throne (tall back, seat, one arm) with the other arm snapped off.
  return [
    { geo: rb(1.1, 1.5, 0.26, 0.1), c: k.m, p: [0, 0.35, -0.42] },
    { geo: rb(0.74, 1.05, 0.08, 0.06), c: k.l, p: [0, 0.38, -0.27] },
    { geo: co(0.4, 0.45, 4), c: k.m, p: [0, 1.3, -0.42], r: [0, Math.PI / 4, 0], s: [1, 1, 0.45] },
    { geo: sp(0.15), c: g, p: [-0.55, 1.12, -0.42] },
    { geo: sp(0.15), c: g, p: [0.55, 1.12, -0.42] },
    { geo: rb(1.15, 0.3, 0.95, 0.08), c: k.d, p: [0, -0.4, 0.05] },
    { geo: rb(1.0, 0.12, 0.8, 0.05), c: k.l, p: [0, -0.2, 0.08] },
    { geo: rb(0.22, 0.55, 0.85, 0.07), c: k.m, p: [-0.52, -0.05, 0.05] },
    { geo: rb(0.22, 0.28, 0.4, 0.06), c: k.m, p: [0.52, -0.2, -0.2], r: [0, 0, 0.25] },
    { geo: rb(0.2, 0.4, 0.2, 0.05), c: k.d, p: [-0.45, -0.75, 0.4] },
    { geo: rb(0.2, 0.25, 0.2, 0.05), c: k.d, p: [0.45, -0.68, 0.4], r: [0, 0, -0.3] },
  ];
}

/** SLIME CROWN: a jelly band with five points, a lime ball on each tip, two drips down the front, one amber gem (accent). */
function slimeCrown(k: Ramp): Part[] {
  const out: Part[] = [
    { geo: cy(0.68, 0.62, 0.5, 32), c: k.m, p: [0, -0.3, 0] },
    { geo: cy(0.6, 0.6, 0.02, 32), c: k.d, p: [0, -0.04, 0] },
    { geo: to(0.66, 0.07), c: k.d, p: [0, -0.54, 0], r: [Math.PI / 2, 0, 0] },
    { geo: to(0.6, 0.06), c: k.l, p: [0, -0.06, 0], r: [Math.PI / 2, 0, 0] },
  ];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 4 + 0.12 + (i * Math.PI * 2) / 5;
    const p = (r: number, y: number): V3 => [r * Math.cos(a), y, -r * Math.sin(a)];
    // critic R10: sharp 4-sided spikes (round cones + big balls read as a cactus), a small tip bead only
    out.push({ geo: co(0.22, 0.7, 4), c: i % 2 ? k.l : k.m, p: p(0.56, 0.3), r: [0, a, 0] });
    out.push({ geo: sp(0.08), c: k.l, p: p(0.56, 0.68) });
  }
  const front = -Math.PI / 4 + 0.12;
  const at = (r: number, y: number, da = 0): V3 => [r * Math.cos(front + da), y, -r * Math.sin(front + da)];
  out.push({ geo: ca(0.07, 0.18), c: k.m, p: at(0.66, -0.58, 0.55) }, { geo: sp(0.09), c: k.m, p: at(0.66, -0.72, 0.55) });
  out.push({ geo: sp(0.17), c: k.a ?? C.amber, p: at(0.68, -0.3), s: [0.55, 1, 1], r: [0, front, 0] });
  out.push({ geo: sp(0.07), c: k.l, p: at(0.66, -0.12, -0.5) });
  return out;
}

/** Ore v2 (R10): a slate-family rock (k.d), metal lumps k.m / k.l, and ONE accent lump (copper: verdigris, coal: an ember). */
function oreRock(k: Ramp): Part[] {
  const out: Part[] = [{ geo: ic(0.8), c: k.d, s: [1.15, 0.8, 1], flat: true }];
  const bits: V3[] = [[0.35, 0.42, 0.25], [-0.3, 0.38, 0.32], [0.05, 0.5, -0.2], [0.55, 0.05, 0.45], [-0.05, 0.1, 0.72]];
  for (const [i, p] of bits.entries()) out.push({ geo: ic(i % 2 ? 0.22 : 0.27), c: i % 2 ? k.l : k.m, p, r: [i, i * 2, 0], flat: true });
  if (k.a) out.push({ geo: ic(0.17), c: k.a, p: [-0.55, -0.05, 0.4], r: [1, 0.5, 0], flat: true });
  return out;
}

/** COAL v2: a heap of dark lumps (night, slate faces; never black: playbook rule 4) with one small ember (accent). */
function coalHeap(k: Ramp): Part[] {
  return [
    { geo: ic(0.55), c: k.m, p: [-0.35, -0.2, 0.1], r: [0.2, 0.3, 0], flat: true },
    { geo: ic(0.5), c: k.d, p: [0.42, -0.25, -0.1], r: [0.8, 0.1, 0.4], flat: true },
    { geo: ic(0.48), c: k.m, p: [0.05, 0.3, -0.05], r: [0.5, 1.2, 0.2], flat: true },
    { geo: ic(0.22), c: k.l, p: [-0.1, 0.66, 0.15], r: [1, 0.5, 0], flat: true },
    // ICONS R11 (coal caught no light): two more lit chips on the upper-left faces, so the heap reads as glossy coal, not a dark blob
    { geo: ic(0.18), c: k.l, p: [-0.62, 0.12, 0.3], r: [0.3, 1.1, 0], flat: true },
    { geo: ic(0.15), c: k.l, p: [0.3, 0.42, 0.32], r: [0.9, 0.2, 0.5], flat: true },
    { geo: ic(0.16), c: k.a ?? C.orange, p: [0.1, -0.18, 0.55], r: [0.4, 0.9, 0], flat: true },
  ];
}

/** The top part of a sphere (0 .. frac of the half from the pole): a cap that sits on a bigger ball (turnip shoulder, gel dome). */
const cap = (r: number, frac: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, (Math.PI / 2) * frac);

/** ICONS R12 TURNIP (the old spiky pixel icon): a round cream bulb with a purple shoulder cap (k.m) and a plum rim (k.d), a pointed
 *  taproot, three fat green leaves (accent) fanning up from a short stem. */
function turnip(k: Ramp): Part[] {
  const leaf = k.a ?? C.green;
  return [
    { geo: sp(0.62), c: k.l, p: [0, -0.18, 0], s: [1, 0.92, 1] },
    { geo: cap(0.64, 0.72), c: k.m, p: [0, -0.16, 0], s: [1, 0.92, 1] },
    { geo: to(0.5, 0.05), c: k.d, p: [0, 0.18, 0], r: [Math.PI / 2, 0, 0] },
    { geo: co(0.16, 0.42, 12), c: k.l, p: [0.04, -0.9, 0], r: [Math.PI, 0, 0.15] },
    { geo: cy(0.09, 0.13, 0.18, 10), c: k.d, p: [0, 0.48, 0] },
    { geo: sp(0.24), c: leaf, p: [-0.3, 0.82, 0.02], s: [0.55, 1.35, 0.32], r: [0, 0.2, 0.55] },
    { geo: sp(0.26), c: leaf, p: [0.02, 0.92, -0.04], s: [0.55, 1.45, 0.32], r: [0, -0.3, 0] },
    { geo: sp(0.24), c: leaf, p: [0.32, 0.8, 0.04], s: [0.55, 1.35, 0.32], r: [0, -0.2, -0.55] },
  ];
}

/** ICONS R12 POTATO: one knobbly oval (three welded lumps, k.m), dark eyes (k.d), a lit top-left patch (k.l), one tiny sprout (accent). */
function potato(k: Ramp): Part[] {
  return [
    { geo: sp(0.6), c: k.m, p: [0, -0.05, 0], s: [1.4, 0.82, 1] },
    { geo: sp(0.38), c: k.m, p: [0.5, 0.0, 0.1], s: [1, 0.85, 1] },
    { geo: sp(0.36), c: k.m, p: [-0.5, -0.1, -0.05], s: [1, 0.85, 1] },
    { geo: sp(0.3), c: k.l, p: [-0.28, 0.24, 0.14], s: [1.3, 0.45, 0.9] },
    ...([[0.25, 0.12, 0.5], [-0.15, -0.12, 0.55], [0.62, -0.08, 0.4], [-0.6, 0.05, 0.3]] as const).map(([x, y, z]): Part => ({ geo: sp(0.065), c: k.d, p: [x, y, z], s: [1, 0.7, 0.5] })),
    { geo: cy(0.04, 0.05, 0.2, 8), c: k.a ?? C.lime, p: [0.28, 0.48, 0.1], r: [0, 0, -0.4] },
    { geo: sp(0.08), c: k.a ?? C.lime, p: [0.34, 0.6, 0.1], s: [1.4, 0.6, 1] },
  ];
}

/** ICONS R12 SLIME GEL: a wobbly jelly drop (dome + a curled tip, k.m), a darker foot puddle (k.d), two lime bubbles (k.l), one white
 *  shine (accent): the jelly read as a spiky crystal in the old pixel icon. */
function slimeGel(k: Ramp): Part[] {
  return [
    { geo: cy(0.66, 0.7, 0.12, 28), c: k.d, p: [0, -0.7, 0] },
    { geo: cap(0.62, 1), c: k.m, p: [0, -0.66, 0], s: [1, 1.25, 1] },
    { geo: sp(0.36), c: k.m, p: [0.03, 0.12, 0] },
    { geo: co(0.22, 0.5, 16), c: k.m, p: [0.14, 0.58, 0], r: [0, 0, -0.5] },
    { geo: sp(0.14), c: k.l, p: [0.3, -0.32, 0.48] },
    { geo: sp(0.1), c: k.l, p: [-0.3, -0.5, 0.45] },
    { geo: sp(0.16), c: k.a ?? C.white, p: [-0.24, 0.02, 0.4], s: [1.3, 0.8, 0.6], r: [0, 0, 0.5] },
  ];
}

export const MATERIAL_SHAPES: Record<string, Shape> = {
  mt_turnip: { pose: 'stand', parts: turnip },
  mt_potato: { pose: 'stand', parts: potato },
  mt_slime_gel: { pose: 'stand', parts: slimeGel },
  mt_wood: { pose: 'stand', parts: wood },
  mt_cloth: { pose: 'stand', parts: cloth },
  mt_nugget: { pose: 'stand', parts: nugget },
  mt_throne_piece: { pose: 'stand', turn: 0.5, parts: thronePiece },
  mt_slime_crown: { pose: 'stand', parts: slimeCrown },
  mt_ore: { pose: 'stand', parts: oreRock },
  mt_coal: { pose: 'stand', parts: coalHeap },
};
