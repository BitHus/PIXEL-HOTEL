// THE BACK PIECES (docs/PLAN-MORE-ITEMS-10DEC.md MI-6 and later), one builder per clothing id (slots.ts spreads BACK_PIECES into its table).
// REMADE 24 DEC for doll D. The head is deep (it hangs 0.135 over the back) and starts at y 0.36: a load that rises straight up from the back
// runs through it. So every load HANGS UNDER the head against the back, on straps that lie on the chest and go over the shoulders, and it shows
// by SPREADING past the arms, or by things that lean out beside the head or stand behind it (z under -0.34). clothesFit.test.ts measures it.
// Rank ladder (rarityFx.ts): common none; rare one SHEEN accent and
// 0.1 outside the plain doll; ultra rare 2 to 4 glints, a part with its own motion (the wing bones: pose3d.ts wingPose) and 0.2 out.
// Colours are the piece's fixed icon colours (a, b). Pure geometry + placement, inside the one baked doll mesh (no new draw call).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BoneName } from '../rig3d.ts';
import { WING_LOW, WING_WRIST, type BlockyBuilder } from './builder.ts';
import { blade, button, feather, ringAt, ringPoint, shell, type Ring } from './clothKit.ts';
import { bodyRings, cape, clasp } from './garments.ts';
import { solid } from './headWrap.ts';
import { glintGeo } from './rarityFx.ts';
import { oval } from './shapes.ts';
import { plateGeo } from './wings.ts';

type F = BlockyBuilder;
type Piece = (f: F, a: PaletteName, b: PaletteName) => void;
type Pt = readonly [number, number];
const SIDES = [['L', -1], ['R', 1]] as const;
const PI = Math.PI;

/** The back of a thick top (chest bone space): a load starts here. */
const backZ = (f: F): number => -(f.P.torsoD / 2) - 0.012;
/** A leather ribbon along points with their outward normals: its face and its two edges (6 triangles a step). */
export function ribbon(f: F, c: PaletteName, pts: readonly (readonly [THREE.Vector3, THREE.Vector3])[], w: number, t = 0.022): void {
  const pos: number[] = [];
  const rows = pts.map(([p, n], i) => {
    const d = new THREE.Vector3().subVectors(pts[Math.min(pts.length - 1, i + 1)]![0], pts[Math.max(0, i - 1)]![0]);
    const side = d.cross(n).normalize().multiplyScalar(w / 2);
    const low = p.clone().addScaledVector(n, -t);
    return [low.clone().add(side), p.clone().add(side), p.clone().sub(side), low.clone().sub(side)];
  });
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < 3; k++) {
    const [a, b, d, e] = [rows[i]![k]!, rows[i]![k + 1]!, rows[i + 1]![k]!, rows[i + 1]![k + 1]!];
    for (const v of [a, d, e, a, e, b]) pos.push(...v.toArray());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  f.add('chest', g, c, 0, 0, 0);
}
/** A spot on the front of the chest just over any shirt, and its normal. */
function onChest(f: F, x: number, y: number): [THREE.Vector3, THREE.Vector3] {
  const r = ringAt(bodyRings(f, { grow: 0.036, low: -0.03 }), y);
  const t = (q: number): number => r.rz * (1 - Math.min(0.98, Math.abs(q) / r.rx) ** (1 / 0.62 / 0.5) ) ** 0.31;
  const n = new THREE.Vector3(t(x - 0.02) - t(x + 0.02), 0, 0.04).normalize();
  return [new THREE.Vector3(x, y, t(x)), n];
}
/** The two straps of a pack: from under the arm up the chest, over the shoulder, down to the pack. */
export function straps(f: F, c: PaletteName = 'walnut', x = 0.125): void {
  const h = f.P.torsoH;
  for (const [, sx] of SIDES) {
    const up = new THREE.Vector3(0, 1, 0.35).normalize();
    ribbon(f, c, [onChest(f, sx * (x + 0.035), 0.03), onChest(f, sx * x, h * 0.45), onChest(f, sx * x, h - 0.075), [new THREE.Vector3(sx * x, h - 0.004, 0.07), up], [new THREE.Vector3(sx * x, h - 0.02, -0.13), new THREE.Vector3(0, 0.6, -0.8)]], 0.055);
  }
}
/** One strap slung across the chest, from the shoulder on side `sx` to the other hip. */
export function crossStrap(f: F, c: PaletteName, sx: 1 | -1): void {
  const h = f.P.torsoH;
  const at = (k: number): [THREE.Vector3, THREE.Vector3] => onChest(f, sx * (0.14 - 0.32 * k), h - 0.05 - (h - 0.06) * k);
  ribbon(f, c, [[new THREE.Vector3(sx * 0.15, h - 0.006, -0.05), new THREE.Vector3(0, 1, 0)], at(0), at(0.35), at(0.7), at(1)], 0.06);
  // and round the hip to the load behind
  const low = ringAt(bodyRings(f, { grow: 0.036, low: -0.03 }), 0.02);
  const round = (k: number): [THREE.Vector3, THREE.Vector3] => [ringPoint(low, -sx * k), new THREE.Vector3(-sx * Math.sin(k), 0, Math.cos(k))];
  ribbon(f, c, [at(1), round(1.0), round(1.6), round(2.2), round(2.75)], 0.055);
}
/** A round thing lying along x (a roll, a keg): rings from its left end to its right end as [x, radius, shade]. */
function lying(f: F, rings: readonly (readonly [number, number, number?])[], paint: Parameters<typeof shell>[3], y: number, z: number, o: Parameters<typeof shell>[4] = {}): void {
  // a shell runs from top to bottom: turned a quarter, its top is the +x end
  shell(f, 'chest', [...rings].reverse().map(([x, r, sh]): Ring => ({ y: x, rx: r, rz: r, e: 1, sh })), paint, { cols: 10, ...o, at: [0, y, z], o: { rz: -PI / 2 } });
}

// ---------- wings (ultra rare) on the wing bones ----------
interface Plate {
  bone: 1 | 2 | 3;
  z: number;
  outline: readonly Pt[];
  mid: Pt;
  /** Field colour per outline edge. */
  tones: readonly PaletteName[];
  thick: [number, number, number];
}
const ORIGIN: Record<1 | 2 | 3, Pt> = { 1: [0, 0], 2: WING_WRIST, 3: WING_LOW };

/** Builds the plates of one pair of wings (right wing coordinates in the root plane; the left is mirrored) plus the ribs / finger
 *  bones (`ribs`: from -> to in root-plane points, on a bone) and the glints (2 a pair). */
function buildWingPair(f: F, plates: readonly Plate[], margin: PaletteName, ribs: readonly (readonly [1 | 2 | 3, Pt, Pt, PaletteName, number])[], glints: readonly (readonly [Pt, PaletteName])[], raise = 0): void {
  // raise (radians): the bag PICTURE spreads the upper plates up and the lower one down (pinned open), so the pair fills a square
  const turn = (p: Pt, a: number): Pt => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
  const pose = (bone: 1 | 2 | 3, p: Pt): Pt => turn(p, bone === 3 ? -raise * 0.6 : raise);
  for (const [S, sx] of SIDES) {
    const bones: Record<1 | 2 | 3, BoneName> = { 1: `wing${S}`, 2: `wing${S}2`, 3: `wing${S}3` };
    for (const pl of plates) {
      const o = ORIGIN[pl.bone];
      const loc = (q: Pt): Pt => {
        const p = pose(pl.bone, q);
        return [(p[0] - o[0]) * sx, p[1] - o[1]];
      };
      const [edge, rise, top] = pl.thick;
      const g = plateGeo({ outline: pl.outline.map(loc), mid: loc(pl.mid), edge, rise, top, inset: 0.22 });
      f.add(bones[pl.bone], g.margin, margin, 0, 0, pl.z);
      g.field.forEach((fg, i) => f.add(bones[pl.bone], fg, pl.tones[i % pl.tones.length]!, 0, 0, pl.z));
    }
    for (const [bone, q0, q1, color, w] of ribs) {
      const p0 = pose(bone, q0);
      const p1 = pose(bone, q1);
      const o = ORIGIN[bone];
      const x0 = (p0[0] - o[0]) * sx;
      const y0 = p0[1] - o[1];
      const x1 = (p1[0] - o[0]) * sx;
      const y1 = p1[1] - o[1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      // a box along +y turned onto the rib (rz turns +y toward -x)
      f.box(bones[bone], w, len, w, color, (x0 + x1) / 2, (y0 + y1) / 2, 0, { s: 0, rz: -Math.atan2(x1 - x0, y1 - y0) });
    }
    // one glint a side of each pair entry: [-x side, +x side] alternate so a pair has glints.length in all
    const [g0, color] = glints[sx < 0 ? 0 : 1]!;
    const at = pose(1, g0);
    f.add(bones[1], glintGeo(0.05, 50 + (sx < 0 ? 0 : 1)), color, at[0] * sx, at[1], 0.06, { kind: 'spark' });
  }
}

/** A pointed leaf outline from base to tip, half width w (8 points, star shaped from its middle). */
function leaf(base: Pt, tip: Pt, w: number): { outline: Pt[]; mid: Pt } {
  const dx = tip[0] - base[0];
  const dy = tip[1] - base[1];
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const at = (t: number, s: number): Pt => [base[0] + dx * t - uy * s, base[1] + dy * t + ux * s];
  const outline: Pt[] = [at(0, 0), at(0.22, -w * 0.8), at(0.5, -w), at(0.78, -w * 0.62), at(1, 0), at(0.78, w * 0.62), at(0.5, w), at(0.22, w * 0.8)];
  return { outline, mid: at(0.48, 0) };
}

/** A weave: light and dark cells in turn. */
const weave = (i: number, j: number): number => ((i + j) % 2 ? 1 : 0.82);

export const BACK_PIECES: Record<string, Piece> = {
  // common (oak + forest): a leather pack with a lid, two buckled tongues and side pockets, a fat bedroll strapped across its top, wider than the arms
  bedroll_pack: (f, a, b) => {
    const z = backZ(f) - 0.095;
    f.box('chest', 0.38, 0.27, 0.19, a, 0, 0.09, z, { r: 0.06, s: 2 });
    f.box('chest', 0.405, 0.11, 0.215, 'walnut', 0, 0.2, z - 0.004, { r: 0.05, s: 1 });
    for (const [, sx] of SIDES) {
      f.box('chest', 0.05, 0.13, 0.02, 'walnut', sx * 0.1, 0.1, z - 0.105, { s: 0 });
      f.box('chest', 0.042, 0.036, 0.02, 'gold', sx * 0.1, 0.075, z - 0.114, { s: 0, kind: 'metal' });
      f.box('chest', 0.09, 0.15, 0.13, a, sx * 0.215, 0.05, z, { r: 0.035, s: 1 });
    }
    const ry = 0.295;
    const rz = z - 0.03;
    lying(f, [[-0.46, 0.02, 0.7], [-0.455, 0.055], [-0.44, 0.078], [0.44, 0.078], [0.455, 0.055], [0.46, 0.02, 0.7]], (_i, j) => (j === 0 || j === 4 ? 'cream' : b), ry, rz);
    for (const [, sx] of SIDES) lying(f, [[sx * 0.2 - 0.025, 0.07, 0.6], [sx * 0.2 - 0.022, 0.087], [sx * 0.2 + 0.022, 0.087], [sx * 0.2 + 0.025, 0.07, 0.6]], 'walnut', ry, rz);
    straps(f);
  },
  // common (sand + green): a woven basket with a rolled rim on the back, young plants leaning out of it on both sides of the head, a turnip
  seed_basket: (f, a, b) => {
    const z = backZ(f) - 0.135;
    const q = (y: number, rx: number, rz: number, sh = 1): Ring => ({ y, rx, rz, z, e: 0.72, sh });
    shell(f, 'chest', [q(0.32, 0.235, 0.15), q(0.22, 0.225, 0.143), q(0.13, 0.21, 0.133), q(0.04, 0.19, 0.12), q(-0.05, 0.165, 0.1), q(-0.055, 0.1, 0.05, 0.6)], a, { cols: 16, cell: weave });
    shell(f, 'chest', [q(0.31, 0.2, 0.12, 0.6), q(0.345, 0.222, 0.138), q(0.34, 0.255, 0.168), q(0.305, 0.25, 0.163, 0.8), q(0.3, 0.22, 0.13, 0.6)], 'oak', { cols: 12 });
    f.add('chest', oval(0.42, 0.25, 8), 'walnut', 0, 0.322, z, { rx: -PI / 2 });
    // three plants a side, each a bent stem leaf: behind the head and out beside it
    const zp = Math.min(z - 0.06, -(f.P.headD / 2) - 0.045);
    for (const [, sx] of SIDES) for (const [x, len, rz, curl, c] of [[0.16, 0.5, 0.5, 0.75, b], [0.13, 0.42, 0.95, 0.5, 'lime'], [0.06, 0.62, 0.22, 0.6, 'green']] as const) {
      f.add('chest', feather(len, 0.13, 0.018, sx * curl, [0.25, 0.3, 0.75, 1, 0]), c, sx * x, 0.3, zp, { rz: -sx * rz, rx: -0.12 });
    }
    f.ball('chest', 0.07, 'white', 0.0, 0.365, zp + 0.0, 1.15, 0.85, 0.9, 2);
    f.ball('chest', 0.052, 'orchid', 0.0, 0.405, zp, 1.2, 0.7, 1, 1);
    straps(f);
  },
  // common (walnut + white): a leather quiver slung from the left hip to the right shoulder, three white-fletched arrows past the shoulder
  quiver: (f, a, b) => {
    const lean = -0.95;
    const z = backZ(f) - 0.075;
    const [ux, uy] = [-Math.sin(lean), Math.cos(lean)];
    const at = (k: number, dz = 0): [number, number, number] => [0.01 + ux * k, 0.13 + uy * k, z + dz];
    const q = (y: number, k: number, sh = 1): Ring => ({ y, rx: k, rz: k * 0.9, e: 0.9, sh });
    shell(f, 'chest', [q(0.27, 0.05, 0.4), q(0.29, 0.074), q(0.285, 0.092), q(0.225, 0.09, 0.9), q(0.222, 0.08, 0.8), q(-0.23, 0.066), q(-0.232, 0.076), q(-0.29, 0.066, 0.9), q(-0.31, 0.02, 0.7)], ['outline', 'crimson', 'crimson', 'crimson', a, 'tan', 'tan', 'tan'], { cols: 9, at: at(0), o: { rz: lean } });
    for (const [dx, dz, turn, len] of [[-0.03, 0.02, 0.12, 0.2], [0.03, -0.01, -0.12, 0.23], [0.0, -0.03, 0.02, 0.27]] as const) {
      const r = lean + turn;
      const [vx, vy] = [-Math.sin(r), Math.cos(r)];
      const p = at(0.24, dz);
      const [px, py] = [p[0] + uy * dx, p[1] - ux * dx];
      f.box('chest', 0.02, len, 0.02, 'oak', px + (vx * len) / 2, py + (vy * len) / 2, p[2], { s: 0, rz: r });
      for (const ry of [0, PI / 2]) f.add('chest', blade(0.085, 0.13, 0.008, 1, 0.55), b, px + vx * (len - 0.07), py + vy * (len - 0.07), p[2], { rz: r, ry });
    }
    crossStrap(f, 'walnut', 1);
  },
  // common (tan + sky): an angler's creel behind the right hip: woven, a lid on a peg, the catch sticking its tail out past the shoulder
  fish_basket: (f, a, b) => {
    const z = backZ(f) - 0.115;
    const x = 0.03;
    const q = (y: number, k: number, sh = 1): Ring => ({ y, rx: 0.2 * k, rz: 0.115 * k, x, z, e: 0.66, sh });
    shell(f, 'chest', [q(0.2, 0.9), q(0.13, 1), q(0.06, 1.02), q(-0.01, 0.98), q(-0.08, 0.86), q(-0.085, 0.4, 0.6)], a, { cols: 16, cell: weave });
    shell(f, 'chest', [q(0.235, 0.3), q(0.232, 0.86), q(0.205, 1.06), q(0.18, 1.05, 0.8), q(0.18, 0.8, 0.6)], 'oak', { cols: 10 });
    f.box('chest', 0.05, 0.1, 0.02, 'walnut', x, 0.17, z - 0.12, { s: 0 });
    // the fish: a thick body out from under the lid, a big forked tail beside the head
    const lean = -1.0;
    const [ux, uy] = [-Math.sin(lean), Math.cos(lean)];
    const [px, py] = [0.28, 0.25];
    const s = (y: number, k: number, sh = 1): Ring => ({ y, rx: k, rz: k * 0.62, e: 0.9, sh });
    shell(f, 'chest', [s(0.13, 0.026), s(0.06, 0.05), s(-0.05, 0.075), s(-0.16, 0.07)], (i) => (i > 3 && i < 7 ? 'white' : b), { cols: 8, at: [px, py, z - 0.02], o: { rz: lean } });
    f.add('chest', solid([[0, -0.03], [0.05, 0.03], [0.1, 0.16], [0.0, 0.085], [-0.1, 0.16], [-0.05, 0.03]], 0.018, [0, 0.03]), 'navy', px + ux * 0.13, py + uy * 0.13, z - 0.02, { rz: lean });
    crossStrap(f, 'oak', -1);
  },
  // rare (oak + orange), SHEEN: a miner's hod: a broad open trough on a carrying frame, wider than the arms, heaped with grey rock and copper
  ore_hod: (f, a, b) => {
    const z = backZ(f) - 0.02;
    const zt = z - 0.17;
    for (const [, sx] of SIDES) f.span('chest', 0.05, -0.12, 0.33, 0.05, 'walnut', sx * 0.17, z, { s: 0 });
    for (const y of [-0.07, 0.24]) f.box('chest', 0.44, 0.045, 0.045, 'walnut', 0, y, z - 0.01, { s: 0 });
    // the trough: narrow below, open above, its two handles standing out
    const q = (y: number, rx: number, rz: number, sh = 1): Ring => ({ y, rx, rz, z: zt, e: 0.4, sh });
    shell(f, 'chest', [q(0.13, 0.33, 0.09, 0.55), q(0.235, 0.385, 0.135), q(0.235, 0.41, 0.155), q(0.12, 0.35, 0.125, 0.92), q(0.115, 0.36, 0.135), q(0.075, 0.33, 0.12), q(0.07, 0.31, 0.11, 0.8), q(0.02, 0.28, 0.095, 0.8), q(0.015, 0.1, 0.05, 0.6)], [a, a, a, 'night', 'night', 'night', a, a], { cols: 12, turn: 0.5 });
    for (const [, sx] of SIDES) f.box('chest', 0.12, 0.045, 0.045, 'walnut', sx * 0.44, 0.195, zt, { r: 0.015, s: 0 });
    const lumps: [PaletteName, number, number, number, number, boolean?][] = [
      ['slate', -0.3, 0.24, 0.02, 0.085], [b, -0.17, 0.26, -0.04, 0.095, true], ['steel', -0.02, 0.25, 0.03, 0.09], ['slate', 0.14, 0.26, -0.03, 0.1], [b, 0.29, 0.25, 0.01, 0.09, true],
      ['steel', -0.22, 0.34, -0.02, 0.07], ['slate', -0.06, 0.36, -0.07, 0.085], [b, 0.07, 0.4, -0.07, 0.075, true], ['steel', 0.22, 0.35, -0.03, 0.07],
    ];
    for (const [i, [c, x, y, dz, r, ore]] of lumps.entries()) f.ball('chest', r, c, x, y, zt + dz, 1.1, 0.9, 1, 1, { ry: i * 0.7, rz: i * 0.4, kind: ore ? 'sheen' : 'matte' });
    straps(f);
  },
  // rare (steel + gold), SHEEN: a domed round shield slung on the back, painted in quarters, a gold rim and boss past the left arm
  buckler: (f, a, b) => {
    const R = 0.3;
    const [x, y, z] = [-0.17, 0.05, backZ(f) - 0.012];
    const q = (out: number, r: number, sh = 1): Ring => ({ y: out, rx: r, rz: r, e: 1, sh });
    shell(f, 'chest', [q(0.075, 0.09), q(0.06, 0.17), q(0.02, R - 0.045), q(0.035, R - 0.04), q(0.035, R), q(0.0, R + 0.004, 0.85), q(-0.005, 0.02, 0.5)], (i, j) => (j < 2 ? (Math.floor(i / 4) % 2 ? a : 'navy') : j < 5 ? [b, 'metal'] : 'walnut'), { cols: 16, at: [x, y, z], o: { rx: -PI / 2, ry: 0.1 } });
    shell(f, 'chest', [q(0.135, 0.02), q(0.12, 0.062), q(0.075, 0.09), q(0.06, 0.1, 0.8)], [b, 'sheen'], { cols: 10, at: [x, y, z], o: { rx: -PI / 2, ry: 0.1 } });
    for (let i = 0; i < 8; i++) {
      const t = ((i + 0.5) / 8) * PI * 2;
      f.add('chest', button(0.02, 0.016, 5), 'butter', x + Math.cos(t) * (R - 0.02), y + Math.sin(t) * (R - 0.02), z - 0.034, { ry: PI, kind: 'metal' });
    }
    crossStrap(f, 'walnut', -1);
  },
  // rare (navy + gold), SHEEN: a long cape in deep folds with a gold hem, its hood lying full on the shoulders, a great gold scallop shell behind
  pilgrim_cape: (f, a, b) => {
    const h = f.P.torsoH;
    cape(f, { up: 0.03, out: 0.24, back: 0.2, folds: 5, depth: 0.05, arc: 1.35, c: a, lining: 'night', trim: b, trimKind: 'sheen', trimH: 0.045 });
    const roll = (th: number): number => Math.max(0, -Math.cos(th));
    const r = (y: number, rx: number, rz: number, sh: number, k = 0, dy = 0): Ring => ({ y, rx, rz, z: -0.03, sh, at: (th) => ({ k: 1 + roll(th) * k, dy: roll(th) * dy }) });
    shell(f, 'chest', [r(h - 0.02, 0.2, 0.15, 0.6), r(h - 0.01, 0.27, 0.2, 1, 0.2, -0.01), r(h - 0.06, 0.3, 0.225, 1, 0.42, -0.02), r(h - 0.12, 0.27, 0.2, 0.84, 0.4, -0.06), r(h - 0.13, 0.2, 0.14, 0.5, 0, -0.06)], a, { cols: 12, turn: 0.5 });
    for (const [, sx] of SIDES) f.add('chest', button(0.045, 0.03, 8), b, sx * 0.075, h - 0.08, 0.2, { rx: 0.1, kind: 'metal' });
    f.box('chest', 0.13, 0.02, 0.016, b, 0, h - 0.08, 0.205, { s: 0, kind: 'metal' });
    // the shell badge: five ribs fanning up from a foot, on the cape
    for (let i = 0; i < 5; i++) f.add('cape', blade(0.062, 0.17 - Math.abs(i - 2) * 0.016, 0.02, 1, 0.72), i % 2 ? 'butter' : b, 0, -0.34, -0.135, { rz: (i - 2) * 0.42, rx: 0.12, kind: 'metal' });
    f.box('cape', 0.08, 0.034, 0.03, b, 0, -0.345, -0.14, { s: 0, kind: 'metal' });
  },
  // ultra rare: GREENLEAF WINGS and DUSK WINGS on the wing bones
  greenleaf_wings: (f, a, b) => buildGreenleaf(f, a, b),
  dusk_wings: (f, a, b) => buildDusk(f, a, b),
  // rare (oak + gold), SHEEN: a small ale keg lying across the back in a cradle, past both arms: gold end hoops, a tap at one end, a mug at the other
  keg_pack: (f, a, b) => {
    const z = backZ(f) - 0.175;
    const y = 0.13;
    const prof = (x: number): number => 0.17 - 0.32 * x * x;
    const st = [-0.37, -0.25, -0.09, 0.09, 0.25, 0.37];
    lying(f, [[-0.355, 0.02, 0.7], [-0.355, 0.1, 0.8], [-0.375, 0.112], ...st.map((x): [number, number] => [x, prof(x)]), [0.375, 0.112], [0.355, 0.1, 0.8], [0.355, 0.02, 0.7]], (_i, j) => (j < 2 || j > 8 ? 'tan' : a), y, z, { cols: 12, cell: (i) => (i % 2 ? 0.88 : 1) });
    const hoop = (x: number, c: Parameters<typeof shell>[3], w = 0.022): void => lying(f, [[x - w - 0.002, prof(x) - 0.01, 0.6], [x - w, prof(x) + 0.014], [x + w, prof(x) + 0.014], [x + w + 0.002, prof(x) - 0.01, 0.6]], c, y, z, { cols: 12 });
    for (const x of [-0.31, 0.31]) hoop(x, [b, 'metal']);
    for (const x of [-0.16, 0.16]) hoop(x, 'night', 0.016);
    f.box('chest', 0.07, 0.04, 0.07, 'walnut', 0, y + 0.17, z - 0.02, { r: 0.02, s: 0 });
    // the cradle it lies in, tied to the back
    for (const [, sx] of SIDES) f.box('chest', 0.05, 0.05, 0.34, 'walnut', sx * 0.09, y - 0.18, z + 0.02, { r: 0.015, s: 0 });
    // the tap at the right end, the mug on a hook at the left
    f.box('chest', 0.13, 0.05, 0.05, b, 0.43, y - 0.03, z, { r: 0.018, s: 1, kind: 'metal' });
    f.box('chest', 0.05, 0.1, 0.05, b, 0.475, y - 0.055, z, { r: 0.016, s: 0, kind: 'sheen' });
    f.box('chest', 0.03, 0.09, 0.03, 'walnut', 0.45, y + 0.035, z, { s: 0, rz: -0.25 });
    f.box('chest', 0.08, 0.02, 0.02, 'steel', -0.4, y + 0.03, z, { s: 0 });
    f.box('chest', 0.11, 0.13, 0.11, 'steel', -0.47, y - 0.055, z, { r: 0.03, s: 1, kind: 'metal' });
    f.box('chest', 0.02, 0.09, 0.03, 'steel', -0.41, y - 0.04, z, { s: 0 });
    straps(f);
  },
  // rare (walnut + gold), SHEEN: a pedlar's whole shop: a crate of drawers, a striped rug across the top, a pot, a pan and a brass kettle on hooks
  peddler_pack: (f, a, b) => {
    const z = backZ(f) - 0.115;
    f.box('chest', 0.42, 0.38, 0.23, a, 0, 0.055, z, { r: 0.035, s: 1 });
    for (const [, sx] of SIDES) f.box('chest', 0.045, 0.42, 0.26, 'oak', sx * 0.19, 0.055, z, { s: 0 });
    for (const y of [-0.055, 0.055, 0.165]) {
      f.box('chest', 0.3, 0.085, 0.03, 'oak', 0, y, z - 0.112, { s: 0 });
      f.add('chest', button(0.02, 0.018, 6), b, 0, y, z - 0.128, { ry: PI, kind: 'metal' });
    }
    const ry = 0.3;
    lying(f, [[-0.43, 0.02, 0.6], [-0.44, 0.066], [-0.33, 0.07], [-0.27, 0.07], [0.27, 0.07], [0.33, 0.07], [0.44, 0.066], [0.43, 0.02, 0.6]], (_i, j) => (j === 2 || j === 4 ? 'cream' : j === 0 || j === 6 ? 'rust' : 'crimson'), ry, z - 0.04);
    // hooks out to both sides, past the arms
    for (const [, sx] of SIDES) f.box('chest', 0.22, 0.03, 0.03, 'oak', sx * 0.31, 0.2, z, { s: 0 });
    const pot = (y: number, k: number, sh = 1): Ring => ({ y, rx: k, rz: k, x: -0.4, z, e: 0.9, sh });
    shell(f, 'chest', [pot(0.09, 0.06, 0.4), pot(0.115, 0.075), pot(0.105, 0.088), pot(0.06, 0.08, 0.9), pot(-0.01, 0.085), pot(-0.05, 0.03, 0.7)], ['outline', 'steel', 'steel', 'steel', 'slate'], { cols: 8 });
    f.box('chest', 0.02, 0.16, 0.02, 'slate', -0.4, 0.12, z, { s: 0 });
    f.box('chest', 0.15, 0.016, 0.02, 'slate', -0.4, 0.105, z, { s: 0 });
    f.box('chest', 0.02, 0.09, 0.02, 'slate', 0.4, 0.16, z, { s: 0 });
    f.ball('chest', 0.085, b, 0.4, 0.05, z, 1, 0.95, 1, 2, { kind: 'sheen' });
    f.add('chest', blade(0.05, 0.13, 0.025, 1, 0.3), b, 0.455, 0.05, z, { rz: -0.9, kind: 'metal' });
    f.ball('chest', 0.026, 'walnut', 0.4, 0.14, z, 1, 1, 1, 1);
    straps(f);
  },
  // silver (oak + orange), SHEEN: a miner's yoke across the shoulders on a small frame pack, a bucket of ore hanging under each end beside the arm
  ore_sling_pack: (f, a, b) => {
    const z = backZ(f) - 0.065;
    f.box('chest', 0.34, 0.27, 0.14, a, 0, 0.08, z, { r: 0.04, flat: true });
    f.box('chest', 0.36, 0.05, 0.155, 'walnut', 0, 0.1, z, { s: 0 });
    const py = 0.285;
    f.box('chest', 1.0, 0.07, 0.065, 'walnut', 0, py, z, { s: 0 });
    f.box('chest', 0.09, 0.13, 0.05, 'walnut', 0, 0.23, z, { s: 0 });
    for (const [, sx] of SIDES) {
      const x = sx * 0.465;
      const q = (y: number, k: number, sh = 1): Ring => ({ y, rx: k, rz: k, x, z, e: 0.85, sh });
      f.box('chest', 0.03, 0.17, 0.03, 'tan', x, py - 0.085, z, { s: 0 });
      shell(f, 'chest', [q(0.12, 0.112), q(0.075, 0.106, 0.9), q(-0.02, 0.082), q(-0.022, 0.03, 0.6)], ['walnut', a, a], { cols: 7 });
      f.ball('chest', 0.075, 'slate', x - 0.035, 0.13, z - 0.03, 1, 0.8, 1, 1);
      f.ball('chest', 0.07, b, x + 0.03, 0.145, z + 0.025, 1, 0.9, 1, 1, { kind: 'sheen' });
    }
    straps(f);
  },
};

/** The bag pictures of the two wing pairs (fx/garmentCharms3d.ts): pinned open, upper plates raised by WING_ICON_RAISE. */
export const WING_ICON_RAISE = 0.5;
export const BACK_MI6_ICON: Record<string, Piece> = {
  greenleaf_wings: (f, a, b) => buildGreenleaf(f, a, b, WING_ICON_RAISE),
  dusk_wings: (f, a, b) => buildDusk(f, a, b, WING_ICON_RAISE * 0.3),
};

/** What a pair of wings grows from: a padded saddle from the back out to the wing roots, on two straps. */
function harness(f: F, c: PaletteName, strap: PaletteName, y: number, z: number): void {
  const q = (d: number, rx: number, ry: number, sh = 1): Ring => ({ y: d, rx, rz: ry, e: 0.8, sh });
  // a shell on its side: its top is the end behind, its foot sits on the back
  shell(f, 'chest', [q(-z + 0.02, 0.002, 0.002), q(-z + 0.01, 0.075, 0.075), q(-z - 0.05, 0.1, 0.09), q(-backZ(f), 0.15, 0.13, 0.85), q(-backZ(f) - 0.03, 0.15, 0.13, 0.6)], c, { cols: 8, turn: 0.5, at: [0, y - 0.05, 0], o: { rx: -PI / 2 } });
  straps(f, strap);
}

/** GREENLEAF WINGS (ultra rare, green + lime): three big leaves a side on the wing bones (a tall upper leaf on the root, a leaf on the
 *  wrist that fans, a lower leaf that tucks), forest edges, lime midribs, a leafy knot on the back and two dew glints. */
function buildGreenleaf(f: F, a: PaletteName, b: PaletteName, raise = 0): void {
  const P = f.P;
  const up = leaf([0.0, 0.02], [0.62, 0.62], 0.17);
  const fan = leaf([0.38, 0.17], [0.98, 0.3], 0.14);
  const low = leaf([0.0, 0.01], [0.6, -0.44], 0.13);
  const thick: [number, number, number] = [0.014, 0.026, 0.04];
  buildWingPair(
    f,
    [
      { bone: 1, z: 0, ...up, tones: [a, a, b, a, a, a, b, a], thick },
      { bone: 2, z: 0.03, ...fan, tones: [a, b, a, a, b, a, a, a], thick },
      { bone: 3, z: -0.03, ...low, tones: [a, a, 'forest', a, a, 'forest', a, a], thick },
    ],
    'forest',
    [
      [1, [0.03, 0.05], [0.55, 0.56], b, 0.03],
      [2, [0.42, 0.18], [0.9, 0.29], b, 0.026],
      [3, [0.08, -0.06], [0.54, -0.4], b, 0.026],
    ],
    [[[0.5, 0.7], 'white'], [[0.85, 0.1], 'white']],
    raise,
  );
  // the leafy knot between the wing roots (on the back, under the head's back edge)
  const rootY = P.torsoH * 0.76;
  const rootZ = -Math.max(P.headD / 2 + 0.03, (P.torsoD * P.taper) / 2 + 0.1);
  harness(f, 'forest', 'walnut', rootY, rootZ);
  f.spike('chest', 0.12, 0.17, 0.05, b, 0, rootY + 0.04, rootZ - 0.02);
}

/** DUSK WINGS (ultra rare, plum + ink): ragged BAT wings on the wing bones: an ink arm to the wrist with a hooked claw, three long
 *  finger bones fanning out, plum membranes (magenta and dusk bands) with a scalloped, torn edge between them, a small tail membrane
 *  that tucks, two glints. */
function buildDusk(f: F, a: PaletteName, b: PaletteName, raise = 0): void {
  const thick: [number, number, number] = [0.012, 0.02, 0.03];
  buildWingPair(
    f,
    [
      { bone: 1, z: 0, outline: [[0.0, 0.06], [0.38, 0.2], [0.45, -0.05], [0.3, -0.12], [0.18, -0.3], [0.05, -0.15]], mid: [0.2, -0.02], tones: [a, a, 'magenta', a, 'dusk', a], thick },
      {
        bone: 2, z: 0.02,
        outline: [[0.36, 0.18], [0.72, 0.56], [0.7, 0.32], [1.0, 0.34], [0.82, 0.13], [0.97, -0.08], [0.72, -0.02], [0.62, -0.22], [0.46, -0.06]],
        mid: [0.62, 0.15],
        tones: [a, 'magenta', a, 'dusk', a, 'magenta', a, 'dusk', a],
        thick,
      },
      { bone: 3, z: -0.02, outline: [[0.02, -0.05], [0.3, -0.15], [0.38, -0.4], [0.22, -0.36], [0.1, -0.5], [0.0, -0.3]], mid: [0.17, -0.28], tones: [a, 'dusk', a, a, 'dusk', a], thick },
    ],
    b,
    [
      [1, [0.0, 0.06], [0.38, 0.2], b, 0.045],
      [2, [0.38, 0.19], [0.72, 0.56], b, 0.032],
      [2, [0.38, 0.19], [1.0, 0.34], b, 0.032],
      [2, [0.38, 0.19], [0.97, -0.08], b, 0.032],
    ],
    [[[0.75, 0.62], 'orchid'], [[0.98, 0.0], 'orchid']],
    raise,
  );
  const P = f.P;
  harness(f, b, 'night', P.torsoH * 0.76, -Math.max(P.headD / 2 + 0.03, (P.torsoD * P.taper) / 2 + 0.1));
  // the hooked claw on each wrist (wrist bone space: the wrist is the origin)
  for (const [S, sx] of SIDES) f.spike(`wing${S}2`, 0.05, 0.12, 0.05, 'silver', 0, 0.02, 0, { rz: -sx * 0.5 });
}
