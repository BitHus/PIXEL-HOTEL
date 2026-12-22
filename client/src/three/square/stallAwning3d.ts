// TM8 STALL DRESSING (docs/PLAN-TOWN-CITY.md 6): FOUR AWNING SHAPES and THREE CLOTHS, picked per seller in the data (stalls.json
// stalls[].dress): 'lean' (the CS1 lean-to), 'gable' (two slopes under a ridge pole), 'tilt' (a hooped wagon cover), 'sail' (a fan of
// cloth swept up to a tall mast with a pennant); cloth 'stripe' (awning colour and cream), 'plain' (one colour, a cream border),
// 'check' (two rows of alternating squares). Every shape covers the BACK row only (the seller stays in view from above) and ends in
// the same front edge (AWNING_FRONT high at AWNING_EDGE), so signs, garlands and snow caps line up. Built in the stall's own frame
// (x 0..3 along the counter, z 0 = its back edge); baked into the stall's mesh. Original code-built art. No rules here.
import type * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { box } from '../kit.ts';
import { plate } from './townHouses3d.ts';
import { poly } from './townPieces3d.ts';

export const AWNING_BACK = 2.75;
export const AWNING_FRONT = 2.3;
/** Where the canopy ends (local z, cells from the stall's back edge). */
export const AWNING_EDGE = 0.86;
const Z0 = -0.08;

export type AwningShape = 'lean' | 'gable' | 'tilt' | 'sail';
export type AwningCloth = 'stripe' | 'plain' | 'check';
export const AWNING_SHAPES: readonly AwningShape[] = ['lean', 'gable', 'tilt', 'sail'];
export const AWNING_CLOTHS: readonly AwningCloth[] = ['stripe', 'plain', 'check'];

/** A cloth panel from (z0, y0) to (z1, y1) across x0..x1 (a thin box lying on the slope). */
function panel(t: THREE.Object3D, x0: number, x1: number, z0: number, y0: number, z1: number, y1: number, color: PaletteName, lift = 0): THREE.Mesh {
  const len = Math.hypot(z1 - z0, y1 - y0);
  const m = box(t, x1 - x0 + 0.01, 0.05, len, color, 0, 0, 0, 0);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.03 + lift, (z0 + z1) / 2);
  m.rotation.x = Math.atan2(y0 - y1, z1 - z0);
  return m;
}

/** MARKET M1: a roof sheet from (z0, y0) to (z1, y1) across x0..x1 as ONE quad looking up (2 triangles; it was a 12-triangle slab): the
 * lining under it and the aprons round it (roofTrim) close what a thin sheet would leave open. */
export function sheet(t: THREE.Object3D, x0: number, x1: number, z0: number, y0: number, z1: number, y1: number, color: PaletteName, lift = 0): THREE.Mesh {
  const up = 0.055 + lift;
  return poly(t, color, [[x0, y0 + up, z0], [x1, y0 + up, z0], [x1, y1 + up, z1], [x0, y1 + up, z1]], [0, 1, 0]);
}

/** The colour of cloth cell (i along the counter, k front to back). */
function clothAt(cloth: AwningCloth, awning: PaletteName, i: number, k: number): PaletteName {
  if (cloth === 'plain') return awning;
  if (cloth === 'check') return (i + k) % 2 ? 'cream' : awning;
  return i % 2 ? 'cream' : awning;
}

/** The profile of a shape at stripe i of n: the points (z, y) the cloth runs through from the back to the front edge. */
export function awningProfile(shape: AwningShape, i: number, n: number): [number, number][] {
  const front: [number, number] = [AWNING_EDGE + 0.07, AWNING_FRONT];
  if (shape === 'gable') return [[Z0, AWNING_FRONT + 0.12], [(Z0 + front[0]) / 2, AWNING_BACK + 0.22], front];
  if (shape === 'tilt') {
    const pts: [number, number][] = [];
    for (let k = 0; k <= 4; k++) {
      const a = (k / 4) * Math.PI;
      pts.push([Z0 + ((1 - Math.cos(a)) / 2) * (front[0] - Z0), AWNING_FRONT + Math.sin(a) * 0.62]);
    }
    return pts;
  }
  // 'sail': the back edge climbs toward the mast at the left; 'lean': level.
  const back = shape === 'sail' ? AWNING_BACK + 0.75 * (1 - (i + 0.5) / n) : AWNING_BACK;
  return [[Z0, back], front];
}

/** How far a roof's apron hangs under its edge. */
export const APRON_DROP = 0.24;

/**
 * MARKET M1 (22 Dec, vault 'Markt opnieuw' 3): what makes a roof FINISHED FROM EVERY SIDE. `left` and `right` are the roof's profile
 * (z, y) at its two ends (the same but for a sail). Draws the LINING (the roof's underside in cream cloth or sand boards, never the dark
 * back of the roof: the stall is light inside), an APRON down both sides along the slope and one along the back edge with a cream hem
 * (the front has its own valance or eave). Flat two-sided quads: 18 to 48 triangles a roof. `over` = how far the roof sticks out past the stall's ends.
 */
export function roofTrim(t: THREE.Object3D, W: number, left: readonly [number, number][], right: readonly [number, number][], color: PaletteName, lining: PaletteName, hem: PaletteName | null = 'cream', over = 0.02): void {
  const x0 = -over;
  const x1 = W + over;
  const both = (pts: [number, number, number][], tone: PaletteName, out: [number, number, number]): void => {
    poly(t, tone, pts, out);
    poly(t, tone, pts.map(([x, y, z]) => [x - out[0] * 0.008, y, z - out[2] * 0.008] as [number, number, number]), [-out[0], -out[1], -out[2]]);
  };
  for (let k = 0; k + 1 < left.length; k++) {
    const [la, lb, ra, rb] = [left[k]!, left[k + 1]!, right[k]!, right[k + 1]!];
    poly(t, lining, [[x0, la[1] - 0.012, la[0]], [x1, ra[1] - 0.012, ra[0]], [x1, rb[1] - 0.012, rb[0]], [x0, lb[1] - 0.012, lb[0]]], [0, -1, 0]);
    both([[x0, la[1] + 0.03, la[0]], [x0, lb[1] + 0.03, lb[0]], [x0, lb[1] - APRON_DROP, lb[0]], [x0, la[1] - APRON_DROP, la[0]]], color, [-1, 0, 0]);
    both([[x1, ra[1] + 0.03, ra[0]], [x1, rb[1] + 0.03, rb[0]], [x1, rb[1] - APRON_DROP, rb[0]], [x1, ra[1] - APRON_DROP, ra[0]]], color, [1, 0, 0]);
  }
  const [lz, ly] = left[0]!;
  const [rz, ry] = right[0]!;
  both([[x0, ly + 0.03, lz - 0.02], [x1, ry + 0.03, rz - 0.02], [x1, ry - APRON_DROP, rz - 0.02], [x0, ly - APRON_DROP, lz - 0.02]], color, [0, 0, -1]);
  if (hem) both([[x0, ly - APRON_DROP + 0.06, lz - 0.03], [x1, ry - APRON_DROP + 0.06, rz - 0.03], [x1, ry - APRON_DROP, rz - 0.03], [x0, ly - APRON_DROP, lz - 0.03]], hem, [0, 0, -1]);
}

/** The height of an awning's back edge over the stall's middle (the back apron badge hangs under it). */
export function awningBackY(shape: AwningShape): number {
  return awningProfile(shape, 2.5, 6)[0]![1];
}

/** The canopy of a stall (width W) in its shape and cloth, with a scalloped valance along the front edge. */
export function awning(t: THREE.Object3D, W: number, shape: AwningShape, cloth: AwningCloth, color: PaletteName): void {
  const n = 6;
  const w = W / n;
  for (let i = 0; i < n; i++) {
    const pts = awningProfile(shape, i, n);
    // 'check' splits a two-point slope in the middle so it has two rows.
    const run: [number, number][] = cloth === 'check' && pts.length === 2 ? [pts[0]!, [(pts[0]![0] + pts[1]![0]) / 2, (pts[0]![1] + pts[1]![1]) / 2], pts[1]!] : pts;
    for (let k = 0; k + 1 < run.length; k++) {
      const tone = clothAt(cloth, color, i, k);
      sheet(t, w * i, w * (i + 1), run[k]![0], run[k]![1], run[k + 1]![0], run[k + 1]![1], tone);
    }
  }
  // The valance: a short drop of cloth per stripe (seen from both sides) with a pointed tip; a plain cloth carries a cream border.
  for (let i = 0; i < n; i++) {
    const c: PaletteName = cloth === 'plain' ? 'cream' : i % 2 ? 'cream' : color;
    for (const s of [1, -1]) {
      const drop = plate(t, w - 0.02, 0.17, c, w * (i + 0.5), AWNING_FRONT - 0.15, AWNING_EDGE + 0.075 + s * 0.004);
      const tip = plate(t, 0.16, 0.16, c, w * (i + 0.5), AWNING_FRONT - 0.31, AWNING_EDGE + 0.075 + s * 0.004);
      tip.rotation.z = Math.PI / 4;
      if (s < 0) {
        drop.rotation.y = Math.PI;
        tip.rotation.y = Math.PI;
      }
    }
  }
  roofTrim(t, W, awningProfile(shape, -0.5, n), awningProfile(shape, n - 0.5, n), color, 'cream');
  // Shape furniture: a ridge pole, hoops, or the mast with its pennant.
  if (shape === 'gable') box(t, W + 0.2, 0.07, 0.07, 'walnut', W / 2, AWNING_BACK + 0.24, (Z0 + AWNING_EDGE + 0.07) / 2, 0);
  if (shape === 'tilt') for (const x of [0.03, W / 2, W - 0.03]) for (const [z, y] of [[Z0 + 0.02, AWNING_FRONT], [AWNING_EDGE + 0.04, AWNING_FRONT]] as const) box(t, 0.05, 0.06, 0.05, 'walnut', x, y - 0.04, z, 0);
  if (shape === 'sail') {
    box(t, 0.1, AWNING_BACK + 1.0, 0.1, 'walnut', 0.14, 0, 0.14, 0);
    for (const s of [1, -1]) {
      const flag = plate(t, 0.5, 0.22, color, 0.14 + 0.3, AWNING_BACK + 0.7, 0.14 + s * 0.004);
      if (s < 0) flag.rotation.y = Math.PI;
    }
  }
}

/** Midwinter: the snow on a canopy is a NARROW RIM along the ridge / back edge (21 Dec, look 4c): at most about a third of the cloth, so the stripes
 * and the awning colour stay the way to know a stall. */
export function awningSnow(t: THREE.Object3D, W: number, shape: AwningShape): void {
  const lerp = (a: [number, number], b: [number, number], k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const rim = (a: [number, number], b: [number, number], k0: number, k1: number, x0 = 0.03, x1 = W - 0.03): void => {
    const p0 = lerp(a, b, k0);
    const p1 = lerp(a, b, k1);
    panel(t, x0, x1, p0[0], p0[1], p1[0], p1[1], 'white', 0.05);
  };
  if (shape === 'sail') {
    for (let i = 0; i < 6; i += 2) {
      const [a, b] = awningProfile('sail', i + 0.5, 6) as [[number, number], [number, number]];
      rim(a, b, 0, 0.3, (W / 6) * i + 0.03, (W / 6) * (i + 2) - 0.03);
    }
    return;
  }
  const pts = awningProfile(shape, 0, 6);
  if (shape === 'lean') rim(pts[0]!, pts[1]!, 0, 0.3);
  else if (shape === 'gable') {
    rim(pts[0]!, pts[1]!, 0.6, 1);
    rim(pts[1]!, pts[2]!, 0, 0.4);
  } else {
    rim(pts[1]!, pts[2]!, 0.4, 1);
    rim(pts[2]!, pts[3]!, 0, 0.6);
  }
}
